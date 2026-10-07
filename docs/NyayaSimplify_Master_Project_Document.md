# NyayaSimplify — Master Project Document

**Rental Agreement Simplification & Risk Detection App**
MSc IT Sem 9 — Combined Project: Advanced Machine Learning + React Native Mobile Development

*Purpose of this document: a single base reference explaining the full project — what it is, why it's scoped this way, how every piece works, and what to watch out for — so every team member (ML or app side) understands the whole picture.*

---

## Contents

1. What We Are Building
2. The Problem We Are Solving
3. Why Rental Agreements (Not Insurance / Property / ToS)
4. What Makes This Different From Just Using ChatGPT — Honestly
5. Team Split
6. Technology Stack
7. System Architecture — Data Flow
8. Data Collection — Where Real Clauses Come From
9. Dataset Generation — Turning Real Clauses Into Training Data
10. Better-Than-Zero-Shot Prompting Techniques
11. Dataset Format — Full Walkthrough With Real Example
12. The Risk-Flagging Feature — Explained Step by Step
13. Machine Learning Models We Use
14. Fine-Tuning — What It Means, Why We Need It, and Better Techniques
15. Improving the Document Q&A / Retrieval Pipeline
16. Build Plan — Who Does What, When
17. App Modules and Screens
18. Evaluation — How We Prove It Works
19. Common Ways Projects Like This Fail
20. Final Honest Summary
21. Glossary

---

## 1. What We Are Building

We are building a mobile app where a person can point their phone camera at a rental agreement (or upload a PDF), and the app will: (1) rewrite the legal language in simple words, (2) highlight which clauses are risky or unusual for a tenant, and (3) let the user ask questions about their specific document and get answers based only on that document.

Think of it as: **Google Lens** (for scanning) + **a legal translator** (for simplifying) + **a risk detector** (for flagging bad clauses) + **a chatbot that only knows about your document** (for Q&A) — combined into one app.

**One-line pitch:** *"Scan your rental agreement, understand it in plain language, and know instantly which clauses could hurt you before you sign."*

---

## 2. The Problem We Are Solving

Most people signing a rental agreement do not fully read or understand it. They don't know that a 7-day termination notice is unusually short, or that a 2% monthly late-payment penalty is higher than normal. They find out only when it's too late — during a dispute. Lawyers are expensive and slow for a routine rental agreement; nobody hires one just to check a flat they're renting for a year.

Existing tools (ChatGPT, generic "legal simplifier" apps) can rewrite text into simpler language, but none of them are built specifically to (a) flag risk against real rental-agreement norms, or (b) let a user interrogate their own specific document reliably. That gap is what we are filling — see Section 4 for how much weight that gap can actually bear.

---

## 3. Why Rental Agreements (Not Insurance / Property / ToS)

We deliberately picked ONE domain instead of trying to cover "all legal documents":

- Rental agreements mostly follow a small number of known templates (government registration formats, police tenant-verification formats, legal-service templates) — about 16 clause types repeat across almost every agreement, making the problem tractable for a semester project.
- It's a relatable problem — almost everyone signs a rental agreement at some point.
- It's lower legal risk than property sale deeds (larger sums, more jurisdiction-specific law, harder-to-source seed documents).
- Real seed documents are actually obtainable within our timeline (government portals, police portals, legal-service providers).

Because rental agreements are structurally repetitive, we do **not** need deep learning for every step. We use simple rule-based logic where structure is predictable (finding where a clause starts/ends), and reserve trained ML models for parts that genuinely need language understanding (simplifying wording, judging risk, answering questions). This is a deliberate, defensible design choice — not a shortcut.

**Honest caveats to state explicitly in the report, not let an examiner discover:**
- **Regional/jurisdictional variation.** Rental law and standard clauses differ by state/country. If seed documents come from one region, the "normal" baseline is only valid there — say so.
- **Small sample size.** ~5-8 real templates will likely yield 250-300 real clauses, then scale to 500-600 total samples using AI-generated synthetic clause variations (Note: these numbers are provisional and may change once real data collection is underway). That's enough to fine-tune a small pre-trained model (the whole point of fine-tuning vs. training from scratch) but is not enough to claim strong generalization. The model learned to recognize patterns *as our team defined them*, from a small, possibly biased sample — not an objective legal truth.
- **Golden rule for the whole team:** the *original* clause text must always come from a real document. We never let an AI invent the "original" clause — only the simplified/labeled version is AI-assisted. If an examiner realizes the model was trained on AI-generated fake clauses labeled by another AI, the entire evaluation story collapses. Guard this rule strictly.
- **Category substitution.** The originally planned registration_and_stamp_duty class had zero real examples across the residential agreements collected, because Gujarat residential leave-and-licence agreements are executed on e-stamp paper and notarised rather than registered, so stamp duty appears on the certificate, not as a clause. It was replaced with lease_term, which occurs in nearly every agreement. Stamp duty is still handled by the app's Stamp Duty feature through a manually researched rate table, not through the clause classifier.

---

## 4. What Makes This Different From Just Using ChatGPT — Honestly

A fair question anyone will ask: "why not just paste the agreement into ChatGPT?"

| Feature | Why it beats a generic chatbot |
|---|---|
| Camera scan (OCR built in) | No typing/pasting needed — point and scan, rather than manual text entry. |
| Color-coded risk cards | Visual green/yellow/red flags per clause — scannable at a glance, not a wall of paragraph text. |
| Answers grounded in YOUR document | Chat answers are retrieved from the specific uploaded document's actual clauses, not general knowledge. |
| Document history & comparison | Remembers every document scanned; can compare across landlords/agreements. |
| Built-in "what's normal" reference | Compares a clause against real rental-agreement norms we collected, not an improvised opinion. |

For this project, we will fully build the first three (camera scan, risk cards, grounded Q&A) and mention the rest as future roadmap — keeping scope realistic while still answering the differentiation question.

**The brutally honest layer, which belongs in the report too:**
- Camera scan is real friction reduction, but it's a thin advantage — Gemini and ChatGPT already do OCR on photos natively today. It's table stakes, not a moat.
- "Grounded in a fixed baseline, not improvised" sounds strong, but a model fine-tuned on 500-600 examples (scaled from 250-300 real clauses) is *not* automatically more reliable than a large general model that's seen enormous volumes of legal text. Don't claim superior reliability without evidence — run the zero-shot comparison (Section 18) and report whatever it actually shows, including if it doesn't favor the fine-tuned model.
- The strongest, most defensible claim is: **this is for someone who doesn't know what to ask.** A general chatbot requires the user to know enough to prompt it well. Color-coded risk cards surface risk automatically, without requiring a good question. That's a real UX difference, not just a wrapper around an LLM — but it's a narrow edge, not proof this beats general AI at the task itself.
- No semester project is expected to out-compete a trillion-dollar company's general assistant. What's actually being evaluated is a coherent, defensible design rationale — narrow domain, structured dataset, measurable evaluation, UX suited to a specific low-literacy use case. That's sufficient academically. It is not evidence of a viable standalone business, and the report shouldn't imply otherwise.

---

## 5. Team Split

| Subject | Covers |
|---|---|
| **Advanced Machine Learning (AML)** | OCR (computer vision), clause classification, risk detection, text simplification model, fine-tuning, document Q&A (retrieval) |
| **React Native Mobile Development** | The mobile app itself — camera/scan screens, results display, chat interface, connecting to the backend |

The ML side is more technically demanding and more likely to blow the timeline. If skill level is uneven across the team, put stronger members on data collection and model evaluation — that's where projects actually die, not on the UI.

---

## 6. Technology Stack

**6.1 Mobile App (Frontend)**

| Purpose | Technology |
|---|---|
| App framework | React Native + Expo (managed workflow) |
| Navigation between screens | React Navigation |
| Camera & photo picker | expo-camera, expo-image-picker |
| File upload (PDF) | expo-document-picker |
| Talking to the backend | Axios (HTTP requests) |
| App-wide state | React Context API (Redux is unnecessary at this scope) |
| Styling/UI | React Native Paper or NativeWind |

**6.2 Backend & ML**

| Purpose | Technology |
|---|---|
| API server | Python + FastAPI |
| Reading text from scanned images | Tesseract OCR + OpenCV (image cleanup) |
| Training/running ML models | PyTorch + HuggingFace Transformers |
| Document Q&A search | sentence-transformers + FAISS |
| Data storage | PostgreSQL (or SQLite for development — fine for this scale) |
| Model training environment | Google Colab (free GPU — be aware of session limits and disconnects; checkpoint often) |

---

## 7. System Architecture — Data Flow

The exact journey of one document through the system, from scan to answer:

1. User opens the app and scans (or uploads) a rental agreement.
2. The image/file is sent to the backend server.
3. OCR (Tesseract) reads the text out of the image.
4. The text is split into individual clauses (rule-based — using numbering like "1.", "2.", "Clause 3", since the documents are structurally predictable).
5. Each clause goes through the **Clause Classifier**, which labels it (e.g., rent_payment, termination, security_deposit).
6. Each clause goes through the **Risk Classifier**, which compares it to reference norms and tags it safe / caution / risky, with a reason.
7. Each clause goes through the **Simplification Model**, which rewrites it at the user's chosen comprehension level.
8. All clauses are converted into embeddings and stored temporarily, so the Q&A chat can search them.
9. Results go back to the app: simplified text + risk badges are displayed.
10. If the user asks a question in chat, the system searches the embedded clauses for the most relevant one(s) and generates an answer grounded in that specific text.

**Ownership:** Steps 3-4 (OCR + clause splitting) and 6-9 (classification, risk, simplification, Q&A) belong to the AML team. Steps 1, 2, and 10 (scan screen, sending the request, displaying results/chat) belong to the React Native team. Step 5 onward all happens on the backend server, which both teams call via API requests.

---

## 8. Data Collection — Where Real Clauses Come From

**8.1 Real Sources**

| Source | Example | Why we trust it |
|---|---|---|
| Government registration portal | NGDRS (National Generic Document Registration System) state lease deed formats | Official government legal template |
| Police tenant-verification formats | State police department rent agreement formats | Used for real administrative/legal purposes |
| Legal-service providers | ClearTax, IndiaFilings sample rental agreements | Professionally drafted, widely used |
| Legal-literacy sites | iPleaders blog clause explanations | Written by law students/practitioners |
| Personal documents (redacted) | Real agreements from family/friends, names/amounts removed | Reflects real-world messiness |

**8.2 Collection Target**
- 5-8 different rental agreement templates, at least 2 from government sources.
- Extract every distinct clause manually into a shared spreadsheet — don't automate this step; too few, too varied documents for automated extraction to be reliable.
- Expect to collect 250-300 real clauses, then scale to 500-600 total samples using AI-generated synthetic clause variations (Note: these numbers are provisional and may change once real data collection is underway), covering 16 recurring clause types.
- **Residential properties only:** Do not include commercial lease agreements, as their standard clauses and risk baselines differ significantly.

**Privacy note:** if using redacted personal agreements from friends/family, actually redact names, amounts, and addresses before anything goes into a shared spreadsheet or is sent to an LLM API.

**Realistic warning:** this step will take longer than expected. Budget real calendar time for it, not "a weekend." Teams that skip proper data collection end up demoing on 2-3 hand-picked examples, which examiners notice immediately.

---

## 9. Dataset Generation — Turning Real Clauses Into Training Data

This is the process of taking each real clause collected (Section 8) and generating the labels the models need to learn from: simplified versions, clause type, and risk level. An LLM (Claude or GPT) assists with this, because manually writing hundreds of simplified versions and risk explanations by hand would take too long — but every output is reviewed by a team member before it's trusted.

**9.1 The Process**
1. Take one real clause from the spreadsheet.
2. Send it to the LLM with a fixed instruction template asking for simplifications + labels.
3. Save the LLM's structured response back into the dataset.
4. A team member manually checks a sample (~25-30% of rows) and corrects anything wrong.
5. For common clause types, generate a few paraphrased variants to increase training data volume.

**9.2 The Base Prompt Template**

```
You are helping build a legal-document simplification dataset.
Given the clause below, produce a JSON object with:
1. level_teen: rewrite for a 14-16 year old reading level, short
   sentences, no jargon
2. level_adult: rewrite for an average adult with no legal background
3. level_senior: rewrite for a senior citizen, plain, avoid dense
   numeric phrasing where possible
4. clause_type: one of [rent_payment, security_deposit, maintenance,
   utilities, termination, notice_period, subletting_and_assignment,
   inspection, alterations_and_fixtures, taxes_and_charges,
   dispute_resolution, penalty_and_damages, lease_term,
   permitted_use_and_occupancy, renewal_option, other]
5. risk_level: one of [safe, caution, risky] relative to standard
   rental-agreement practice
6. risk_reason: one sentence justifying the risk_level
7. consequence: one sentence stating what happens if the tenant
   does not comply

Clause: "<insert real seed clause text here>"
Respond ONLY with valid JSON.
```

*Note: General/universal clauses (e.g., nuisance, illegal activity, hazardous goods, pets, dietary restrictions, quiet possession) are intentionally folded into "other" for the per-document classifier, since they're covered separately by the general clauses reference module (Feature 1).*

*Note: lease_term covers only the agreement's duration, commencement date and/or end date (e.g. '11 months commencing from 01/12/2025'). Extending the term belongs to renewal_option; ending it early belongs to termination; lock-in restrictions stay where they are currently mapped (termination / notice_period / penalty_and_damages). Where a single clause combines the term with a renewal sentence, label it lease_term if the term is the clause's main subject. lease_term replaced the original registration_and_stamp_duty class — see Section 3 caveats.*

This base template works, but plain zero-shot use of it is the weakest option available — Section 10 covers concrete upgrades.

---

## 10. Better-Than-Zero-Shot Prompting Techniques

Plain zero-shot prompting (the template above, used as-is) is the weakest choice for dataset generation. The following techniques directly improve label quality, in priority order:

1. **Rubric-anchored prompting (highest priority).** Instead of just saying "safe/caution/risky," feed the model the actual threshold table from Section 12 (e.g., "Risky = under 15 days notice or unrestricted termination; Caution = 15-24 days...") directly in the prompt. Right now the base prompt relies on the model's *implicit* notion of "risky," which won't reliably match the team's explicit baseline. This is the single highest-leverage fix.
2. **Few-shot instead of zero-shot.** Include 3-5 example clauses with correct labeled output in the prompt before asking it to label a new one. This anchors format and risk-level calibration and meaningfully reduces drift across calls. Prompt length isn't a real cost at a few hundred rows.
3. **Chain-of-thought before the final label.** Ask the model to briefly reason (e.g., "compare the notice period to the 30-day norm, then decide") before outputting `risk_level`. Don't show this reasoning to end users — use it only to get better-calibrated labels internally.
4. **Structured output validation.** Don't just trust the JSON comes back well-formed — validate the schema programmatically (correct enum values, no missing fields) and auto re-prompt on failure. Cheap insurance against silently corrupt rows.
5. **Self-consistency / majority voting.** For ambiguous clauses, run the same prompt 2-3 times (temperature > 0) and take the majority label. Affordable at this dataset size and catches single-response unreliability.
6. **Active learning for the human review step.** Rather than randomly reviewing 25-30% of rows, prioritize rows where self-consistency checks disagreed, or where a requested confidence score is low. Same review budget, better payoff.
7. **Data augmentation beyond simple paraphrasing.** For increasing training volume (step 9.1.5), go beyond synonym-swap paraphrases — use back-translation or ask for structurally different rewrites. Synthetic data too similar to the original just teaches the model to memorize phrasing rather than generalize.

Techniques not implemented in full can still be mentioned in the report as "considered and evaluated" — that awareness is worth noting in a viva even without full implementation.

---

## 11. Dataset Format — Full Walkthrough With Real Example

A companion file, `rental_clause_dataset_SAMPLE.xlsx`, uses this exact format (5 example rows + a Legend tab) as the starting template.

**11.1 Columns**

| Column | Meaning |
|---|---|
| agreement_id | Unique identifier for the rental agreement |
| district | The district where the property is located |
| city_or_taluka | The city or taluka where the property is located |
| language | Language of the agreement |
| agreement_type | Type of the agreement (e.g., Lease, Leave and License) |
| residential_or_commercial | Whether the property is residential or commercial |
| furnished_status | Furnishing status (e.g., furnished, semi-furnished, unfurnished) |
| agreement_date | Date the agreement was signed |
| start_date | Start date of the lease |
| end_date | End date of the lease |
| rent_amount | Monthly rent amount |
| deposit_amount | Security deposit amount |
| notice_period | Required notice period for termination |
| clause_number | Number or identifier of the clause within the agreement |
| clause_category | Category used to train the clause classifier |
| original_clause | Real clause text, copied exactly from a seed document |
| obligation_holder | Who is responsible for the obligation (e.g., Tenant, Landlord) |
| obligation_type | Type of obligation or condition |
| amount_or_duration | Specific amount or duration mentioned in the clause |
| condition | Any specific conditions attached to the clause |
| exception | Exceptions to the rule described in the clause |
| penalty_or_consequence | What happens if the clause is violated |
| legal_verification_status | Status of legal verification of the clause |
| personal_data_removed | Whether personally identifiable information has been redacted |
| consent_status | Status of consent for using the document. Allowed values: Consent Obtained, Not Applicable, Not Obtainable, Pending. |

**11.2 One Full Real Example Row**

Original clause (from a real template): *"The Owner may terminate this agreement at any time by giving the Tenant a notice period of 7 days, without assigning any reason whatsoever."*

| Column | Value |
|---|---|
| agreement_id | AGR-001 |
| district | Raipur |
| city_or_taluka | Raipur |
| language | English |
| agreement_type | Leave and License |
| residential_or_commercial | Residential |
| furnished_status | Semi-furnished |
| agreement_date | 2024-01-01 |
| start_date | 2024-01-05 |
| end_date | 2024-12-31 |
| rent_amount | 15000 |
| deposit_amount | 30000 |
| notice_period | 7 days |
| clause_number | 3 |
| clause_category | termination |
| original_clause | The Owner may terminate this agreement at any time by giving the Tenant a notice period of 7 days, without assigning any reason whatsoever. |
| obligation_holder | Owner |
| obligation_type | Right to terminate |
| amount_or_duration | 7 days |
| condition | Without assigning any reason |
| exception | None |
| penalty_or_consequence | You could be asked to vacate with only 7 days warning, leaving very little time to find new housing. |
| legal_verification_status | Verified |
| personal_data_removed | Yes |
| consent_status | Consent Obtained |

This single spreadsheet feeds three different models: `original_clause → level_X` trains the simplification model, `original_clause → clause_type` trains the clause classifier, and `original_clause → risk_level` trains the risk classifier.

---

## 12. The Risk-Flagging Feature — Explained Step by Step

Using the same example clause as above:

**Step 1 — Establish what's "normal."** From the 5-8 real seed documents, look at every clause of the same type (e.g., every "termination notice" clause) and note the typical value. Across the documents, most give 30 days notice, some give 15 — so the baseline/norm for this clause type is roughly 30 days.

**Step 2 — Compare the specific clause to that baseline.** The clause being checked says 7 days — significantly shorter than the 30-day baseline.

**Step 3 — Decide the risk label.**

| Risk level | Meaning | Example threshold (termination notice) |
|---|---|---|
| Safe | Matches or is better than standard/typical practice | 25-30+ days notice |
| Caution | Somewhat different from standard, worth noticing but not alarming | 15-24 days notice |
| Risky | Significantly disadvantages the tenant compared to standard practice | Under 15 days, or unrestricted/no-reason termination |

**Step 4 — Generate the explanation shown to the user.**
Risk reason: *"7-day notice is far shorter than the standard 30-day minimum seen in most rental agreements, and gives the owner unrestricted termination rights."*
Consequence: *"You could be asked to vacate with only 7 days warning, leaving very little time to find new housing."*

**Why a trained model is needed instead of simple if-else rules:** real clauses don't always say "7 days" in a clean, easy-to-detect way — they might say "one week," "seven (7) days," or bury it in a longer sentence with other conditions. A rigid rule ("if the text contains the number 7, flag it") breaks easily. A trained model learns the general pattern of what a short/unrestricted notice clause looks like, even when the exact wording changes — that's the actual ML contribution here. The model isn't inventing what's risky (that's defined from real reference data); it's reliably recognizing risky patterns across differently worded real clauses.

---

## 13. Machine Learning Models We Use

| Task | Model Used | Trained by us? |
|---|---|---|
| Reading text from scanned images | Tesseract OCR | No — used as-is |
| Splitting document into clauses | Rule-based (regex on numbering) | No model — plain code logic |
| Labeling clause type | DistilBERT (small transformer) | Yes — fine-tuned on our dataset |
| Judging risk level | DistilBERT (small transformer) | Yes — fine-tuned on our dataset |
| Simplifying text | Flan-T5-base | Yes — fine-tuned on our dataset |
| Answering document questions | sentence-transformers + FAISS (retrieval) | No — used as-is, no training needed |
| Comparison baseline | Claude/GPT API, zero-shot prompting | No — used as a benchmark to compare fine-tuned models against |

Only the clause-type classifier, risk classifier, and simplification model are actually "trained by us" (fine-tuned). OCR, retrieval/Q&A, and the comparison baseline use existing models/tools as-is — this is normal and expected; not every component needs custom training.

---

## 14. Fine-Tuning — What It Means, Why We Need It, and Better Techniques

**14.1 The Core Idea**
A pre-trained model (like Flan-T5 or DistilBERT) already knows general language — grammar, common facts, how sentences work — because it was trained by its creators on huge amounts of general text. It does NOT know our specific task (simplifying rental clauses, judging rental-specific risk). Fine-tuning means training that already-capable model a little further, using our own small dataset, so it becomes good specifically at our task — without needing to learn language from scratch.

**14.2 Simple Analogy**
A pre-trained model is like someone who already speaks fluent English. Fine-tuning is giving them a short, focused course using our 500-600 total samples (scaled from 250-300 real clauses), so they become specifically good at simplifying rental agreements and spotting risky clauses — without re-teaching them English.

**14.3 Why We Can't Just Use the Model As-Is (Zero-Shot)**
- A general model doesn't consistently know our specific comprehension-level format (teen/adult/senior) unless trained to produce it.
- It doesn't know our specific definition of "risky" for rental agreements unless trained on our labeled examples.
- Fine-tuning makes output consistent and measurable (accuracy/readability scores can be calculated) — required for AML evaluation.

**14.4 Why We Don't Train a Model From Scratch**
Training a language model from zero requires billions of examples and months of expensive computing power — completely unrealistic for a student project. Fine-tuning only adjusts an existing model's weights slightly using our small dataset, doable in a few hours on a free Google Colab GPU.

**14.5 The Fine-Tuning Steps (In Practice)**
1. Load a pre-trained model (e.g., `google/flan-t5-base` from HuggingFace).
2. Load the dataset (Section 11) and split it: ~85% training, ~15% testing.
3. Run HuggingFace's `Trainer`, which feeds examples to the model repeatedly (a few "epochs") so its internal weights adjust.
4. Save the fine-tuned model.
5. Test it on the held-out 15% to check it generalizes and didn't just memorize.
6. Measure quality: readability scores (should drop after simplification) and classification accuracy.

**14.6 A Better Technique: LoRA / PEFT Instead of Full Fine-Tuning**
With a dataset this small (500-600 examples), full fine-tuning of even a "small" model risks overfitting and is heavier on the free Colab GPU. **LoRA (Low-Rank Adaptation)** fine-tunes a small set of additional parameters instead of the whole model — trains faster, needs less GPU memory, and is less prone to catastrophic forgetting on a tiny dataset. HuggingFace's `peft` library makes this close to a drop-in replacement for a standard `Trainer` setup. This is a genuinely better fit for the data size, not just a fancier option — worth adopting over full fine-tuning.

**14.7 Honest reality check.** With only 500-600 examples, don't expect dramatic accuracy numbers, and be prepared for the fine-tuned model to sometimes *not* beat a good few-shot prompt to a large model on the test set — this is a realistic possible outcome, not a failure. A well-reasoned mixed result ("fine-tuning improved consistency and format-following, but the zero/few-shot large model was competitive on raw accuracy given our small dataset") is more credible than an inflated success claim.

**14.8 Stretch goal — multi-task fine-tuning.** Since clause type, risk level, and simplification are all learned from the same clause text, a multi-task setup (one model learning all three related tasks together) can improve performance when data is scarce, because the tasks share underlying signal. This is a bigger engineering lift — treat as optional, not required.

---

## 15. Improving the Document Q&A / Retrieval Pipeline

- **Hybrid retrieval instead of pure embedding search.** Pure FAISS/embedding search can miss exact-term matches (e.g., a user asks about "the deposit," but the embedding model doesn't rank the deposit clause as most similar). Combining embedding search with simple keyword/BM25 matching as a fallback or re-ranking signal is a well-established way to make retrieval more reliable, and isn't hard to add on top of the planned FAISS setup.
- **LLM re-ranking of retrieved candidates.** Retrieve the top-k (e.g., 5) candidate clauses via embeddings, then let the LLM pick/re-rank which is actually most relevant before generating the final answer. This catches cases where raw embedding similarity ranks the wrong clause first.

---

## 16. Build Plan — Who Does What, When

| Phase | Weeks | AML Team Tasks | React Native Team Tasks |
|---|---|---|---|
| 1. Setup & Collection | 1-2 | Collect seed documents, catalogue clauses into spreadsheet | Set up Expo project, basic navigation shell |
| 2. Dataset Generation | 2-4 | Run LLM annotation script, human-review sample, augment data | Design screen wireframes, set up API client structure |
| 3. Backend & ML | 4-8 | Build OCR pipeline, fine-tune classifiers & simplification model, build Q&A retrieval | Build scan/upload, results, chat, history screens (parallel) |
| 4. Integration | 9-11 | Expose all models via FastAPI endpoints, fix model issues found in testing | Connect all screens to backend endpoints, handle loading/error states |
| 5. Testing | 9-11 | Test models on new (unseen) real documents, collect evaluation metrics | End-to-end testing on real devices, UI polish |
| 6. Report & Demo | 11-12 | Write AML sections of report (dataset, models, metrics) | Write React Native sections of report, prepare demo build (EAS) |

**Warning:** data collection and labeling (Phase 1-2) is the phase most likely to slip. It's tempting to jump straight to "building the cool model" — resist that. A late start here is the single most common reason projects like this end up demoed on 2-3 hand-picked examples instead of genuinely tested at scale.

---

## 17. App Modules and Screens

**17.1 Backend Modules**
- Document Ingestion — receives scanned image or uploaded file
- OCR Engine — extracts text from the image
- Clause Segmentation — splits text into clauses
- Clause Classification — labels each clause's type
- Risk Assessment — flags each clause safe/caution/risky with reason
- Simplification Engine — rewrites each clause per comprehension level
- Document Q&A (Retrieval) — answers questions grounded in the document

**17.2 Mobile App Screens**

| Screen | What it does |
|---|---|
| Home | App intro, disclaimer, entry points to scan/upload/history |
| Scan / Upload | Camera capture with alignment guide, or file picker for PDFs |
| Processing | Loading state while backend processes the document |
| Results | Simplified clauses with color-coded risk badges; comprehension-level toggle |
| Clause Detail | Full risk explanation and consequence for a tapped clause |
| Chat / Q&A | Ask questions about the specific uploaded document |
| History | List of previously scanned documents |
| Settings | Default comprehension level, disclaimer/about, feedback |

Don't add screens beyond this set for v1 — a "compare landlords" screen or "community rent data" screen sounds impressive on a proposal slide but consumes time for an unproven benefit.

---

## 18. Evaluation — How We Prove It Works

- **Readability scores** (Flesch-Kincaid, SMOG): should decrease from original clause to simplified clause, and decrease further for the teen level vs. senior/adult.
- **Classification accuracy & F1-score**: for both clause-type and risk-level classifiers, measured on held-out test data.
- **Comparison against a zero-shot LLM baseline**: shows whether the fine-tuned models are worth the effort versus just calling an API directly. This is the part most teams skip because it risks showing fine-tuning "wasn't worth it" — do it anyway; the honesty of the comparison is what's actually being graded, not just a favorable headline number.
- **OCR accuracy**: percentage of text correctly extracted from real scanned photos under different lighting/angle conditions.
- **End-to-end demo**: live scan of a real, previously unseen rental agreement, all the way through to simplified output, risk flags, and a working Q&A conversation.

---

## 19. Common Ways Projects Like This Fail

- **Cherry-picked demo documents.** If the only tested examples are ones used during development, the demo is misleading — a sharp examiner will ask for an unseen document on the spot. Always hold out real test documents never touched during development.
- **Overclaiming what fine-tuning achieved.** With a small dataset, be precise and modest. "Improved consistency and domain-specific format-following" is honest; "outperforms GPT-4 at legal risk detection" is not, unless the numbers genuinely show it with appropriate sample-size caveats.
- **Ignoring regional legal variation.** State clearly which region/jurisdiction the baseline data comes from; don't imply universal applicability.
- **Scope creep.** Landlord comparison, community data, legal letter generation all sound good but dilute the ability to properly build and evaluate the core four components (extract, simplify, flag risk, answer questions). Say no to extra features until the core pipeline works end-to-end.
- **No privacy handling for real documents.** Redacted personal agreements must actually be redacted (names, amounts, addresses) before they go anywhere near a shared spreadsheet or an LLM API call.
- **Treating this as a real product too early.** Future scope (monetization, wider jurisdiction support, B2B licensing) is fine to mention briefly, but shouldn't drift into startup-pitch territory without real user validation — that reads as overreach to examiners grading a technical project, not a business plan.

---

## 20. Final Honest Summary

This is a solid, gradeable, technically coherent project **if** the scope stays to the four core pillars (extract, simplify, flag risk, answer questions) and data collection is treated as the critical path, not a side task. It is **not** currently a validated product or business, and shouldn't be presented as one without real user testing behind it. The strongest version of this project is a well-scoped, honestly-evaluated ML + mobile system — including an honest zero-shot comparison even if it doesn't flatter the fine-tuned models — not an inflated claim of beating general AI assistants at their own game.

---

## 21. Glossary

| Term | Meaning |
|---|---|
| OCR | Optical Character Recognition — technology that reads text out of images/photos |
| Clause | One individual rule/term/condition within a legal document |
| Dataset | A structured collection of examples used to teach a model |
| Pre-trained model | A model already trained on huge general text by its original creators |
| Fine-tuning | Further training a pre-trained model on a small, specific dataset |
| LoRA / PEFT | A fine-tuning technique that trains a small set of extra parameters instead of the whole model — faster, lighter, better suited to small datasets |
| Classifier | A model that assigns a category label to input text |
| Embedding | A numeric representation of text that captures its meaning, used for search |
| Retrieval / RAG | Finding the most relevant piece of text to answer a question, instead of guessing from general knowledge |
| Hybrid retrieval | Combining embedding search with keyword/BM25 matching for more reliable results |
| Readability score | A number (e.g., Flesch-Kincaid) estimating how easy a text is to read |
| Web scraping | Automatically extracting data from websites using code instead of manual copying |
| Zero-shot | Using a model directly on a task it wasn't specifically trained for, via just a prompt/instruction |
| Few-shot | Providing a model with a handful of example input/output pairs in the prompt to guide its response |
| Chain-of-thought | Prompting a model to reason step-by-step before giving a final answer |
| Self-consistency | Running the same prompt multiple times and taking the majority answer to improve reliability |
| API endpoint | A specific URL on the backend server that the app calls to get a result (e.g., `/simplify`) |

---

*— End of Document —*
