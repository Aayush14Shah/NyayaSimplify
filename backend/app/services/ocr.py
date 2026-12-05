"""
A3 - OCR engine.

Input : raw bytes of a phone photo (jpg/png/webp) or a PDF.
Output: OCRResult(pages=[text per page], confidence, method, lang)

Design notes
  * Digital PDFs already contain text -> read it directly with PyMuPDF (100% accurate, instant).
    Only pages with no usable text layer (scans) are rasterised and sent to Tesseract.
  * Preprocessing is optional and switchable (settings.ocr_preprocess) because on clean, well-lit
    photos Tesseract's own binarisation can beat ours. Measure on your real samples.
    Default is "auto": run the raw image AND two preprocessing variants (adaptive threshold,
    Otsu threshold) and keep whichever Tesseract itself scores higher confidence - cheap (OCR
    runs once per document, not per clause) and can never score worse than picking one fixed
    strategy blindly. Confirmed worth it on a real stamped/notarised scan where our adaptive
    threshold + deskew scored 10-25 confidence points WORSE than the raw image on every page.
  * Tesseract is called ONCE per page via image_to_data, so we get text *and* word confidences.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import List, Optional, Tuple

import cv2
try:  # PyMuPDF >= 1.24.3 exposes `pymupdf`; older versions only `fitz`
    import pymupdf as fitz
except ImportError:  # pragma: no cover
    import fitz
import numpy as np
import pytesseract

from app.config import settings

if settings.tesseract_cmd:
    pytesseract.pytesseract.tesseract_cmd = settings.tesseract_cmd

MIN_TEXT_CHARS_PER_PDF_PAGE = 80  # below this we assume the page is a scan


class UnsupportedFile(ValueError):
    """The upload is not a decodable image / PDF."""


class OCRUnavailable(RuntimeError):
    """Tesseract binary missing or misconfigured."""


@dataclass
class OCRResult:
    pages: List[str]
    confidence: Optional[float]
    method: str  # "ocr" | "pdf_text" | "mixed"
    lang: str

    @property
    def text(self) -> str:
        return "\n\n".join(self.pages)


def tesseract_available() -> bool:
    try:
        pytesseract.get_tesseract_version()
        return True
    except Exception:
        return False


# --------------------------------------------------------------------------- preprocessing

def _deskew(gray: np.ndarray, max_angle: float = 8.0, step: float = 0.5) -> np.ndarray:
    """Projection-profile deskew: the correct angle makes text rows sharpest (highest row-sum variance).
    Version-proof (avoids cv2.minAreaRect's angle convention changes between OpenCV releases)."""
    small = gray
    if max(gray.shape) > 1000:
        f = 1000 / max(gray.shape)
        small = cv2.resize(gray, None, fx=f, fy=f, interpolation=cv2.INTER_AREA)
    bw = cv2.threshold(small, 0, 255, cv2.THRESH_BINARY_INV | cv2.THRESH_OTSU)[1]
    h, w = bw.shape
    center = (w / 2, h / 2)

    best_angle, best_score = 0.0, -1.0
    for angle in np.arange(-max_angle, max_angle + 1e-6, step):
        m = cv2.getRotationMatrix2D(center, float(angle), 1.0)
        rot = cv2.warpAffine(bw, m, (w, h), flags=cv2.INTER_NEAREST)
        score = float(np.var(rot.sum(axis=1)))
        if score > best_score:
            best_angle, best_score = float(angle), score

    if abs(best_angle) < 0.3:
        return gray
    H, W = gray.shape
    m = cv2.getRotationMatrix2D((W / 2, H / 2), best_angle, 1.0)
    return cv2.warpAffine(gray, m, (W, H), flags=cv2.INTER_CUBIC, borderValue=255)


def _gray_deskewed(img_bgr: np.ndarray) -> np.ndarray:
    """Shared first half of both preprocessing variants: grayscale -> upscale small images ->
    denoise -> deskew. The two variants below only differ in the final thresholding step."""
    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    h, w = gray.shape
    if w < 1600:  # Tesseract likes ~300 DPI; small phone thumbnails need upscaling
        s = 1600 / w
        gray = cv2.resize(gray, None, fx=s, fy=s, interpolation=cv2.INTER_CUBIC)
    gray = cv2.medianBlur(gray, 3)
    return _deskew(gray)


def preprocess(img_bgr: np.ndarray) -> np.ndarray:
    """-> adaptive threshold: a per-region threshold that handles shadows/uneven lighting well,
    at the cost of blocky artifacts on scans that didn't need that per-region adjustment."""
    gray = _gray_deskewed(img_bgr)
    return cv2.adaptiveThreshold(
        gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, blockSize=41, C=15
    )


def preprocess_otsu(img_bgr: np.ndarray) -> np.ndarray:
    """-> a single global threshold picked automatically from the image's whole brightness
    histogram. No blocky artifacts, but it only works well when lighting is even - exactly
    the case where preprocess()'s per-region adaptive threshold can lose to plain Tesseract
    binarisation. Tried as a third candidate in _ocr_best() alongside raw/adaptive."""
    gray = _gray_deskewed(img_bgr)
    return cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY | cv2.THRESH_OTSU)[1]


# --------------------------------------------------------------------------- tesseract

def _ocr_array(img: np.ndarray, lang: str) -> Tuple[str, Optional[float]]:
    config = f"--oem 1 --psm {settings.tesseract_psm}"
    try:
        data = pytesseract.image_to_data(
            img, lang=lang, config=config, output_type=pytesseract.Output.DICT
        )
    except pytesseract.TesseractNotFoundError as e:
        raise OCRUnavailable("Tesseract is not installed or not on PATH") from e
    except pytesseract.TesseractError as e:
        raise OCRUnavailable(f"Tesseract failed (missing language pack for '{lang}'?): {e}") from e

    lines: dict = {}
    confs: List[float] = []
    for i, word in enumerate(data["text"]):
        if not word.strip():
            continue
        key = (data["block_num"][i], data["par_num"][i], data["line_num"][i])
        lines.setdefault(key, []).append(word)
        c = float(data["conf"][i])
        if c >= 0:
            confs.append(c)

    out: List[str] = []
    prev_par = None
    for (block, par, _line), words in lines.items():  # insertion order == reading order
        if prev_par is not None and (block, par) != prev_par:
            out.append("")  # blank line between paragraphs
        out.append(" ".join(words))
        prev_par = (block, par)

    mean_conf = round(sum(confs) / len(confs), 1) if confs else None
    return "\n".join(out), mean_conf


def _ocr_best(img: np.ndarray, lang: str) -> Tuple[str, Optional[float]]:
    """Run OCR on the raw image and two preprocessing variants (adaptive threshold, Otsu
    threshold - see preprocess()/preprocess_otsu() for when each tends to win), keep whichever
    scores the highest Tesseract confidence. A None confidence (Tesseract found no text at
    all) always loses to any real score. Cheap (OCR runs once per document, not per clause)
    and by construction can never score worse than picking one fixed strategy blindly."""
    results = [_ocr_array(variant, lang) for variant in (img, preprocess(img), preprocess_otsu(img))]
    scored = [(text, conf) for text, conf in results if conf is not None]
    if not scored:
        return results[0]  # all three found nothing - return the raw-image attempt
    return max(scored, key=lambda r: r[1])


def _ocr_page(img: np.ndarray, lang: str, preprocess_img: Optional[bool]) -> Tuple[str, Optional[float]]:
    """preprocess_img=True/False forces that mode (dev A/B testing); None defers to
    settings.ocr_preprocess ("auto" tries both and keeps the higher-confidence result)."""
    if preprocess_img is True:
        return _ocr_array(preprocess(img), lang)
    if preprocess_img is False:
        return _ocr_array(img, lang)
    if settings.ocr_preprocess == "on":
        return _ocr_array(preprocess(img), lang)
    if settings.ocr_preprocess == "off":
        return _ocr_array(img, lang)
    return _ocr_best(img, lang)


def _decode_image(data: bytes) -> np.ndarray:
    # cv2.imdecode honours EXIF orientation, so sideways phone photos come out upright.
    img = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        raise UnsupportedFile("Could not read this file as an image or PDF.")
    return img


def ocr_image_bytes(data: bytes, lang: Optional[str] = None, preprocess_img: Optional[bool] = None) -> OCRResult:
    lang = lang or settings.tesseract_lang
    img = _decode_image(data)
    text, conf = _ocr_page(img, lang, preprocess_img)
    return OCRResult(pages=[text], confidence=conf, method="ocr", lang=lang)


# --------------------------------------------------------------------------- pdf

def _extract_pdf(data: bytes, lang: str, preprocess_img: Optional[bool]) -> OCRResult:
    try:
        doc = fitz.open(stream=data, filetype="pdf")
    except Exception as e:
        raise UnsupportedFile("Could not open this PDF (corrupt or password-protected).") from e
    if doc.needs_pass:
        raise UnsupportedFile("This PDF is password-protected.")
    if doc.page_count > settings.max_pages:
        raise UnsupportedFile(f"PDF has {doc.page_count} pages; the limit is {settings.max_pages}.")

    pages: List[str] = []
    confs: List[float] = []
    used_text = used_ocr = False
    for page in doc:
        text = page.get_text("text").strip()
        if len(text) >= MIN_TEXT_CHARS_PER_PDF_PAGE:
            pages.append(text)
            used_text = True
            continue
        pix = page.get_pixmap(dpi=settings.pdf_render_dpi, alpha=False)
        img = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n)
        img = cv2.cvtColor(img, cv2.COLOR_RGB2BGR) if pix.n == 3 else cv2.cvtColor(img, cv2.COLOR_GRAY2BGR)
        t, c = _ocr_page(img, lang, preprocess_img)
        pages.append(t)
        used_ocr = True
        if c is not None:
            confs.append(c)

    method = "mixed" if (used_text and used_ocr) else ("ocr" if used_ocr else "pdf_text")
    conf = round(sum(confs) / len(confs), 1) if confs else None
    return OCRResult(pages=pages, confidence=conf, method=method, lang=lang)


# --------------------------------------------------------------------------- entry point

def extract_text(data: bytes, lang: Optional[str] = None, preprocess_img: Optional[bool] = None) -> OCRResult:
    """Detect PDF vs image by magic bytes (never trust the filename / content-type from a phone)."""
    lang = lang or settings.tesseract_lang
    if data[:5] == b"%PDF-":
        return _extract_pdf(data, lang, preprocess_img)
    return ocr_image_bytes(data, lang, preprocess_img)
