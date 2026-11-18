"""A7 extension - real risk explanation generator: flan-t5-base + a SEPARATE LoRA adapter from
the A7 simplifier (risk_reason / consequence), selected via an instruction prefix that also
carries A5's clause_type and A6's risk_level - see ml/a7b_risk_explainer/a7b_train.py for the
training script and module docstring this mirrors.

Why a separate adapter from simplifier.py's: mixing explanation generation into the simplifier's
own small LoRA risked degrading both on this dataset size - see the a7b_train.py docstring.
This means TWO adapters are loaded at inference (one extra model load), each independently
disable-able via its own settings flag.

PREFIX below must stay byte-for-byte identical to a7b_train.py's PREFIX - the model was trained
on these exact strings (with clause_type/risk_level filled in) and a changed wording is an unseen
instruction to it. clause_type/risk_level are A5's/A6's own PREDICTED values, not re-derived here -
this generator justifies whichever label A5/A6 already produced (see a7b_train.py docstring for
the "post-hoc rationalization, not independent reasoning" caveat).

torch/transformers/peft are imported lazily, so the backend still starts in stub mode without them.
Input is English clause text (the model was trained on English `normalized_clause`).
"""
from __future__ import annotations

import logging
import threading
from pathlib import Path
from typing import Dict, List, Tuple

from app.config import settings

log = logging.getLogger("nyaya.risk_explainer")

MAX_IN_LEN, MAX_OUT_LEN = 256, 128  # must match training
TASKS = ["risk_reason", "consequence"]
PREFIX = {
    "risk_reason": "explain why this {clause_type} clause is classified as {risk_level}",
    "consequence": "explain the consequence of not complying with this {clause_type} clause, classified as {risk_level}",
}
_DEFAULT_DIR = Path(__file__).resolve().parents[2] / "models" / "risk_explainer"  # backend/models/risk_explainer
_lock = threading.Lock()
_state: dict = {}


def model_dir() -> Path:
    d = Path(settings.risk_explainer_model_dir) if settings.risk_explainer_model_dir else _DEFAULT_DIR
    if not (d / "adapter_config.json").exists():
        raise FileNotFoundError(
            f"Risk-explainer adapter not found in {d}. Copy the ml/a7b_risk_explainer/a7b_outputs/adapter "
            "folder there or set NYAYA_RISK_EXPLAINER_MODEL_DIR."
        )
    return d


def load() -> None:
    """Load once. Call at server start in real mode so a missing model/adapter fails loudly, not on
    the first upload. First call downloads flan-t5-base from the HF hub if it isn't already cached
    (shared cache with simplifier.py's base model, if that's also loaded)."""
    if "model" in _state:
        return
    with _lock:
        if "model" in _state:
            return
        import torch
        from peft import PeftModel
        from transformers import AutoModelForSeq2SeqLM, AutoTokenizer

        d = model_dir()
        # extra_special_tokens={} - see simplifier.load(): same legacy list-format field in this
        # adapter's tokenizer_config.json, rejected by transformers 4.57.
        tok = AutoTokenizer.from_pretrained(d, extra_special_tokens={})  # adapter also carries the tokenizer (see a7b_train.py)
        base = AutoModelForSeq2SeqLM.from_pretrained(settings.risk_explainer_base_model)
        model = PeftModel.from_pretrained(base, d)
        device = "cuda" if torch.cuda.is_available() else "cpu"
        model.to(device).eval()
        _state.update(tok=tok, model=model, device=device, torch=torch)
        log.info("risk explainer (%s + LoRA adapter) loaded from %s on %s", settings.risk_explainer_base_model, d, device)


def _generate(prefixed_inputs: List[str], batch_size: int = 16) -> List[str]:
    load()
    tok, model, device, torch = _state["tok"], _state["model"], _state["device"], _state["torch"]
    out: List[str] = []
    with torch.no_grad():
        for i in range(0, len(prefixed_inputs), batch_size):
            enc = tok(prefixed_inputs[i:i + batch_size], truncation=True, max_length=MAX_IN_LEN,
                      padding=True, return_tensors="pt")
            enc = {k: v.to(device) for k, v in enc.items()}
            ids = model.generate(**enc, max_new_tokens=MAX_OUT_LEN)
            out.extend(tok.batch_decode(ids, skip_special_tokens=True))
    return out


def explain_texts(texts: List[str], clause_types: List[str], risk_levels: List[str]) -> List[Dict[str, str]]:
    """One dict per input: {"risk_reason": ..., "consequence": ...}.
    clause_types/risk_levels are A5's/A6's predicted labels for each clause (same length as texts)."""
    clean = [t if isinstance(t, str) and t.strip() else " " for t in texts]
    # Batch all N clauses x 2 tasks together in one generate() call, then split back apart.
    flat_inputs = [
        f"{PREFIX[task].format(clause_type=ct, risk_level=rl)}: {t}"
        for t, ct, rl in zip(clean, clause_types, risk_levels) for task in TASKS
    ]
    flat_outputs = _generate(flat_inputs)
    out = []
    for i in range(len(clean)):
        row = flat_outputs[i * len(TASKS):(i + 1) * len(TASKS)]
        out.append(dict(zip(TASKS, row)))
    return out


def explain(text: str, clause_type: str, risk_level: str) -> Tuple[str, str]:
    """Same (risk_reason, consequence) shape the pipeline needs after A6's risk_level."""
    r = explain_texts([text], [clause_type], [risk_level])[0]
    return r["risk_reason"], r["consequence"]
