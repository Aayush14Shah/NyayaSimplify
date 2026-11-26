"""
A5 real clause classifier (fine-tuned DistilBERT, 16 clause types).

Same job as stubs.classify_clause, but backed by the model folder written by `a5_train.py final`.
torch/transformers are imported lazily, so the backend still starts in stub mode without them.
Input is English clause text (the model was trained on English `normalized_clause`).
"""
from __future__ import annotations

import logging
import threading
from pathlib import Path
from typing import Dict, List

from app.config import settings

log = logging.getLogger("nyaya.clause_classifier")

MAX_LEN = 256  # must match training
_DEFAULT_DIR = Path(__file__).resolve().parents[2] / "models" / "clause_classifier"  # backend/models/clause_classifier
_lock = threading.Lock()
_state: dict = {}


def model_dir() -> Path:
    d = Path(settings.clause_model_dir) if settings.clause_model_dir else _DEFAULT_DIR
    if not (d / "config.json").exists():
        raise FileNotFoundError(
            f"Clause classifier model not found in {d}. Copy the a5_outputs/model folder there "
            "or set NYAYA_CLAUSE_MODEL_DIR."
        )
    return d


def load() -> None:
    """Load once. Call at server start in real mode so a missing model fails loudly, not on the first upload."""
    if "model" in _state:
        return
    with _lock:
        if "model" in _state:
            return
        import torch
        from transformers import AutoModelForSequenceClassification, AutoTokenizer

        d = model_dir()
        tok = AutoTokenizer.from_pretrained(d)
        model = AutoModelForSequenceClassification.from_pretrained(d)
        device = "cuda" if torch.cuda.is_available() else "cpu"
        model.to(device).eval()
        _state.update(tok=tok, model=model, device=device, torch=torch)
        log.info("clause classifier loaded from %s on %s", d, device)


def classify_with_scores(texts: List[str], top_k: int = 3, batch_size: int = 16) -> List[Dict]:
    """One dict per input: {"label", "confidence", "top3": [{"label","confidence"}, ...]}."""
    load()
    tok, model, device, torch = _state["tok"], _state["model"], _state["device"], _state["torch"]
    id2label = model.config.id2label
    out: List[Dict] = []
    for i in range(0, len(texts), batch_size):
        chunk = [t if isinstance(t, str) and t.strip() else " " for t in texts[i:i + batch_size]]
        # return_token_type_ids=False: the model folder ships a BertTokenizer (see tokenizer_config.json)
        # but a DistilBERT model, and DistilBertForSequenceClassification.forward() rejects
        # token_type_ids (DistilBERT has no segment embeddings).
        enc = tok(chunk, truncation=True, max_length=MAX_LEN, padding=True, return_tensors="pt",
                  return_token_type_ids=False)
        enc = {k: v.to(device) for k, v in enc.items()}
        with torch.no_grad():
            probs = torch.softmax(model(**enc).logits, dim=-1).cpu()
        for row in probs:
            p, idx = row.topk(min(top_k, probs.shape[-1]))
            top = [{"label": id2label[int(j)], "confidence": round(float(q), 4)} for q, j in zip(p, idx)]
            out.append({"label": top[0]["label"], "confidence": top[0]["confidence"], "top3": top})
    return out


def classify_texts(texts: List[str]) -> List[str]:
    return [r["label"] for r in classify_with_scores(texts)]


def classify_clause(text: str) -> str:
    """Same signature as stubs.classify_clause."""
    return classify_texts([text])[0]