"""
OCR A/B test for NyayaSimplify: runs YOUR backend OCR (app/services/ocr.py) on one photo with several
settings and shows which combination reads English legal text best. No server restarts needed.

Run from the backend folder with the venv active:
    python ocr_ab_test.py "C:\\path\\to\\your_photo.jpg"
    python ocr_ab_test.py "C:\\path\\to\\your_photo.jpg" --quick      (only language x preprocessing, PSM unchanged)

It prints one table and saves the full text of every run to ocr_ab_out\\ so you can open the files.
The "english hits" column counts common contract words (the, shall, rent, deposit, licensee, ...) in the output:
higher = more readable English. "non-ASCII %" should be close to 0 for an English agreement.
"""
import itertools
import re
import sys
import time
from pathlib import Path

from app.config import settings
from app.services import ocr

KEY = set("the shall rent deposit licensee licensor lessee lessor tenant landlord agreement month payment "
          "premises notice fee charges period license lease of and to".split())


def score(text: str):
    words = re.findall(r"[A-Za-z]{2,}", text.lower())
    hits = sum(1 for w in words if w in KEY)
    nonascii = sum(1 for ch in text if ord(ch) > 127)
    return len(words), hits, round(100 * nonascii / max(1, len(text)), 1)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    quick = "--quick" in sys.argv
    if not args:
        sys.exit(__doc__)
    data = Path(args[0]).read_bytes()
    cur = (settings.tesseract_lang, settings.ocr_preprocess, settings.tesseract_psm)
    langs = list(dict.fromkeys([cur[0], "eng"]))
    pres = [True, False]
    psms = [cur[2]] if quick else list(dict.fromkeys([cur[2], 3, 6]))
    out_dir = Path("ocr_ab_out")
    out_dir.mkdir(exist_ok=True)

    rows = []
    for lang, pre, psm in itertools.product(langs, pres, psms):
        settings.tesseract_psm = psm
        name = f"{lang.replace('+', '_')}__pre-{pre}__psm{psm}"
        t0 = time.time()
        try:
            res = ocr.extract_text(data, lang=lang, preprocess_img=pre)
            text = res.text
            conf = res.confidence
            words, hits, nonascii = score(text)
            (out_dir / f"{name}.txt").write_text(text, encoding="utf-8")
            rows.append((lang, pre, psm, conf, hits, nonascii, words, round(time.time() - t0, 1), name, text, ""))
        except Exception as e:  # noqa: BLE001
            rows.append((lang, pre, psm, None, -1, 0, 0, round(time.time() - t0, 1), name, "", f"FAILED: {e}"))
    settings.tesseract_psm = cur[2]

    rows.sort(key=lambda r: (-r[4], r[5]))
    print(f"\nYour current settings: lang={cur[0]}  preprocess={cur[1]}  psm={cur[2]}\n")
    print(f"{'lang':14s} {'preproc':8s} {'psm':4s} {'conf':>6s} {'english hits':>12s} {'non-ASCII %':>11s} {'words':>6s} {'sec':>5s}")
    for lang, pre, psm, conf, hits, nonascii, words, secs, name, text, err in rows:
        mark = "  <- current" if (lang, pre, psm) == cur else ""
        print(f"{lang:14s} {str(pre):8s} {psm:<4d} {str(conf):>6s} {hits:>12d} {nonascii:>11} {words:>6d} {secs:>5}{mark} {err}")
    best = rows[0]
    print(f"\nBEST: lang={best[0]} preprocess={best[1]} psm={best[2]}  (full text in ocr_ab_out\\{best[8]}.txt)")
    print("First 500 characters of the best run:\n" + best[9][:500])
    cur_row = next((r for r in rows if (r[0], r[1], r[2]) == cur), None)
    if cur_row:
        print("\nFirst 300 characters with YOUR CURRENT settings:\n" + cur_row[9][:300])


if __name__ == "__main__":
    main()
