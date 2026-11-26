**NyayaSimplify**

**Module Breakdown & Build Priority Guide**

*React Native modules vs. Advanced Machine Learning modules --- what to
build, in what order, and where they meet*

1\. How To Use This Document

This document takes the Master Project Document and the Feature
Specification and turns them into a single, code-first module list. Its
only job is to answer: "what do I open my editor and start building
next?"

Every module below is tagged with:

-   A priority (P0 -- P3) --- P0 = build first / foundation, P1 = core
    deliverable, P2 = important but only after core works, P3 = optional
    / stretch, build only if time remains.

-   A track --- REACT NATIVE (frontend, independent), AML (machine
    learning / backend, independent), or SHARED (needs both sides to
    agree on a contract, but each side can still build in parallel once
    that contract exists).

The two tracks (React Native and AML) are designed to be worked on in
parallel by two different people/sub-teams. Wherever a React module
needs data from an AML module that isn\'t ready yet, build the React
module against a mocked/dummy JSON response first --- don\'t block on
the model being trained.

2\. The Two Independent Tracks, At A Glance

  ------------------ ------------------------------------------ -------------
  **Track**          **Owns**                                   **Can start
                                                                on day 1?**

  REACT NATIVE       Everything the user sees and taps:         Yes --- fully
                     screens, navigation, camera/upload UI,     independent
                     maps, checklists, chat UI, state, API      of ML being
                     calls.                                     ready.

  ADVANCED ML (AML)  Everything that reads/understands the      Yes --- fully
                     document: OCR, clause splitting,           independent
                     classification, risk detection,            of the app UI
                     simplification, retrieval/Q&A, and the     being ready.
                     FastAPI server exposing it all.            

  SHARED             Features where the React screen and the    Only the
                     AML output are two halves of one feature   contract
                     (e.g. Scan → OCR → Results). Needs an      needs
                     agreed request/response contract early,    agreement
                     then both sides build separately against   early; the
                     it.                                        build itself
                                                                still happens
                                                                in parallel.
  ------------------ ------------------------------------------ -------------

3\. React Native Modules (Frontend --- Independent Track)

Build order within this track, top to bottom.

**R1. Project Setup & Navigation Shell** **P0** **REACT NATIVE** ✅ DONE

Expo managed workflow project, React Navigation stack/tabs, folder
structure, React Context for app-wide state, Axios instance pointing at
the (eventually) FastAPI backend. Everything else in this track sits on
top of this.

*Depends on: nothing --- can start immediately.*

**R2. API Client / Service Layer** **P0** **REACT NATIVE** ✅ DONE

A single typed service module wrapping every backend endpoint (upload,
results, chat, etc.) with loading/error states. Build this against a
mocked JSON file that mirrors the dataset format in Section 11 of the
master doc, so screens can be built before the real API exists.

*Depends on: R1*

**R3. Home Screen** **P0** **REACT NATIVE** ✅ DONE

App intro, disclaimer, entry points into Scan / Upload / History.

*Depends on: R1*

**R4. Scan / Upload Screen** **P0** **REACT NATIVE** ✅ DONE

expo-camera capture with an alignment guide, expo-image-picker for
gallery photos, expo-document-picker for PDFs. This module only captures
and sends the image/file --- it does NOT do OCR itself, that happens on
the backend (see Shared Module S1).

*Depends on: R1, R2*

**R5. Processing / Loading Screen** **P1** **REACT NATIVE** ✅ DONE

Loading state shown while the backend runs OCR → classification → risk →
simplification. Build with a fake delay against mocked data first.

*Depends on: R2*

**R6. Results Screen** **P1** **REACT NATIVE** ✅ DONE

Simplified clauses list with color-coded risk badges (green/yellow/red)
and a Teen/Adult/Senior comprehension-level toggle. This is the single
most important screen in the app --- build it early against the
dataset\'s sample rows so it\'s ready the moment real model output
arrives.

*Depends on: R2*

**R7. Clause Detail Screen** **P1** **REACT NATIVE** ✅ DONE

Full risk explanation and consequence text for a single tapped clause.

*Depends on: R6*

**R8. Mandatory Guidelines Checklist (Feature 1)** **P1** **REACT
NATIVE** ✅ DONE

Checklist screen (stamp / register / police verification / utility
transfer) driven by a static rule table (rent + duration + state →
required steps) that the team researches and hardcodes. Per-item
explanation + tick-off state stored per document. No ML involved ---
pure React + a lookup table, so it can be built and demoed independently
of any model being trained.

*Depends on: R2 (for the rent/duration values once available; can be
stubbed with manual input until then)*

(Implementation note: built as a larger 6-phase, ~22-step flow across
`checklist.tsx`, `documents.tsx`, `register.tsx`, `visitKit.tsx` that
also absorbs R11\'s finder and R12\'s stamp-duty estimator as phases of
the same flow, rather than as three separate screens.)

**R9. Chat / Q&A Screen** **P1** **REACT NATIVE** ✅ DONE

Chat UI for asking questions about the specific scanned document. Build
the UI and message list first; wire to the real retrieval endpoint once
AML\'s Q&A module is ready.

*Depends on: R2, R6*

**R10. History Screen** **P1** **REACT NATIVE**  ✅ DONE

List of previously scanned documents with quick access back into
Results.

*Depends on: R2*

**R11. Notary / Registration Finder (Feature 3) + Police Station Finder (Add-on A)** **P2** **REACT NATIVE**  ✅ DONE

Map + list view calling the Google Places API for "notary near
\[location\]" / "sub registrar office near \[location\]" / "police
station near \[location\]", with tap-to-call. Build both together since
they share the exact same Places API integration pattern. Include the
jurisdiction-may-not-match disclaimer for the police finder.

*Depends on: R1 (uses the Places connector already available as a tool,
not a custom API you build)*

(Implementation note: built using the OpenStreetMap Overpass API +
Maps deep-links rather than the Google Places API, as a phase within
R8\'s flow rather than a standalone screen.)

**R12. Stamp Duty + Documents Checklist (Feature 4)** **P2** **REACT
NATIVE** ✅ DONE

Displays estimated stamp duty (from a manually-researched per-state rate
table applied to the rent/duration already extracted) and a
required-documents checklist per state/city. The state-wise data table
is manual research, not an API --- assign this early so research time
doesn\'t block the UI later. This feature does not depend on the clause classifier — there is no stamp-duty clause class, because residential agreements record stamp duty on the e-stamp certificate rather than in a clause.

*Depends on: R6 (for extracted rent/duration)*

**R13. Settings Screen** **P2** **REACT NATIVE**  ✅ DONE

Default comprehension level, disclaimer/about, feedback.

*Depends on: R1*

**R14. Document Vault / Comparison (Add-on C)** **P3** **REACT NATIVE** ✅ DONE

Optional. Side-by-side comparison of key terms (rent, deposit, notice
period, risk flags) across 2--3 stored documents. Pure UI over data
Feature 2 already produces --- no new ML needed.

*Depends on: R6, R10*

**R15. Multilingual Output Toggle (Add-on E, React half)** **P3**
**REACT NATIVE** ✅ DONE

Optional. Language toggle (English/Hindi/Gujarati) on Results and
Checklist screens. Depends on translated strings being available from
whichever translation approach the team picks.

*Depends on: R6, R8*

**R16. General/Government-Flagged Clauses Reference Module (Feature 2)** **P1** **REACT NATIVE**

A static reference screen allowing users to browse common standard/government-flagged clauses for comparison. Pure UI over a static list or database.

*Depends on: R1*

**R17. Key Dates / Deadline Engine (not in original spec)** **P2**
**REACT NATIVE** ✅ DONE

Computes the dates the user would otherwise have to work out by hand
from the agreement\'s own figures plus one cited statutory rule:
registration window closes (execution + 4 months, Registration Act
1908 s.23), late-registration limit (execution + 8 months, s.25),
notice deadline (end date − notice period), and agreement end
(execution + term). Pure rule-based code, no LLM --- the screen says
so rather than inventing a date if inputs are unusable. Seeded from
the already-extracted execution/scan date and lease duration, same
auto-fill-with-manual-override pattern as R12/S3.

*Depends on: R6 (for the extracted execution date and lease duration).*
*Implemented in `screens/timeline.tsx`, `utils/deadlines.ts` (the
screen\'s own code comment mislabels this "R14" --- the real R14 is the
unrelated Document Vault/Comparison feature above).*

4\. AML Modules (Machine Learning / Backend --- Independent Track)

Build order within this track, top to bottom. The single biggest risk in
this entire project is starting model work before AML1--AML2 are
actually done --- don\'t skip ahead.

**A1. Data Collection & Clause Spreadsheet** **P0** **AML**

Collect 5--8 real residential rental-agreement templates (≥ 2 from government
sources), manually extract every distinct clause into the shared
spreadsheet. Target is to collect 250-300 real clauses, then scale to 500-600 total samples using AI-generated synthetic clause variations (Note: these numbers are provisional and may change once real data collection is underway). Note: Do not include commercial agreements. Not code, but the true critical path --- everything else in
this track depends on it. Redact personal documents before they touch
any spreadsheet or LLM API.

*Depends on: nothing --- can start immediately.*

**A2. Dataset Generation Pipeline** **P0** **AML**

Script that sends each real clause to an LLM using few-shot prompting (not zero-shot) with the fixed prompt template to clearly distinguish it from A10's zero-shot baseline comparison. It saves the structured JSON response (teen/adult/senior
rewrites, clause_type, risk_level, risk_reason, consequence) into the
dataset, plus the human-review pass on ~25--30% of rows. The clause_type enum uses lease_term in place of the original registration_and_stamp_duty class (see Master Doc Section 9.2 for the boundary definition).

*Depends on: A1*

**A3. OCR Engine** **P0** **AML**

Tesseract OCR + OpenCV image cleanup to extract text from a scanned
photo or uploaded file. Used as-is, no training required --- can be
built and tested completely independently of the dataset work.

*Depends on: nothing --- can start immediately.*

**A4. Clause Segmentation** **P0** **AML**

Rule-based (regex on numbering like "1.", "Clause 3") splitting of
OCR\'d text into individual clauses. Plain code logic, no model.

*Depends on: A3*

**A5. Clause Classifier** **P1** **AML**

DistilBERT fine-tuned on original_clause → clause_type from the dataset
(16 classes, e.g. rent_payment, termination, security_deposit, lease_term).

*Depends on: A2*

**A6. Risk Classifier** **P1** **AML** ✅ DONE

DistilBERT fine-tuned on original_clause → risk_level (safe / caution /
risky), using the norm-comparison logic in Section 12 of the master doc
as the labeling basis. (Weaker metrics than A5 — accepted as-is per team
decision, not under active improvement.)

*Depends on: A2*

**A7. Simplification Model** **P1** **AML** ✅ DONE

Flan-T5-base fine-tuned (prefer LoRA/PEFT over full fine-tuning given
the dataset size of 500-600 samples, scaled from 250-300 real clauses) on original_clause → level_teen /
level_adult / level_senior.

*Depends on: A2*

**A7b. Risk Explanation Generator (not in original spec)** **P1/P2**
**AML** ✅ DONE

Flan-T5-base fine-tuned with a SEPARATE LoRA adapter from A7\'s
simplifier, generating risk_reason / consequence text. Selected via an
instruction prefix that carries A5\'s predicted clause_type and A6\'s
predicted risk_level --- this generator justifies whichever label
A5/A6 already produced (post-hoc rationalization, not independent
reasoning). Kept as a second adapter rather than folded into A7\'s own
LoRA because mixing explanation generation into the simplifier\'s small
LoRA risked degrading both, given the dataset size.

*Depends on: A5, A6 (consumes their predicted labels as prefix
conditioning), A7 (same base-model-loading pattern, separate adapter).*
*Implemented in `backend/app/services/risk_explainer.py`,
`ml/a7b_risk_explainer/a7b_train.py`.*

**A8. FastAPI Backend & Endpoints** **P1** **AML** ✅ DONE

Exposes A3--A7 as REST endpoints (e.g. /scan, /simplify, /classify,
/risk) that the React app calls. This is the literal contract between
the two tracks --- define its request/response shape as early as
possible so React can mock against it. (Implemented as
`backend/app/routers/documents.py`: `POST /v1/documents`,
`GET /v1/documents/{id}`, `POST /v1/documents/{id}/chat`.)

*Depends on: A3, A4, and at least stub versions of A5--A7*

**A9. Document Q&A / Retrieval** **P2** **AML** ✅ DONE

sentence-transformers + FAISS embedding search over a document\'s
clauses, ideally with hybrid (embedding + BM25 keyword) retrieval and
LLM re-ranking of top-k candidates. Used as-is, no training needed ---
can be built in parallel with A5--A7 once A3--A4 produce clean clause
text. (Implemented as `backend/app/services/chat_service.py`, labeled
"A9" in its own docstring, shipped as the app's "Ask AI" feature. Built
differently from the original spec: plain BM25 keyword retrieval +
hosted LLM (Groq/Gemini) generation, with the whole document passed in
context when it fits, instead of the sentence-transformers+FAISS+BM25
hybrid with re-ranking. Functionally complete and wired end-to-end via
`/chat` to `nyaya-simplify/screens/chat.tsx`.)

*Depends on: A3, A4*

**A10. Zero-Shot Baseline & Evaluation Harness** **P2** **AML**

Runs the same clauses through a general LLM (Claude/GPT) zero-shot and
compares against the fine-tuned models on readability scores,
classification F1, and OCR accuracy. Report the honest result even if it
doesn\'t favor the fine-tuned models --- this comparison is graded on
honesty, not on a flattering number.

*Depends on: A5, A6, A7*

**A11. Ask-Before-You-Sign Question Generator (Add-on D)** **P3**
**AML**

Optional. Auto-generates negotiation questions from clauses already
flagged caution/risky. Reuses A6\'s output directly --- no new model
needed, just a prompt/template over existing risk labels.

*Depends on: A6*

5\. Shared Modules (Need Both Tracks)

These are the features you specifically asked about --- like
OCR-to-results --- where a React screen and an AML pipeline are two
halves of the same feature. The fix for not blocking each other: agree
the JSON contract first, then each side builds against it independently.

**S1. Scan → OCR → Results Pipeline (the "OCR feature")** **P0/P1**
**SHARED** ✅ DONE

React (R4, R5, R6) captures the image and displays the outcome; AML (A3,
A4, A5, A6, A7, A8) does the actual OCR, clause splitting,
classification, risk scoring, and simplification. Agree the response
JSON shape (matching the dataset columns in Section 11 of the master
doc) in week 1--2, then R4--R6 and A3--A8 proceed fully in parallel,
meeting only at the API call.

*Depends on: R2 + A8\'s contract definition*

**S2. Chat / Q&A** **P1/P2** **SHARED** ✅ DONE

React (R9) is the chat UI and message state; AML (A9) is the retrieval +
answer generation behind /chat. Build R9 first against canned answers,
swap in the real endpoint once A9 is ready. (Wired end-to-end as the
"Ask AI" feature, not on canned answers.)

*Depends on: R9, A9*

**S3. Stamp Duty & Checklist Auto-Fill** **P2** **SHARED** ✅ DONE

React (R8, R12) renders the checklists; the rent amount and agreement
duration they auto-fill from come out of AML\'s clause
segmentation/classification (A4--A5). Specifically, the agreement duration comes from the clause classified as lease_term, and the rent amount from rent_payment. Until that\'s reliable, let the
user type rent/duration manually as a fallback --- don\'t block the
whole feature on extraction accuracy. (Auto-fill implemented in
`screens/documents.tsx`, with manual override still available.)

*Depends on: R8, R12, A4, A5*

**S4. Multilingual Output (Add-on E)** **P3** **SHARED** ✅ DONE

Optional. React (R15) needs translated strings; whether those come from
a translation API/model or hand-translated static strings is an
AML/tooling decision to make if this is picked up at all.
(Implemented as `i18n/translations.ts`, hand-translated static strings
for English/Hindi/Gujarati, wired into chat and UI strings.)

*Depends on: R15*

6\. Recommended Build Order (Combined Timeline)

  ----------- ------------------------ ------------------------ ------------------
  **Weeks**   **React Native Track**   **AML Track**            **Shared
                                                                Checkpoint**

  1--2        R1, R2 (against mocked   A1 (data collection ---  Agree the S1
              JSON), R3, R4            start immediately, it\'s request/response
                                       the long pole), A3 (OCR, JSON contract
                                       independent)             

  2--4        R5, R6 (built against    A2 (dataset generation), ---
              the dataset\'s sample    A4 (clause segmentation) 
              rows), R8 (checklist,                             
              fully independent)                                

  4--8        R7, R9 (UI only), R10,   A5, A6, A7 (fine-tune    S1 wired
              R11                      classifiers +            end-to-end as soon
                                       simplification), A8      as A8 exposes real
                                       (FastAPI endpoints), A9  endpoints
                                       (retrieval)              

  8--10       R12, R13; swap R9\'s     A10 (zero-shot baseline  S2, S3 wired
              canned answers for the   comparison), fix issues  end-to-end
              real /chat endpoint      found in integration     

  10--12      UI polish, end-to-end    Evaluation metrics,      Full demo on a
              device testing, EAS demo unseen-document testing, real, previously
              build                    write AML report         unseen document
                                       sections                 

  If time     R14, R15                 A11                      S4
  remains                                                       
  ----------- ------------------------ ------------------------ ------------------

7\. Priority Legend

  ---------- ------------------------------------------------------------
  **Tag**    **Meaning**

  P0         Foundation --- start this in week 1, nothing else in the
             track works without it.

  P1         Core deliverable --- required for the app to demo the four
             main pillars (extract, simplify, flag risk, answer
             questions) plus the checklist feature.

  P2         Important, real-world differentiator, but build only once
             P0/P1 work end-to-end.

  P3         Optional / stretch --- build only if time remains; otherwise
             mention as future work in the report.
  ---------- ------------------------------------------------------------

8\. One-Line Reminders

-   Don\'t start React screens R6--R9 waiting on real models --- mock
    the JSON shape from Section 11\'s sample row and build against that.

-   Don\'t start AML fine-tuning (A5--A7) before A1--A2 (real data) are
    actually done --- this is the phase most projects slip on.

-   R8, R11, R12 (checklist, notary/police finder, stamp duty) need zero
    ML and can be built by the React side entirely in parallel with
    AML\'s hardest weeks --- use them to keep the React track from
    idling while models are training.

-   The only hard sync point across both tracks is the API contract in
    S1 --- lock that down early and each side moves independently after
    that.
