"""Real Tesseract round-trip on a synthetic 'phone photo' (rendered text, slightly rotated, noisy).
Skipped automatically if the tesseract binary is not installed."""
import io
import time

import cv2
import numpy as np
import pytest
try:
    import pymupdf as fitz
except ImportError:
    import fitz
from PIL import Image, ImageDraw, ImageFont

from app.services.ocr import extract_text, tesseract_available
from app.services.segmentation import segment_pages

pytestmark = pytest.mark.skipif(not tesseract_available(), reason="tesseract binary not installed")

FONT_CANDIDATES = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf",
    "C:/Windows/Fonts/times.ttf",
    "/System/Library/Fonts/Supplemental/Times New Roman.ttf",
]


def _font(size):
    for p in FONT_CANDIDATES:
        try:
            return ImageFont.truetype(p, size)
        except OSError:
            continue
    return ImageFont.load_default(size=size)


def _render_page(text: str, angle: float = 0.0, noise: bool = False) -> bytes:
    img = Image.new("RGB", (1240, 1754), "white")  # A4 @150dpi
    d = ImageDraw.Draw(img)
    d.multiline_text((90, 90), text, fill="black", font=_font(26), spacing=10)
    if angle:
        img = img.rotate(angle, expand=True, fillcolor="white")
    arr = np.array(img)
    if noise:
        arr = np.clip(arr.astype(int) + np.random.default_rng(0).normal(0, 12, arr.shape), 0, 255).astype(np.uint8)
        arr = cv2.GaussianBlur(arr, (3, 3), 0)
    ok, buf = cv2.imencode(".jpg", cv2.cvtColor(arr, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 80])
    return buf.tobytes()


PAGE = """1. That the rent of the premises shall be Rs. 25,000/- per month,
payable on or before the 5th day of every month.

2. That the Owner may terminate this agreement at any time by giving
the Tenant a notice period of 7 days, without assigning any reason.

3. That the Tenant shall not sub-let or assign the premises to any
other person without written consent of the Owner."""


@pytest.mark.parametrize("angle,noise", [(0, False), (2.5, True)])
def test_ocr_then_segmentation_on_synthetic_photo(angle, noise):
    t0 = time.time()
    res = extract_text(_render_page(PAGE, angle, noise))
    text = res.text.lower()
    assert res.method == "ocr" and res.confidence and res.confidence > 60
    for must in ("25,000", "terminate", "7 days", "sub-let"):
        assert must in text, f"OCR lost '{must}' (angle={angle}, noise={noise}):\n{res.text}"
    seg = segment_pages(res.pages)
    assert [s.clause_number for s in seg.segments if s.kind == "clause"] == ["1", "2", "3"]
    print(f"\nangle={angle} noise={noise} conf={res.confidence} in {time.time() - t0:.1f}s")


def test_auto_preprocess_beats_fixed_adaptive_on_low_contrast_scan():
    """On a washed-out/overexposed photo (low-contrast, evenly-lit - the opposite of the
    shadowed scan preprocess()'s adaptive threshold was written for), adaptive's blockiness
    can tank Tesseract's confidence even though the raw image is still perfectly readable.
    "auto" mode (the default - see ocr.py's module docstring) must not inherit that weakness
    just because it's one of the three candidates it tries."""
    img = Image.new("RGB", (1240, 900), (200, 200, 195))
    d = ImageDraw.Draw(img)
    d.multiline_text((90, 90), PAGE, fill=(160, 160, 155), font=_font(26), spacing=10)
    arr = np.array(img).astype(np.float64)
    arr = np.clip(arr + np.random.default_rng(1).normal(0, 6, arr.shape), 0, 255).astype(np.uint8)
    img_arr = cv2.GaussianBlur(cv2.cvtColor(arr, cv2.COLOR_RGB2BGR), (3, 3), 0)

    from app.services import ocr as ocr_module
    _, conf_adaptive = ocr_module._ocr_array(ocr_module.preprocess(img_arr), "eng")
    assert conf_adaptive is not None and conf_adaptive < 85  # confirms this scan stresses adaptive

    ok, buf = cv2.imencode(".png", img_arr)  # lossless, so the ensemble sees the same pixels we just measured
    res = extract_text(buf.tobytes())
    assert res.confidence is not None and res.confidence > conf_adaptive + 10
    assert "terminate" in res.text.lower()


def test_scanned_pdf_uses_ocr_path():
    png = _render_page(PAGE)
    doc = fitz.open()
    page = doc.new_page(width=595, height=842)
    page.insert_image(page.rect, stream=png)  # image-only page = a "scan"
    res = extract_text(doc.tobytes())
    assert res.method == "ocr" and "terminate" in res.text.lower()
