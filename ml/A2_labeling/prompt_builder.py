"""Builds the system instruction + per-clause prompt.
Any change to the wording here => bump PROMPT_VERSION in config.py."""
import json
import config

MAIN_FIELDS_ORDER = ["normalized_clause", "reasoning", "risk_level", "risk_reason", "consequence",
                     "level_teen", "level_adult", "level_senior",
                     "llm_clause_type", "ambiguity_flag", "confidence"]

STYLE_GUIDE = """READING LEVELS (all in simple English, never copy legal words like "licensee", "demised premises", "forthwith"):
- level_teen: for a 14-16 year old. Shortest sentences (max ~12 words each), everyday words, address the reader as "you".
- level_adult: for an adult with no legal background. Plain and complete; may say "the tenant" / "the owner".
- level_senior: for a senior citizen. Calm and clear, address the reader as "you", spell out what to do; avoid dense numbers (write "2 months' rent", not "2x").
Keep every fact of the original (amounts, days, who must do what). Never add facts that are not in the clause."""

FIELD_GUIDE = """OUTPUT: one JSON object, keys in EXACTLY this order:
1. normalized_clause - ONLY if the clause is NOT in English: a faithful, literal English translation (do not guess unclear words; translate them literally). Omit this key for English clauses.
2. reasoning - 1-3 sentences: compare the clause with the norm, then name the rubric rule you applied. Write this BEFORE deciding risk_level.
3. risk_level - "safe" | "caution" | "risky"
4. risk_reason - one sentence for the tenant explaining the risk_level.
5. consequence - one sentence: what this clause means for the tenant in practice.
6. level_teen, 7. level_adult, 8. level_senior - see READING LEVELS.
9. llm_clause_type - your own independent choice from the 16 clause types.
10. ambiguity_flag - true only if the clause is unclear, self-contradictory, or leaves out a key figure.
11. confidence - "high" | "medium" | "low".
Return ONLY the JSON object, no markdown fences, no extra text."""

VOTE_FIELD_GUIDE = """OUTPUT: one JSON object with keys in this order: "reasoning" (1-3 sentences comparing the clause with the norm and naming the rubric rule), then "risk_level" ("safe" | "caution" | "risky").
Return ONLY the JSON object."""


def load_rubric() -> dict:
    return json.loads(config.RUBRIC_JSON.read_text(encoding="utf-8"))


def load_fewshot() -> list[dict]:
    return json.loads(config.FEWSHOT_JSON.read_text(encoding="utf-8"))["examples"]


def build_system_instruction(rubric: dict, mode: str = "main") -> str:
    lines = [
        "You label clauses from Indian (Gujarat) residential rental agreements for a tenant-protection app.",
        f"Perspective: {rubric['perspective']}",
        "",
        "RISK LABELS:",
        *[f"- {k}: {v}" for k, v in rubric["labels"].items()],
        "",
        "NORMS observed in real agreements (what 'normal' means):",
        *[f"- {k}: {v}" for k, v in rubric["norms"].items()],
        "",
        "GENERAL RULES (apply to every category):",
        *[f"- {r}" for r in rubric["general_rules"]],
        "- Judge risk by what the clause actually DOES. If a clause from one category contains a "
        "consequence covered by another category's rule (e.g. a rent clause that allows immediate "
        "eviction), apply that rule too.",
        "",
        "CATEGORY RUBRIC (tenant's view):",
    ]
    for cat, rules in rubric["categories"].items():
        parts = [f"{lvl.upper()}: {txt}" for lvl, txt in rules.items() if txt]
        lines.append(f"- {cat}: " + " | ".join(parts))
    lines += ["", "The human-assigned clause_type is given as input. Use it to pick the rubric row, "
                  "but still report your own independent llm_clause_type."]
    if mode == "main":
        lines += ["", STYLE_GUIDE, "", FIELD_GUIDE]
    else:
        lines += ["", VOTE_FIELD_GUIDE]
    return "\n".join(lines)


def _context_block(row: dict) -> str:
    """Agreement-level facts the rubric needs (deposit ratio, furnished, notice...)."""
    ctx = {
        "clause_type (human label)": row.get("mapped_clause_type") or row.get("clause_type"),
        "language": row.get("language"),
        "furnished_status": row.get("furnished_status"),
        "monthly_rent": row.get("rent_amount"),
        "deposit": row.get("deposit_amount"),
        "agreement_notice_period": row.get("notice_period"),
    }
    return "\n".join(f"{k}: {v}" for k, v in ctx.items() if v not in (None, ""))


def _example_output(ex: dict, mode: str) -> dict:
    out = ex["output"]
    if mode == "vote":
        return {"reasoning": out["reasoning"], "risk_level": out["risk_level"]}
    obj = {}
    for k in MAIN_FIELDS_ORDER:
        if k == "normalized_clause" and ex["language"].lower() == "english":
            continue                      # English clauses: no translation key
        obj[k] = out[k]
    return obj


def build_user_prompt(row: dict, fewshot: list[dict], rows_by_id: dict, mode: str = "main") -> str:
    parts = ["Here are solved examples. Follow their format, style and strictness exactly.\n"]
    for i, ex in enumerate(fewshot, 1):
        ex_row = rows_by_id.get(ex["clause_id"], {"mapped_clause_type": ex["clause_type"],
                                                  "language": ex["language"]})
        parts.append(f"### EXAMPLE {i}\nINPUT\n{_context_block(ex_row)}\nclause: {ex['original_clause']}\n"
                     f"OUTPUT\n{json.dumps(_example_output(ex, mode), ensure_ascii=False)}\n")
    parts.append(f"### NOW LABEL THIS CLAUSE\nINPUT\n{_context_block(row)}\nclause: {row['original_clause']}\nOUTPUT")
    return "\n".join(parts)
