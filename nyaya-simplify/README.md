# NyayaSimplify mobile app (React Native track: R1–R17, S1–S4)

The Expo / React Native app a tenant actually holds: scan or upload a rental agreement, read every clause in plain
language with a green/yellow/red risk badge, ask questions about *that* agreement, and get walked through everything that
comes after signing (stamp duty, documents, notarise or register, police verification, key dates).

> Project overview and phase history: [../README.md](../README.md) · The API this app calls:
> [../backend/README.md](../backend/README.md) · How the models behind the results were built: [../ml/README.md](../ml/README.md)

---

## Get started

```bash
npm install
npx expo start          # then open in Expo Go, an Android emulator, an iOS simulator, or a dev build
```

Create `nyaya-simplify/.env` to talk to a real backend:

```bash
EXPO_PUBLIC_USE_MOCK=false                 # default (unset) = mock data, with a visible MOCK DATA badge
EXPO_PUBLIC_API_URL=http://192.168.x.x:8000   # optional: your laptop's LAN IP (see below)
```

If `EXPO_PUBLIC_API_URL` is not set, `services/apiClient.ts` reuses the **Metro bundler's host** (the laptop's address as seen
from the phone) with port 8000, so a physical phone and the Android emulator (`10.0.2.2`) work without editing `.env`.
`localhost` on a phone is the phone itself, never the laptop.

Other scripts: `npm run lint`, `npm run i18n:sync` (fill missing Gujarati/Hindi strings), `npm run i18n:review`
(generate a side-by-side translation review sheet).

> Expo note for contributors: [AGENTS.md](AGENTS.md) says Expo's APIs have changed. Read the versioned Expo docs before
> writing Expo code rather than relying on memory.

---

## Why this track exists and how it was planned

The [Module Priority Guide](../docs/NyayaSimplify_Module_Priority_Guide.md) splits the project into two **independent
tracks** that meet only at an agreed API contract (shared module S1). The React Native track:

* **Started on day 1 without waiting for any model.** Every screen was first built against mocked JSON shaped like the
  dataset row in Master Doc §11 (`mock/mockData.ts`), then switched to the real backend.
* **Kept busy during the ML-heavy weeks** with the features that need **zero ML** (checklist, finder, stamp duty). The
  guide explicitly says not to "ML-wash" them: they are rule tables with cited sources.
* **Pivoted from "text simplifier" to "rental onboarding assistant"** after feedback from a practising advocate, recorded in
  [docs/NyayaSimplify_Feature_Spec.docx](../docs/NyayaSimplify_Feature_Spec.docx): simplification alone is now commodity,
  so the checklist, finder and stamp-duty features are what a generic chatbot cannot do.

### Timeline (from git history)

| When | Modules |
|---|---|
| 2026-08-16 → 08-24 | R1 project shell, R3 Home |
| 2026-08-26 | R4 Scan / Upload (camera, gallery, PDF) |
| 2026-08-27 | R5 Processing, R6 Results |
| 2026-09-23 | R7–R9; R2 switched from mocks to the **real backend** (S1 wired) |
| 2026-11-11 | Global journey progress bar and clause-reading coverage tracking |
| 2026-11-15 | R8 checklist phases 3–4 (documents, register and verify) |
| 2026-11-17 | R15 / S4 multilingual (English, Hindi, Gujarati) |
| 2026-11-18 | S2 "Ask AI" chat live, R11 nearby finder, R10 History, phase 6 Visit Kit |
| 2026-11-25 | Visible MOCK DATA badge instead of silently defaulting to mocks; dead API calls removed |

---

## Architecture

| Layer | Files | Notes |
|---|---|---|
| Routing | `app/` (expo-router, file-based) | Thin route files; `app/(tabs)/` = Home, History, Settings tabs; stack screens for scan → processing → results → clause-detail, chat, checklist, documents, register, visit-kit, timeline |
| Screens | `screens/*.tsx` | The real UI for each route |
| State | `contexts/AppContext.tsx` | React Context (Master Doc §6: "Redux is unnecessary at this scope"): current document, comprehension level, locale, checklist progress, history toggle |
| API | `services/api.ts`, `services/apiClient.ts` | R2: one typed module wrapping every endpoint; Axios instance; `USE_MOCKS` switch |
| On-device history | `services/historyStore.ts` | R10: AsyncStorage, one key per document, at most 20 documents |
| Rule tables | `constants/checklistRules.ts`, `stampDutyRules.ts`, `registerRules.ts`, `officeDirectory.ts` | All non-ML logic, every figure with its source |
| Pure logic | `utils/stampDuty.ts`, `utils/deadlines.ts` | No I/O, so it is trivially testable |
| i18n | `i18n/translations.ts`, `i18n/index.ts`, `i18n/glossary.json`, `i18n/reviewed-keys.json` | English is the source of truth |
| Types | `types/index.ts` | Mirrors `backend/app/schemas.py`, including the exact 16 clause types |

### The data contract with the backend (S1)

`POST /v1/documents` (multipart `file`) returns `202 {document_id}`. The Processing screen polls `GET /v1/documents/{id}` about once a second and
animates the **real** backend stage (`ocr → segmenting → classifying → assessing_risk → simplifying → indexing → done`).
Each clause arrives with `clause_type`, `risk_level`, `risk_reason`, `consequence` and **all three** simplifications
(`simplified: {teen, adult, senior}`). The app shows `clause.simplified[comprehensionLevel]`, so a History document re-renders
correctly after the user changes their level, with no re-processing.

---

## Module by module

### Core flow (S1: Scan → OCR → Results)

| Module | Screen | What it does and why |
|---|---|---|
| **R1** Setup and navigation | `app/_layout.tsx`, `app/(tabs)/_layout.tsx` | Expo managed workflow, tabs plus stack, Context provider, Axios base. Everything else sits on top |
| **R2** API layer | `services/api.ts` | Built against mocks first so screens didn't block on the API. `MockDataBadge` overlays every screen whenever mocks are active, so a demo can never silently show fake data |
| **R3** Home | `screens/home.tsx` | Intro, AI-assisted / not-legal-advice disclaimer, entry points to Scan, History and Key Dates |
| **R4** Scan / Upload | `app/scan.tsx` | `expo-camera` with alignment guide, `expo-image-picker` (gallery), `expo-document-picker` (PDF). It **only captures and uploads**; OCR happens on the backend |
| **R5** Processing | `screens/processing.tsx` | Staged pipeline timeline driven by the backend's real `stage`. Motion is transform/opacity only and is skipped when the OS "reduce motion" setting is on (`hooks/useReducedMotion.ts`) |
| **R6** Results | `screens/results.tsx`, `components/ClauseCard.tsx`, `RiskBadge.tsx` | "The single most important screen": simplified clause cards with green/yellow/red badges and a **review-coverage card** ("N of M risky clauses read") that feeds the journey checklist |
| **R7** Clause Detail | `screens/clauseDetail.tsx` | Original clause, simplification, risk reason and consequence. Model-written explanation text carries an **AI generated** pill (`AiGeneratedTag.tsx`) |
| **R13** Settings | `screens/settings.tsx` | Default comprehension level (Teen/Adult/Senior), language, history on/off and "delete all", about/disclaimer |

**Docs-vs-code note (reading level):** Master Doc §17 and guide R6 describe a Teen/Adult/Senior *toggle* on the Results
screen. The implemented design is that the level is **chosen in Settings and shown read-only elsewhere** (`ReadingLevelBadge.tsx`).
The code is the source of truth.

### Understanding the agreement

| Module | Screen | Notes |
|---|---|---|
| **R9 / S2** Ask AI chat | `screens/chat.tsx` | Questions about *this* document only. Answers cite clauses as tappable `#id` chips (only ids the backend verified exist), offer 2–3 follow-up suggestions, and follow the user's language and reading level. Backend: A9 in [backend/README.md](../backend/README.md#a9-ask-ai-grounded-chat-serviceschat_servicepy) |
| **R10** History | `screens/history.tsx`, `services/historyStore.ts` | **Privacy by design:** the backend forgets every scan on restart. History lives only on the phone (AsyncStorage), stores the analysis and never the image, can be turned off, and is capped at 20 |
| **R17** Key Dates | `screens/timeline.tsx`, `utils/deadlines.ts` | Deadline engine (not in the original spec): registration window closes at execution + 4 months (Registration Act 1908 s.23), late limit at + 8 months with a fine (s.25), notice deadline = end − notice period, agreement end = execution + term. **Pure rules, no LLM.** If the inputs are unusable it says so instead of inventing a date. (The file's own comment calls it "R14"; the real R14 is the comparison feature.) |

### After signing: R8 Mandatory Guidelines Checklist (Feature 1), extended

Originally "stamp / register / police / utilities". Re-scoped into a **6-phase, ~22-step end-to-end journey** that also
absorbs R11 and R12 as phases instead of separate screens. Progress rolls up into the global `JourneyProgressBar`.
Steps tick themselves from real trackers where possible, never as fake ticks.

| Phase | Screen | What it does |
|---|---|---|
| 1 Scan and capture | `checklist.tsx` | Clear pages, review pictures, upload |
| 2 Review and understand | `checklist.tsx` + Results coverage | Read every risky clause, check caution clauses, ask questions, negotiate |
| 3 Prepare documents | `screens/documents.tsx` | **R12 stamp-duty estimator** + document tracker (stamp paper, ID copies, owner's documents, signatures) |
| 4 Register and verify | `screens/register.tsx` | "Do I need to register?" answered from the term (s.17: ≥ 12 months is compulsory, which is why 11-month agreements exist), Sub-Registrar step, **police tenant verification**, receipt storage, **R11 finder** |
| 5 Utilities and move-in | `checklist.tsx` | Name change on bills, internet, society NOC, first month |
| 6 Professional help / Visit-Day Kit | `screens/visitKit.tsx` | One page answering *where do I go, who must come, what do I carry*, read from the phase 3–4 trackers |

**R12 / S3 Stamp duty (Feature 4):** `utils/stampDuty.ts` applies the Gujarat rule table in `constants/stampDutyRules.ts`
(Art. 30(a)(i) lease < 1 year residential: ₹500 + 40% additional duty under s.3A, minimum ₹700; sources: NeSL e-stamp
circular 2025, Gujarat Stamp (Amendment) Act 2025). It is a **table, not an API**, because India has no official stamp-duty API.
Each slab carries a confidence tag (only the < 1 year row is confirmed by the official schedule) and a deep link to
GARVI to pay. Rent and term are **auto-filled from the backend's extracted key terms** and the user can override them (S3).

**R11 Notary / registrar / police finder (Feature 3 + Add-on A):** the guide planned Google Places. It was built on
**OpenStreetMap** data instead, plus **Google Maps deep links** centred on the user for live notary listings. The reason:
there is no official notary/SRO/police API, and the app never invents addresses. Because the free public Overpass servers were
often "at capacity" during testing, `backend/scripts/build_osm_places.py` extracts police stations, courts and registrar
offices **once** from an OSM download into the bundled `assets/data/osm-places-gujarat.json`. Inside Gujarat, "near me" is
computed **on the phone** (instant, offline). Live Overpass is used only outside that area. Results carry OSM attribution, and the
police finder carries the "nearest station may not be your jurisdiction" disclaimer.

### Multilingual (R15 / S4)

English, Hindi and Gujarati UI strings live in `i18n/translations.ts`. English is the **single source of truth**.
`scripts/i18n-sync.mjs` machine-translates **only missing** keys (Gemini or Groq key from the environment, never bundled into
the app) into `i18n/generated/`, prints a diff, and **fails if `{placeholders}` don't match**. Keys listed in `reviewed-keys.json`
are locked so hand-reviewed translations are never overwritten. `i18n/glossary.json` keeps legal terms consistent, and
`npm run i18n:review` produces `review-sheet.html` for a human reviewer. Chat answers are generated in the selected language by the backend.

### Status against the guide

| Module | Guide status | In code |
|---|---|---|
| R1–R13, R15, R17, S1–S4 | ✅ | ✅ as described above |
| R14 Document Vault / Comparison (P3) | marked ✅ | History exists; **no side-by-side comparison screen was found** in the current code |
| R16 General / government-flagged clauses reference (P1) | not marked done | **no dedicated screen found** in the current code |

---

## Frontend concepts explained

| Concept | What it is | Where / why |
|---|---|---|
| **Expo managed workflow** | Expo builds and runs the native app, with no Xcode/Android Studio project to maintain | Fast iteration for a two-track student team; Expo Go for demos, EAS for builds |
| **expo-router (file-based routing)** | Each file in `app/` is a route; `(tabs)` is a route group | Navigation structure stays visible in the folder tree |
| **React Context** | App-wide state without prop drilling | Comprehension level, locale, current document and checklist progress are needed on almost every screen |
| **AsyncStorage** | Key-value storage on the device | On-device History and settings. One key per document stays under Android's ~2 MB per-item limit |
| **Mock-first development** | Build UI against fake data shaped like the real contract | Let R5–R9 be built in weeks 2–4 while models trained until week 8 |
| **Polling** | Repeated GET until a job is done | Matches the backend's async job design and shows real progress |
| **Rule-based, not "ML-washed"** | Deterministic logic from cited statutes and tables | Checklist, stamp duty, key dates and finder are honest about being rules, which is what makes them trustworthy |
| **Reduced motion** | Respecting the OS accessibility setting | Animations are skipped for users who opt out |
| **Grounded citations** | Every chat answer links to the clause it came from | Lets the user verify the answer instead of trusting it |
