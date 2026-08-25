**NyayaSimplify**

Feature Specification Document

*From \"Text Simplifier\" to \"Rental Onboarding Assistant\"*

*MSc IT Sem 9 --- Combined Project: AML + React Native Mobile
Development*

# **1. Why This Document Exists**

The project has evolved beyond \"simplify legal text.\" Feedback from a
practicing advocate highlighted that text simplification alone is now
commonly done by generic LLMs, and is not, by itself, a strong
differentiator. The stronger opportunity is combining simplification
with the real, practical, LOCAL steps a person must complete when
renting a home --- steps a generic chatbot cannot perform because they
require real-world, location-specific, and up-to-date information. This
document specifies the 4 confirmed core features, plus additional
feature options the team can consider adding if time allows.

# **2. Core Features (Confirmed)**

**Feature 1: Mandatory Guidelines Checklist**

> *\"Tell me everything I\'m legally supposed to do when renting this
> property --- in one checklist.\"*

**What the user sees**

After a document is scanned/uploaded, the app shows a checklist screen:
e.g. check Stamp the agreement, check Register or notarize (based on
rent/duration), check Complete police tenant verification, check
Transfer/set up utility bills. Each item can be tapped for a short
plain-language explanation of why it matters and roughly how to do it.

**How it works (technical)**

-   A static rule table (built by the team, not ML) that maps rent
    amount + agreement duration + state to which steps are mandatory
    (e.g., registration required above a certain rent/duration threshold
    in most states).

-   Checklist state is stored per document, so the user can tick items
    off as they complete them.

-   Content is derived from publicly available state government rules
    --- cite the source for each rule in the app for transparency.

**Data / APIs needed**

-   A small manually-researched reference table per state (rent/duration
    thresholds for registration, whether police verification is mandated
    in that city).

-   No external API strictly required for this feature alone.

**Primary subject:** React Native (UI/state) + light backend logic (rule
lookup, not ML) **Impact: High - turns the app from \"explainer\" into
\"action guide\"**

**Feature 2: Text Simplification (Original Core Feature)**

> *\"Rewrite this legal clause so I actually understand it.\"*

**What the user sees**

User scans/uploads a rental agreement; the app extracts each clause and
displays a simplified rewrite next to (or instead of) the original, with
a comprehension-level toggle (Teen / Adult / Senior) and risk
color-coding per clause.

**How it works (technical)**

-   OCR extracts text from the scanned image.

-   Rule-based clause segmentation splits text into individual clauses.

-   Fine-tuned Flan-T5 model rewrites each clause per comprehension
    level.

-   Fine-tuned classifier assigns clause type and risk level
    (safe/caution/risky) against reference norms.

**Data / APIs needed**

-   The team\'s self-built dataset (real seed clauses + LLM-assisted
    simplification/labels, human-reviewed).

-   No external API required at inference time once models are trained
    (or a fallback LLM API call for the comparison baseline).

**Primary subject:** Advanced Machine Learning (core AML deliverable)
**Impact: Medium-High - necessary foundation, but not the differentiator
by itself**

**Feature 3: Notary / Registration Assistance (Nearby Finder)**

> *\"Where do I actually go to get this agreement notarized or
> registered?\"*

**What the user sees**

After reviewing the agreement, the user taps \"Find Notary/Registrar
Near Me.\" The app shows a map + list of nearby notaries, sub-registrar
offices, or e-stamping centers, with names, addresses, phone numbers,
and distance - pulled from real location data, not invented.

**How it works (technical)**

-   Use the location the user grants (or an address they type/select) as
    the search origin.

-   Call the Google Places API with queries like \"notary near
    \[location\]\" or \"sub registrar office near \[location\].\"

-   Display results on a map view with tap-to-call phone numbers where
    available.

**Data / APIs needed**

-   Google Places API (already available as a connector/tool) - no
    separate dataset needed.

-   User\'s location permission (GPS) or manually entered
    address/pincode.

**Primary subject:** React Native (API integration + map UI) **Impact:
High - this is a real capability a plain LLM cannot provide**

**Feature 4: Stamp Duty Info + Required Documents Checklist**

> *\"How much will this cost me, and what documents do I need to
> bring?\"*

**What the user sees**

Based on the state (and rent amount/duration extracted from the scanned
document), the app shows: (a) the estimated stamp duty amount/percentage
for that state, and (b) a checklist of documents typically required for
registration/notarization (ID proof, address proof, passport photos, PAN
card, etc.).

**How it works (technical)**

-   A static, team-maintained lookup table: state maps to stamp duty
    rate/formula (sourced from official state stamp/registration
    department publications).

-   Apply the formula to the rent amount + duration already extracted
    from the scanned document (Feature 2) to estimate the cost.

-   A second static table: state/city maps to typically required
    documents list for agreement registration/notarization.

**Data / APIs needed**

-   Manually researched and compiled stamp duty tables per state (public
    government data, updated occasionally - not real-time API, does not
    need one).

-   Manually compiled required-documents checklist per state/city.

**Primary subject:** React Native (display) + light backend (lookup
logic, not ML) **Impact: High - directly answers \"what will this cost
and what do I bring,\" a top real pain point**

# **3. Why These 4 Features Work Well Together**

Feature 2 (simplification) tells the user WHAT the document says and
whether any clause is risky. Feature 1 (checklist) tells them WHAT THEY
MUST DO next. Features 3 and 4 (notary finder + stamp duty/documents)
tell them EXACTLY HOW and WHERE to do it, with real local information.
Together, these four cover the full journey from \"I don\'t understand
this document\" to \"I have completed everything required to legally
finalize this rental\" - which is a complete, defensible product story,
not just a text tool.

# **4. Additional Impactful Features (Recommendations Beyond the Core 4)**

Text simplification alone will not carry the project\'s
differentiation - the features below are optional additions, ranked by
realistic impact vs. effort, that push further into things a generic LLM
genuinely cannot do on its own (real data, real memory of the user\'s
own document, or real local logistics).

## **4.1 High Impact, Feasible in Remaining Timeline**

**A. Police Station Finder for Tenant Verification**

Same mechanism as the notary finder (Places API), specifically searching
\"police station near \[location\]\" and showing contact details, with a
clear disclaimer that the nearest station may not always be the correct
jurisdiction and should be confirmed. Directly extends Feature 1\'s
checklist with an actionable next step rather than just text.

.

**C. Document Vault / Comparison**

Let users store multiple scanned agreements (e.g., while comparing 2-3
rental options) and show a simple side-by-side comparison of key terms
(rent, deposit, notice period, risk flags) across them. This directly
uses the data already produced by Feature 2 with no new ML needed -
mostly a React Native/UI feature - and is a genuinely useful
decision-support tool no chatbot offers out of the box.

## **4.2 Medium Impact, Worth Considering If Time Allows**

**D. \"Ask Before You Sign\" Question Generator**

Based on the specific clauses detected as caution/risky, auto-generate a
short list of questions the user should ask the landlord before signing
(e.g., \"Ask the landlord to clarify who pays for major repairs, since
this clause does not specify it clearly\"). This is a light extension of
the existing risk-classification output - reuses Feature 2\'s models,
adds real negotiation value.

**E. Multilingual Output**

Show the simplified text and checklist in Hindi/Gujarati alongside
English, since many actual users are more comfortable in a regional
language than in English legal text. Adds real accessibility value;
effort depends on translation quality tooling chosen.

## **4.3 Lower Priority / Future Work (Mention, Don\'t Build)**

-   Exact police-station jurisdiction mapping (not just nearest) - data
    not reliably available publicly.

-   Live e-stamping vendor integration/purchase - regulatory/payment
    complexity beyond project scope.

-   Full digital signature / online registration submission - would
    require integration with state government systems not open for
    student project use.

# **5. Updated Feature Priority Table**

  -----------------------------------------------------------------------
  **Feature**             **Status**      **Primary        **Real-World
                                          Subject**        Impact**
  ----------------------- --------------- ---------------- --------------
  1\. Mandatory           Core (build)    React Native +   High
  Guidelines Checklist                    light backend    

  2\. Text                Core (build)    AML              Medium-High
  Simplification + Risk                                    (foundation)
  Flags                                                    

  3\. Notary/Registration Core (build)    React Native     High
  Finder                                  (API)            

  4\. Stamp Duty +        Core (build)    React Native +   High
  Documents Checklist                     light backend    

  A. Police Station       Recommended     React Native     High
  Finder                  add-on          (API)            

                                                           

  C. Document             Recommended     React Native     Medium-High
  Vault/Comparison        add-on                           

  D. Ask-Before-You-Sign  Optional        AML (reuse       Medium
  Questions                               models)          

  E. Multilingual Output  Optional        AML/React Native Medium

  F. Jurisdiction mapping Future work     \-               \-
  / e-stamp purchase /    only                             
  e-registration                                           
  -----------------------------------------------------------------------

# **6. Recommended Build Priority for Remaining Timeline**

1.  Finish Feature 2 (simplification + risk) - already in progress, core
    AML deliverable.

2.  Build Feature 1 (checklist) - mostly logic/UI, fast to implement,
    immediately raises perceived product value.

3.  Build Feature 3 (notary finder) and add-on A (police station finder)
    together, since both reuse the same Places API integration pattern -
    efficient to build back-to-back.

4.  Build Feature 4 (stamp duty + documents) - requires manual research
    time for the state-wise data table; assign this early so research
    isn\'t a bottleneck later.

5.  If time remains: add B (move-out reminder) and C (document
    vault/comparison), since both reuse data already produced by earlier
    features.

6.  Treat D, E, and F as optional/future-work talking points in the
    report, not committed deliverables.

*- End of Document -*
