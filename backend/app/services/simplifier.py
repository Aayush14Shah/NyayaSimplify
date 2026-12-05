"""
A7 real simplifier: flan-t5-base + a LoRA adapter, ONE shared model for all three reading
levels (teen/adult/senior), selected via an instruction prefix on the input text rather than
separate adapters or separate models - see ml/a7_simplification/a7_train.py for the training
script and module docstring this mirrors.

Unlike A5/A6 (a self-contained fine-tuned model folder), the model here is split in two pieces
that must both load: the frozen flan-t5-base *base* weights (downloaded from the HF hub / its
local cache the first time - NOT copied into the repo, unlike A5/A6's folders) and the small
LoRA *adapter* folder (the only part that's actually ours, copied from
ml/a7_simplification/a7_outputs/adapter). PREFIX below must stay byte-for-byte identical to
a7_train.py's PREFIX - the model was trained on these exact strings and a changed wording is an
unseen instruction to it.

torch/transformers/peft are imported lazily, so the backend still starts in stub mode without them.
Input is English clause text (the model was trained on English `normalized_clause`).
"""
from __future__ import annotations

import logging
import threading
from pathlib import Path
from typing import Dict, List, Tuple

from app.config import settings
from app.services import consistency_guard

log = logging.getLogger("nyaya.simplifier")

MAX_IN_LEN, MAX_OUT_LEN = 256, 128  # must match training
LEVELS = ["teen", "adult", "senior"]
PREFIX = {"teen": "simplify for a teenager", "adult": "simplify for an adult", "senior": "simplify for a senior citizen"}
_DEFAULT_DIR = Path(__file__).resolve().parents[2] / "models" / "simplifier"  # backend/models/simplifier
_lock = threading.Lock()
_state: dict = {}


def model_dir() -> Path:
    d = Path(settings.simplifier_model_dir) if settings.simplifier_model_dir else _DEFAULT_DIR
    if not (d / "adapter_config.json").exists():
        raise FileNotFoundError(
            f"Simplifier adapter not found in {d}. Copy the ml/a7_simplification/a7_outputs/adapter "
            "folder there or set NYAYA_SIMPLIFIER_MODEL_DIR."
        )
    return d


def load() -> None:
    """Load once. Call at server start in real mode so a missing model/adapter fails loudly, not on
    the first upload. First call downloads flan-t5-base from the HF hub if it isn't already cached."""
    if "model" in _state:
        return
    with _lock:
        if "model" in _state:
            return
        import torch
        from peft import PeftModel
        from transformers import AutoModelForSeq2SeqLM, AutoTokenizer

        d = model_dir()
        # adapter folder also carries the tokenizer (see a7_train.py). extra_special_tokens={} is an
        # override, not a preference: the adapters were exported by an older transformers that wrote
        # that field as a list, which transformers 4.57 (installed here) rejects when building the
        # tokenizer. The T5 extra_id tokens still come from the folder's tokenizer.json.
        tok = AutoTokenizer.from_pretrained(d, extra_special_tokens={})
        base = AutoModelForSeq2SeqLM.from_pretrained(settings.simplifier_base_model)
        model = PeftModel.from_pretrained(base, d)
        device = "cuda" if torch.cuda.is_available() else "cpu"
        model.to(device).eval()
        _state.update(tok=tok, model=model, device=device, torch=torch)
        log.info("simplifier (%s + LoRA adapter) loaded from %s on %s", settings.simplifier_base_model, d, device)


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


def simplify_texts(texts: List[str]) -> List[Dict[str, str]]:
    """One dict per input: {"teen": ..., "adult": ..., "senior": ...}."""
    clean = [t if isinstance(t, str) and t.strip() else " " for t in texts]
    # Batch all N clauses x 3 levels together in one generate() call, then split back apart.
    flat_inputs = [f"{PREFIX[lvl]}: {t}" for t in clean for lvl in LEVELS]
    flat_outputs = _generate(flat_inputs)
    out = []
    for i in range(len(clean)):
        row = flat_outputs[i * len(LEVELS):(i + 1) * len(LEVELS)]
        # Deterministic post-generation repair for known failure modes (digit hallucination,
        # invented dates, landlord/tenant role swap) - see consistency_guard.py.
        row = [consistency_guard.repair(clean[i], text) for text in row]
        out.append(dict(zip(LEVELS, row)))
    return out


def simplify(text: str) -> Tuple[str, str, str]:
    """Same signature as stubs.simplify."""
    r = simplify_texts([text])[0]
    return r["teen"], r["adult"], r["senior"]
