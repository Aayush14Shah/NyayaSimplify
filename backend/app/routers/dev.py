"""Dev-only endpoints to exercise A3 and A4 in isolation (curl / Swagger). Disable via NYAYA_ENABLE_DEV_ENDPOINTS=false."""
from typing import Optional

from fastapi import APIRouter, HTTPException, UploadFile

from app.schemas import DevOCRResponse, DevSegment, DevSegmentRequest, DevSegmentResponse, OCRInfo
from app.services.ocr import OCRUnavailable, UnsupportedFile, extract_text
from app.services.segmentation import segment_text

from pydantic import BaseModel
from app.services import clause_classifier, risk_classifier

router = APIRouter(prefix="/v1/dev", tags=["dev"])


@router.post("/ocr", response_model=DevOCRResponse)
async def dev_ocr(file: UploadFile, lang: Optional[str] = None, preprocess: Optional[bool] = None):
    """A3 only. Try ?preprocess=false vs true and ?lang=eng+guj to compare on your real photos."""
    try:
        r = extract_text(await file.read(), lang=lang, preprocess_img=preprocess)
    except UnsupportedFile as e:
        raise HTTPException(415, detail={"code": "unsupported_file", "message": str(e)})
    except OCRUnavailable as e:
        raise HTTPException(503, detail={"code": "ocr_unavailable", "message": str(e)})
    return DevOCRResponse(
        text=r.text,
        ocr=OCRInfo(method=r.method, page_count=len(r.pages), confidence=r.confidence, lang=r.lang),
    )


@router.post("/segment", response_model=DevSegmentResponse)
def dev_segment(body: DevSegmentRequest):
    """A4 only. Paste raw OCR text, see how it splits."""
    r = segment_text(body.text)
    return DevSegmentResponse(
        strategy=r.strategy,
        segments=[DevSegment(kind=s.kind, clause_number=s.clause_number, text=s.text) for s in r.segments],
        warnings=r.warnings,
    )

class ClassifyIn(BaseModel):
    text: str

@router.post("/classify")
def dev_classify(body: ClassifyIn):
    return clause_classifier.classify_with_scores([body.text])[0]

@router.post("/assess-risk")
def dev_assess_risk(body: ClassifyIn):
    return risk_classifier.classify_with_scores([body.text])[0]
