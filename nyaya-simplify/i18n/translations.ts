// ---------------------------------------------------------------------------
// i18n — translation tables for English / Gujarati / Hindi.
//
// WHY HAND-ROLLED, NOT i18n-js:
//   Three languages, all left-to-right, and no pluralisation rules to handle.
//   That is the entire requirement, so a ~30-line lookup with `{placeholder}`
//   interpolation covers it with zero runtime dependencies and zero Intl
//   dependency on Hermes. Swap to i18n-js or react-i18next the day we need
//   plurals or ICU message format.
//
// SCOPE OF THIS FILE:
//   The app shell — tabs, Settings, Home, the journey bar, the Key Dates
//   screen — plus the checklist chrome and the full 24-step Sign-Safe
//   Checklist content (phase + step titles, summaries, descriptions, tips).
//   The clause explanations are the only surface deliberately NOT here: they
//   are content that has to be authored alongside the real dataset, so they
//   remain dataset-authored / out of scope.
//
// GENERATED LAYER:
//   English (`en`) is the single source of truth. `guTable` / `hiTable` below
//   hold the hand-authored translations; anything they omit is filled by
//   `scripts/i18n-sync.mjs` into i18n/generated/<locale>.json and layered in at
//   the bottom of this file. Every key that exists today is locked in
//   i18n/reviewed-keys.json, so the script only ever writes keys added after
//   the lock was seeded — the hand-written strings cannot be overwritten.
//   Run `npm run i18n:sync -- --check` to prove full coverage + placeholder
//   parity without touching the network.
// ---------------------------------------------------------------------------

import generatedGu from './generated/gu.json';
import generatedHi from './generated/hi.json';

export type LocaleCode = 'en' | 'gu' | 'hi';

export interface LocaleOption {
  code: LocaleCode;
  /** The language's own name, always written in its own script. */
  native: string;
  /** English name, for cross-reference. */
  english: string;
}

export const LOCALES: LocaleOption[] = [
  { code: 'en', native: 'English', english: 'English' },
  { code: 'gu', native: 'ગુજરાતી', english: 'Gujarati' },
  { code: 'hi', native: 'हिन्दी', english: 'Hindi' },
];

export const LOCALE_CODES: LocaleCode[] = LOCALES.map((l) => l.code);

export const DEFAULT_LOCALE: LocaleCode = 'en';

const en = {
  // Tabs
  'tab.home': 'Home',
  'tab.history': 'History',
  'tab.settings': 'Settings',

  // Common
  'common.back': 'Back',
  'common.optional': 'optional',

  // Journey progress bar
  'journey.title': 'Your Sign-Safe Journey',
  'journey.label': 'Sign-Safe journey',
  'journey.allDone': "All steps complete — you're move-in ready.",
  'journey.startPrompt': 'Start by scanning your rental agreement.',
  'journey.stepsDone': '{done} of {total} steps done',
  'journey.next': 'Next: {title}',

  // Reading levels
  'level.teen.label': 'Simple',
  'level.teen.desc': 'Simple words and short sentences',
  'level.adult.label': 'Standard',
  'level.adult.desc': 'Plain language, no legal background needed',
  'level.senior.label': 'Extra Clear',
  'level.senior.desc': 'Extra clear wording that avoids dense numbers',

  // Settings
  'settings.readingLevel': 'Reading level',
  'settings.readingLevelSub':
    'Choose how simplified the explanations are across the app',
  'settings.language': 'Language',
  'settings.languageSub': 'Choose the language for the app',
  'settings.languageNote':
    'The agreement text itself is always shown in the language it was written in.',
  'settings.about': 'About NyayaSimplify',
  'settings.aboutBody':
    'NyayaSimplify helps tenants understand rental agreements by simplifying legal language, flagging risky clauses, and answering questions about your specific document.',
  'settings.disclaimer': 'Disclaimer',
  'settings.disclaimerBody':
    'This application is developed as part of an MSc IT academic project. The analysis provided is AI-assisted and should not be considered professional legal advice. Always consult a qualified legal professional for important decisions.',
  'settings.feedback': 'Send Feedback',
  'settings.version': 'Version 1.0.0',

  // Home
  'home.tagline': 'Understand your rental agreement before you sign',
  'home.disclaimerBanner':
    'This app helps you understand your rental agreement. It does not provide legal advice.',
  'home.getStarted': 'Get Started',
  'home.scanTitle': 'Scan Agreement',
  'home.scanDesc':
    'Point your camera at a rental agreement to read and simplify it',
  'home.uploadTitle': 'Upload PDF',
  'home.uploadDesc': 'Choose a rental agreement PDF file from your device',
  'home.historyTitle': 'View History',
  'home.historyDesc': 'Access your previously scanned agreements',
  'home.datesTitle': 'Key Dates',
  'home.datesDesc': 'Deadlines computed from your agreement',
  'home.bottomDisclaimer':
    'NyayaSimplify is an educational project built to help tenants understand rental agreements. All analysis is AI-assisted and should not replace professional legal consultation.',

  // Key Dates (deadline engine)
  'timeline.title': 'Key Dates',
  'timeline.subtitle': 'Computed from your agreement, not typed by hand',
  'timeline.agreementDate': 'Agreement date',
  'timeline.agreementDateHint':
    'The date the agreement was signed (YYYY-MM-DD). We default to the scan date.',
  'timeline.term': 'Term',
  'timeline.notice': 'Notice period',
  'timeline.noticeHint': 'From the notice clause in your agreement',
  'timeline.monthsUnit': 'months',
  'timeline.registrationDeadline': 'Registration window closes',
  'timeline.graceDeadline': 'Late registration limit (with fine)',
  'timeline.noticeDeadline': 'Give notice by',
  'timeline.endDate': 'Agreement ends',
  'timeline.daysLeft': '{days} days left',
  'timeline.overdue': '{days} days overdue',
  'timeline.today': 'Due today',
  'timeline.basisRegistration':
    'Registration Act, 1908 — s.23: present within 4 months of execution.',
  'timeline.basisEnd': 'Your term, counted from the agreement date.',
  'timeline.basisNotice': 'End date minus the notice period.',
  'timeline.empty':
    'Enter the agreement date and term to see your deadlines.',
  'timeline.notRequired':
    'Not required for your term (under 12 months) — registration is optional.',
  'timeline.disclaimer':
    'Dates are computed from the figures you enter and the statutory rule shown. They are a reminder, not a legal notice.',

  // Checklist screen (chrome)
  'checklist.headerTitle': 'Sign-Safe Checklist',
  'checklist.headerSubtitle': 'From scan → sign → move-in',
  'checklist.flowHeading': 'The 6-phase rental process',
  'checklist.flowSub':
    'Complete them roughly in order. You can revisit any phase.',
  'checklist.progressTitle': 'Your progress',
  'checklist.progressAllDone': "All done — you're ready to move in.",
  'checklist.progressHalf': 'Past the halfway mark. Keep going.',
  'checklist.progressStart': 'Start with the top phases and work down.',
  'checklist.proTips': 'Pro tips',
  'checklist.stepFallback': 'Step',
  'checklist.phaseCtaDocs': 'Open tracker & stamp-duty estimator',
  'checklist.phaseCtaRegister': 'Open registration & verification guide',
  'checklist.footerDisclaimer':
    'Checklist is general guidance based on Indian rental-agreement best practices. Rules vary by state, city, and property type. Confirm jurisdiction-specific requirements with a licensed advocate or the local sub-registrar office for important decisions.',

  // Checklist content (phases + steps)
  'phase.phase_scan.title': '1. Scan & Capture',
  'phase.phase_scan.subtitle': 'Get the agreement into the app, legibly',
  'phase.phase_review.title': '2. Review & Understand',
  'phase.phase_review.subtitle': 'Read the AI flagged clauses — do not skip',
  'phase.phase_docs.title': '3. Prepare Documents',
  'phase.phase_docs.subtitle': 'Stamp paper, IDs, signatures',
  'phase.phase_authority.title': '4. Register & Verify',
  'phase.phase_authority.subtitle': 'Sub-registrar, police, notary',
  'phase.phase_movein.title': '5. Utilities & Move-In (Optional)',
  'phase.phase_movein.subtitle': 'Transfer utilities, do the walk-through',
  'phase.phase_pro.title': '6. Visit-Day Kit',
  'phase.phase_pro.subtitle': 'Where to go, who comes, what to carry',

  'checklist.scan_clear_pages.title': 'Capture every page clearly',
  'checklist.scan_clear_pages.summary':
    'A blurry page = useless OCR. Retake it right away — you will not get a better chance.',
  'checklist.scan_clear_pages.description':
    'Using the in-app camera (or a flatbed scanner if you have one), photograph every page of the physical rental agreement. Tips: use a well-lit, flat, plain surface; keep the camera parallel to the page; include all four corners; avoid glares from overhead lamps; capture every annexure / schedule / attachment — not just the signature pages. If uploading a PDF, confirm it is not password-protected and contains selectable text (scanned-image PDFs also work but are slower).',
  'checklist.scan_clear_pages.tip.0':
    'If handwriting is scribbled in the margins, snap an extra close-up of that section too.',
  'checklist.scan_clear_pages.tip.1':
    'For multi-page documents, keep pages in strict order — the app does not reorder them.',

  'checklist.scan_review_pictures.title': 'Review photos before uploading',
  'checklist.scan_review_pictures.summary':
    'Do a 10-second flip-through — if any page looks tilted, blurry, or cut off, retake it now.',
  'checklist.scan_review_pictures.description':
    'After capture, swipe through the preview thumbnails inside the app. Every number, every signature line, every stamp must be readable to the naked eye. The OCR engine is good but it is not magic — a photo you cannot read yourself will produce garbage output. Re-take immediately; once you leave the scan screen you lose the retake shortcut and have to begin over.',
  'checklist.scan_review_pictures.tip.0':
    'Zoom in on digits (rent, deposit, notice period) — these are the highest-value fields.',
  'checklist.scan_review_pictures.tip.1':
    'If a page has both English and Hindi/regional script, confirm both scripts are in focus.',

  'checklist.scan_upload_process.title': 'Wait for processing to finish',
  'checklist.scan_upload_process.summary':
    'Processing typically takes 30–60 seconds. Do not background or kill the app.',
  'checklist.scan_upload_process.description':
    'Once you confirm the photos, the app transmits them to the backend which runs OCR, clause segmentation, classification, risk detection, and simplification. A progress screen with step indicators is shown. If the app is killed mid-transfer, the request is aborted on-device and no partial document is stored. After the processing screen closes, you automatically land on the Results screen with your first simplified view.',
  'checklist.scan_upload_process.tip.0':
    'Expect 6–8 clauses per page. A 3-page agreement usually yields 15–22 clauses.',
  'checklist.scan_upload_process.tip.1':
    'If you see the error screen, retake the darkest/most blurry page and re-upload.',

  'checklist.review_summary.title': 'Read the Risk Overview summary first',
  'checklist.review_summary.summary':
    'The 3 colored dots at the top tell you how worried you should be before you even open a clause.',
  'checklist.review_summary.description':
    'On the Results screen, the Risk Overview card shows three counters: Risky (red), Caution (yellow), Safe (green). If the Risky count is ≥ 2, assume the agreement needs renegotiation and do not sign until you have read every flagged clause in full. If the Risky count is zero but Caution is ≥ 3, you are still in a "review carefully" zone — not a "sign now" zone.',
  'checklist.review_summary.tip.0':
    'Open the Clause Detail screen for EVERY red clause, not just the first one.',
  'checklist.review_summary.tip.1':
    'Take screenshots of the 2–3 most important red clauses to compare with any revised copy the landlord sends.',

  'checklist.review_all_risky.title':
    'Open every RISKY clause — read the consequence',
  'checklist.review_all_risky.summary':
    'A clause with no visible consequences can still ruin you. The "If you sign as-is" block is the most important paragraph on the screen.',
  'checklist.review_all_risky.description':
    'For every clause tagged Risky (red), tap into the Clause Detail screen. Read BOTH the simplified explanation AND the full "If you sign as-is" consequence block. Compare the consequence to your real situation. Example: a 7-day termination notice is materially worse if you have pets/kids/a job that cannot relocate that fast. Note the clauses you want renegotiated — write them down in your own notes app. Do NOT rely on memory during a phone call with the landlord.',
  'checklist.review_all_risky.tip.0':
    'Use the "Ask AI" button from Clause Detail to get plain-language follow-up answers.',
  'checklist.review_all_risky.tip.1':
    'If a Risky clause relates to deposit refund, send the clause text to a trusted friend or family member for a second opinion.',

  'checklist.review_caution.title': 'Review every CAUTION clause',
  'checklist.review_caution.summary':
    'Caution clauses are the ones that rarely ruin you but often annoy you for 11 months.',
  'checklist.review_caution.description':
    'Yellow / Caution clauses are individually less severe than red ones, but together they add up to a bad tenant experience. Typical Caution clauses: owner right of entry without 24-hr notice; minor penalty for a 1-day late payment; small repair bills billed to the tenant. Decide which Caution items you can live with vs. which ones you will politely push back on. Negotiate the 2–3 Caution items that matter most to you; do not attempt to renegotiate all of them — landlords will stop responding.',
  'checklist.review_caution.tip.0':
    'Ask AI "Is a X clause normal for a rental agreement in India?" to calibrate.',
  'checklist.review_caution.tip.1':
    'Save the chat history for clauses you want to bring up verbally later.',

  'checklist.review_ask_questions.title':
    'Ask questions in the Q&A chat (optional)',
  'checklist.review_ask_questions.summary':
    'Optional — ask only if something is unclear. If you ask just one question, make it about the security deposit refund.',
  'checklist.review_ask_questions.description':
    'Use the Chat / Q&A screen to interrogate the document directly. Sample questions that almost every tenant should ask: (1) "Exactly when and how is my security deposit refunded?" (2) "What repairs am I responsible for vs. the owner?" (3) "Can I renew after 11 months and on what terms?" (4) "What counts as a breach that allows the owner to terminate early?" If the chat says "I did not find that in the document," the clause is missing entirely — that itself is a red flag.',
  'checklist.review_ask_questions.tip.0':
    'Use the suggested-question chips on the first chat open — they are curated for rental agreements.',
  'checklist.review_ask_questions.tip.1':
    'If an answer cites a specific clause, tap the clause chip to verify the original wording yourself.',

  'checklist.review_negotiate.title':
    'Negotiate the bad clauses BEFORE signing',
  'checklist.review_negotiate.summary':
    'You have maximum leverage before you sign, not 6 months into the tenancy.',
  'checklist.review_negotiate.description':
    'List 2–4 clauses you want revised — short list, clearly worded. Send them via WhatsApp or email so there is a written record. Acceptable landlord concessions include: extending a 7-day notice to 30 days; capping penalty charges; removing an unrestricted owner-entry clause; splitting the maintenance / society charges with the owner. If the landlord refuses all changes AND there are ≥ 2 Risky clauses remaining: do not sign. Walk away. This is the single most common mistake tenants make: signing a bad agreement hoping the landlord "will not actually enforce it." They almost always do, eventually.',
  'checklist.review_negotiate.tip.0':
    'Be ready to offer something in exchange (e.g. 2 months deposit instead of 3 in return for a 30-day notice clause).',
  'checklist.review_negotiate.tip.1':
    'Every verbal promise must be written into the agreement addendum. Verbal promises are not legally enforceable in rent disputes.',

  'checklist.docs_stamp_paper.title':
    'Get e-stamp paper of the correct denomination',
  'checklist.docs_stamp_paper.summary':
    'Use the government e-stamp portal. Never sign on plain paper — it is not admissible as evidence.',
  'checklist.docs_stamp_paper.description':
    'Purchase the correct denomination of e-stamp paper for your agreement value. Visit your state SHCIL (Stock Holding Corporation of India Ltd) e-stamping portal or an authorised e-stamp vendor near the sub-registrar office. Carry: final rent figure, agreement duration, full names and addresses of both parties, and the draft agreement text. Ensure the stamp certificate shows the correct Consideration Amount and Parties. Do not proceed until you have the physical e-stamp certificate in your hands — receipts alone are not sufficient.',
  'checklist.docs_stamp_paper.tip.0':
    'Download the e-stamp certificate PDF and store it on Google Drive as well — paper receipts fade.',
  'checklist.docs_stamp_paper.tip.1':
    'Check the serial number on the SHCIL portal to confirm the stamp is genuine; duplicate stamps exist in some cities.',

  'checklist.docs_id_copies.title':
    'Arrange ID & address proofs for both parties',
  'checklist.docs_id_copies.summary':
    'Both sides need 2 IDs + passport photos. Prepare in duplicate — one set for the agreement, one for the police station.',
  'checklist.docs_id_copies.description':
    'Collect and self-attest the following for BOTH landlord (owner) AND tenant: (1) Aadhaar card copy — front AND back, (2) PAN card copy, (3) 2–3 recent passport-size photos, (4) one additional address proof (voter ID, passport, driving licence, or latest electricity bill) for the permanent address of each party. If the owner is signing via a POA (Power of Attorney) holder, the POA document must be registered / notarised and attached to the agreement packet as well.',
  'checklist.docs_id_copies.tip.0':
    'Cross the stamp on every photo so it cannot be reused — a common anti-forgery step registrars look for.',
  'checklist.docs_id_copies.tip.1':
    'If you are a NRI / foreign national tenant, carry a copy of your passport and visa page as well.',

  'checklist.docs_owner_documents.title':
    'Verify the owner actually owns the property',
  'checklist.docs_owner_documents.summary':
    'Do not pay money to someone who cannot produce a title document — many rental scams start this way.',
  'checklist.docs_owner_documents.description':
    "Ask to see one primary proof of ownership and take a signed, dated copy: (1) Original Sale Deed / Conveyance Deed in the owner's name, OR (2) latest Property Tax Receipt (Khata / mutation receipt) from the municipal body with the owner's name clearly visible, OR (3) Allotment Letter from the builder / housing society if it is a recent purchase. If the person signing is not the owner (e.g. parent signing for an NRI child), confirm the registered POA explicitly covers rental transactions. Do not hand over any advance deposit or token money without doing this verification.",
  'checklist.docs_owner_documents.tip.0':
    'A society share certificate alone is NOT a complete proof of ownership in most states; always cross-check against a sale deed or tax receipt.',
  'checklist.docs_owner_documents.tip.1':
    'The name on the ID must exactly match the name on the title document — initials / shorthand are a common source of registration rejection.',

  'checklist.docs_signatures.title':
    'Signatures on every page + witness (if needed)',
  'checklist.docs_signatures.summary':
    'Every single page needs full signatures, not just the last page. Ask the witnesses if this applies in your state.',
  'checklist.docs_signatures.description':
    'Both owner and tenant sign / put thumb impression at the bottom of EACH page of the final printed agreement, plus the signature block on the last page. Get the margin signatures done before registration — fixing a missing page signature after the sub-registrar has sealed the document is a tedious re-registration. Two witnesses are generally required for a registered rent agreement; both witnesses must also sign and print their full names and addresses. Witnesses should be present physically at registration, or sign the same copy ahead of time.',
  'checklist.docs_signatures.tip.0':
    'Use blue pen for signatures — most registrars prefer blue over black so photocopy detection is obvious.',
  'checklist.docs_signatures.tip.1':
    "On the last page, write \"Read and understood\" above each party's signature line, then sign — it avoids future \"I did not read it\" claims.",

  'checklist.reg_notarise_or_register.title':
    'Notary attestation (if under 12 months, optional)',
  'checklist.reg_notarise_or_register.summary':
    'For short agreements, a notary provides a cheap, same-day alternative to full registration — but it is weaker evidence in court.',
  'checklist.reg_notarise_or_register.description':
    'If your agreement is under 12 months and you have decided (informed) that registration is not legally required in your jurisdiction, notary attestation is the lightweight alternative. Visit any local notary public with the signed agreement packet and 2 government IDs. Fee is usually ₹200–₹800 including the notarial stamp. The notary will: verify your identity with Aadhaar/PAN, check that both parties signed voluntarily, apply a notarial seal with a registration number, and enter the transaction in their register. You leave the same day with an attested copy.',
  'checklist.reg_notarise_or_register.tip.0':
    "Keep a soft copy of the notary's seal / registration number so you can confirm authenticity later if needed.",
  'checklist.reg_notarise_or_register.tip.1':
    'Note that notarisation does NOT replace formal registration for agreements 12+ months — it is not valid for address-proof applications at banks or passport offices.',

  'checklist.reg_sub_registrar.title':
    'Register at the Sub-Registrar of Assurances',
  'checklist.reg_sub_registrar.summary':
    'This is the gold standard. A registered agreement is the strongest legal evidence in any rent dispute.',
  'checklist.reg_sub_registrar.description':
    'If the agreement duration is 12 months or longer (or if your state mandates registration for all L&L agreements — e.g. Maharashtra, Karnataka), register it at the local Sub-Registrar of Assurances office under whose jurisdiction the property falls. Both parties attend in person, with 2 witnesses. Bring: agreement on e-stamp paper, all ID/address proofs (original + 1 copy set), 2–3 passport photos each, the scheduled registration fee (usually paid online in advance via the state IGR portal). The registrar checks identities, reads the schedule, witnesses, collects fingerprints in the biometric register, seals both copies, and returns one copy each to landlord and tenant.',
  'checklist.reg_sub_registrar.tip.0':
    'Book a time-slot online via the state IGR portal if available — walk-in queues at sub-registrar offices are routinely 3+ hours long.',
  'checklist.reg_sub_registrar.tip.1':
    'You are legally entitled to walk out with a registered copy the same day; do not let touts tell you otherwise for an extra fee.',

  'checklist.reg_police_verification.title':
    'Police tenant / landlord verification',
  'checklist.reg_police_verification.summary':
    'Failing this gets both sides fined — up to ₹50,000 in cities like Delhi. Do it online.',
  'checklist.reg_police_verification.description':
    'Submit a tenant verification form at your local police station or, more commonly, through the state police / citizen services online portal. Required documents (scanned copies work for most portals): rental agreement, Aadhaar & PAN of both parties, passport photos, and the previous address proof of the tenant (rent receipt from the last landlord, or a letter from the hostel/college/PG). The police may or may not schedule a physical visit. Within 2–10 working days you receive an acknowledgement slip, which is what matters legally. Landlords: keep the acknowledgement slip on file for as long as the tenancy lasts — you need it for society gate-passes and address-proof requests.',
  'checklist.reg_police_verification.tip.0':
    'If the online portal shows "Verification Pending" for more than 14 days, visit the local Thana physically with your application number.',
  'checklist.reg_police_verification.tip.1':
    'Some landlords insist on this BEFORE allowing move-in — it is a reasonable request, do not push back.',

  'checklist.reg_receipt_safe.title':
    'Store all receipts digitally AND physically',
  'checklist.reg_receipt_safe.summary':
    'A registered agreement that you lost is legally equivalent to not having registered it.',
  'checklist.reg_receipt_safe.description':
    "Make a high-resolution scan of the final, sealed registered agreement plus: (1) the e-stamp certificate, (2) the sub-registrar receipt, (3) the police verification acknowledgment, (4) any token money / advance rent paid receipts, and (5) the society NOC if applicable. Store originals in a fire-safe / bank locker at your permanent address. Store digital copies in TWO separate locations: a password-protected PDF on Google Drive / OneDrive, and an offline encrypted copy on a USB drive or family member's phone. Share the digital link with one trusted family member in case you lose access.",
  'checklist.reg_receipt_safe.tip.0':
    'Name the files consistently: "2026-03_Rental_[FlatAddress]_Registered.pdf" so you can find them in 5 seconds during a dispute.',
  'checklist.reg_receipt_safe.tip.1':
    'If you are asked for the agreement for a passport application or bank account, submit a certified COPY, never the original.',

  'checklist.utils_name_change.title':
    'Transfer electricity & gas into your name',
  'checklist.utils_name_change.summary':
    'Outstanding electricity dues from the previous tenant are legally recoverable from the connection holder — do not inherit them.',
  'checklist.utils_name_change.description':
    'Before moving in, apply for a name-change / meter-shift with the local DISCOM (electricity distribution company) and PNG/city-gas provider. In most cities this can be done online via the DISCOM customer portal. You need: the registered agreement, ID proof, the latest meter reading (document it with a photo + timestamp), and a NOC letter from the owner. Pay any outstanding arrears shown on the account BEFORE the transfer — then get a written undertaking from the owner that anything before your move-in date is their liability. For water/sewerage and property tax, apply the same principle with the municipal body or society office.',
  'checklist.utils_name_change.tip.0':
    'Photograph every utility meter on move-in day, including the serial number visible. Email them to yourself and the landlord so there is a dated record.',
  'checklist.utils_name_change.tip.1':
    'Do not rely on a verbal "the society bills it all" — confirm whether the meter is sub-metered inside the flat or society-metered.',

  'checklist.utils_internet.title':
    'Apply for broadband 3–5 days before move-in',
  'checklist.utils_internet.summary':
    'New connection activations reliably run 48–96 hours. Plan around it.',
  'checklist.utils_internet.description':
    'Internet is a last-mile utility that is almost always a separate process from the owner / society. Call 2–3 local ISPs and compare the on-ground offerings for the exact building (society / apartment blocks often have exclusive wiring agreements that the owner is unaware of). Share a soft copy of the registered agreement as address proof at activation. Keep a copy of the installation receipt, the router serial number, and your customer ID — you will need all three when you call support at 11 pm on a Sunday.',
  'checklist.utils_internet.tip.0':
    'If you work from home, buy a low-cost 4G/5G hotspot as backup for the first month while the fibre line stabilises.',
  'checklist.utils_internet.tip.1':
    'Ask the previous tenant what ISP they used and if the wiring in the flat is intact — it may save you the "drilling holes in the wall" conversation with the owner.',

  'checklist.utils_society_noc.title':
    'Society NOC, gate-pass, and joint walk-through',
  'checklist.utils_society_noc.summary':
    'The walk-through is when you document pre-existing damage. Do it before you move a single box in.',
  'checklist.utils_society_noc.description':
    'Visit the society office (if applicable) to: (a) submit a copy of the registered agreement, (b) collect the society NOC where bye-laws require it, (c) obtain gate access passes, (d) confirm monthly maintenance, sinking fund, and parking charge contributions, and crucially (e) schedule a joint walk-through with the owner or society secretary. During the walk-through, document every pre-existing chip, scratch, stain, missing tile, cracked tap, broken cupboard handle, and appliance condition. Take dated photos AND make a written list. Both parties sign it at the bottom. This document is what you will rely on at vacating-time to get your full deposit back.',
  'checklist.utils_society_noc.tip.0':
    'Record a 2–3 minute silent video of every room as well. Courts accept video as evidence of condition.',
  'checklist.utils_society_noc.tip.1':
    'For white goods / ACs / geysers, run them for 5 minutes during the walk-through to confirm they work.',

  'checklist.utils_first_month.title':
    'Pay first month by traceable method & get receipt',
  'checklist.utils_first_month.summary':
    'Cash payments without a stamped receipt are the single most common source of "they never paid" disputes.',
  'checklist.utils_first_month.description':
    'Pay first month rent, security deposit, and any advance / token amounts via bank UPI, NEFT, RTGS, or an account payee cheque — never by un-receipted cash. If you must pay cash for a legitimate reason, insist on a printed rent receipt on 1-rupee revenue stamp, signed by the owner, listing exactly what the payment covers and the date. Store every rent receipt in the same digital folder as your registered agreement. Under Section 106 of the Transfer of Property Act, a notice is not valid unless there is proof of payment — receipts matter.',
  'checklist.utils_first_month.tip.0':
    'Set up a monthly calendar reminder 3 days before rent due date. Late payment penalties add up faster than you think.',
  'checklist.utils_first_month.tip.1':
    'If paying via UPI, add the remark "Rent for [Month] [Year] — [Flat address]" so the payment itself is a clear record.',

  // Results → Ask AI entry point
  'results.askAi.title': 'Ask AI',
  'results.askAi.subtitle': 'Ask any question about this agreement',

  // Chat / Ask AI (R9 + A9)
  'chat.title': 'Ask about this document',
  'chat.clausesIndexed': '{count} clauses read',
  'chat.goBack': 'Go back',
  'chat.clear': 'Clear chat',
  'chat.thisAgreement': 'this agreement',
  'chat.welcome': "Hi! I've read {title} and I'm ready to answer your questions.",
  'chat.welcomeGeneral':
    'Ask me anything about this rental agreement — rent, deposit, notice period, risks, repairs, or anything else.',
  'chat.welcomeClause':
    'Ask me anything about the "{type}" clause (clause {id}) or the full agreement.',
  'chat.disclaimer':
    'Answers are AI-generated from this document only and can be wrong. This is not legal advice.',
  'chat.suggestionsTitle': 'Try asking about:',
  'chat.suggest.risky.label': 'What should I watch out for?',
  'chat.suggest.risky.query':
    'Which clauses in this agreement are risky for me, and what should I watch out for?',
  'chat.suggest.deposit.label': 'When do I get my deposit back?',
  'chat.suggest.deposit.query':
    'How much is the security deposit, and when and how will it be refunded?',
  'chat.suggest.evict.label': 'Can the owner ask me to leave quickly?',
  'chat.suggest.evict.query':
    'What are the termination and notice period rules? Can the owner ask me to leave quickly?',
  'chat.suggest.rentHike.label': 'Can the rent be increased?',
  'chat.suggest.rentHike.query':
    'Can the rent be increased during this agreement, and by how much?',
  'chat.followUpsTitle': 'You could also ask:',
  'chat.basedOn': 'Based on:',
  'chat.thinking': 'Reading your agreement…',
  'chat.placeholder': 'Ask a question about this agreement…',
  'chat.send': 'Send message',
  'chat.waiting': 'Waiting for response',
  'chat.error':
    "Sorry, I couldn't reach the analysis service right now. Please check your connection and try again in a moment.",
  'chat.rateLimited': "You're asking very fast! Please wait a minute and try again.",
  'chat.emptyTitle': 'No document selected',
  'chat.emptyText':
    'Open a scanned agreement first, then ask questions about its clauses and risks.',
  'chat.emptyButton': 'Back to Results',
  'chat.focusLabel': 'Asking about clause {id}: {type}',
  'chat.focusClear': 'Ask about the whole agreement instead',
  'chat.clause.explain': 'Explain this clause simply',
  'chat.clause.risky': 'Is this clause risky for me?',
  'chat.clause.breach': 'What happens if I break this clause?',
  'chat.clause.negotiate': 'What should I ask the owner to change?',
  // R10 History (on this phone) + Phase 6 placeholder
  'common.cancel': 'Cancel',
  'checklist.phaseComingSoon': 'No ticking here. One page that tells you where to go, who must come and what to carry, so you leave home once, sign and you\'re done.',
  'history.privacyNote': 'Saved only on this phone. Our server forgets your agreement after the analysis.',
  'history.savingOff': 'Saving is turned off in Settings, so new agreements are not kept.',
  'history.emptyTitle': 'No saved agreements yet',
  'history.emptyText': 'Agreements you scan are saved here — on this phone only.',
  'history.scanButton': 'Scan an agreement',
  'history.meta': '{date} · {count} clauses',
  'history.risky': '{count} risky',
  'history.caution': '{count} to check',
  'history.count': '{count} saved on this phone',
  'history.delete': 'Delete',
  'history.deleteAll': 'Delete all',
  'history.deleteTitle': 'Delete this agreement?',
  'history.deleteBody': 'It will be removed from this phone.',
  'history.deleteAllTitle': 'Delete all saved agreements?',
  'history.deleteAllBody': 'Every saved analysis will be removed from this phone. This cannot be undone.',
  'history.openHint': 'Opens the saved analysis. Long-press to delete.',
  'history.openErrorTitle': 'Could not open',
  'history.openError': 'This saved agreement could not be read, so it was removed. Please scan it again.',
  'settings.privacy': 'Privacy & history',
  'settings.privacySub': 'Our server analyses your agreement and then forgets it. Your history stays on this phone.',
  'settings.saveHistory': 'Save agreements on this phone',
  'settings.saveHistoryDesc': 'Reopen past analyses from the History tab. Keeps the latest 20.',
  'settings.deleteHistory': 'Delete saved agreements ({count})',
  'chat.expired': 'This saved agreement is no longer on the analysis server (it forgets documents for privacy). Scan it again to ask questions — everything else on this screen still works.',
  // R8 Journey <-> agreement link
  'journey.forAgreement': 'For: {title} · {date}',
  'journey.newAgreement': 'New agreement',
  'journey.newTitle': 'Start a new agreement?',
  'journey.newBody': 'Your checklist is tracking “{title}” ({done} of {total} steps done). Scanning a new agreement starts a fresh checklist. The old analysis stays in History.',
  'journey.continueCurrent': 'Continue current',
  'journey.scanNew': 'Scan new',
  'checklist.trackingTitle': 'This checklist is for',
  'checklist.scannedOn': 'Scanned {date}',
  'checklist.openAgreement': 'Open agreement',
  'checklist.noAgreement': 'No agreement yet. Scan your rental agreement to start this checklist.',
  'history.trackingBadge': 'Checklist',
  // R8 Journey card + property type
  'journey.inProgressFor': 'In progress: {title}',
  'journey.completedFor': 'Completed: {title}',
  'journey.scannedLeft': 'Scanned {date} · {left} steps left',
  'journey.scannedOnly': 'Scanned {date}',
  'journey.continue': 'Continue',
  'journey.scanNewDoc': 'Scan new document',
  'documents.residentialHint': 'Home, flat, PG',
  'documents.commercialHint': 'Shop, office, godown',
  // R8 Phase 6 Visit-Day Kit
  'checklist.phaseCtaKit': 'Open your visit-day kit',
} as const;

export type TranslationKey = keyof typeof en;

const guTable: Partial<Record<TranslationKey, string>> = {
  'tab.home': 'હોમ',
  'tab.history': 'ઇતિહાસ',
  'tab.settings': 'સેટિંગ્સ',

  'common.back': 'પાછળ',
  'common.optional': 'વૈકલ્પિક',

  'journey.title': 'તમારી સાઇન-સેફ યાત્રા',
  'journey.label': 'સાઇન-સેફ યાત્રા',
  'journey.allDone': 'બધા પગલાં પૂરાં — તમે રહેવા માટે તૈયાર છો.',
  'journey.startPrompt': 'તમારો ભાડા કરાર સ્કેન કરીને શરૂ કરો.',
  'journey.stepsDone': '{total} માંથી {done} પગલાં પૂરાં',
  'journey.next': 'આગળ: {title}',

  'level.teen.label': 'સરળ',
  'level.teen.desc': 'સરળ શબ્દો અને ટૂંકા વાક્યો',
  'level.adult.label': 'પ્રમાણભૂત',
  'level.adult.desc': 'સાદી ભાષા, કાનૂની જ્ઞાનની જરૂર નથી',
  'level.senior.label': 'વધુ સ્પષ્ટ',
  'level.senior.desc': 'વધુ સ્પષ્ટ શબ્દો, ગૂંચવણભરી સંખ્યાઓ ટાળે છે',

  'settings.readingLevel': 'વાંચન સ્તર',
  'settings.readingLevelSub':
    'એપમાં સમજૂતી કેટલી સરળ હોય તે પસંદ કરો',
  'settings.language': 'ભાષા',
  'settings.languageSub': 'એપ માટે ભાષા પસંદ કરો',
  'settings.languageNote':
    'કરારનું લખાણ જે ભાષામાં લખાયું હોય તે જ ભાષામાં દેખાશે.',
  'settings.about': 'NyayaSimplify વિશે',
  'settings.aboutBody':
    'NyayaSimplify ભાડૂતોને ભાડા કરાર સમજવામાં મદદ કરે છે — કાનૂની ભાષા સરળ બનાવીને, જોખમી કલમો દર્શાવીને અને તમારા દસ્તાવેજ વિશેના પ્રશ્નોના જવાબ આપીને.',
  'settings.disclaimer': 'અસ્વીકરણ',
  'settings.disclaimerBody':
    'આ એપ્લિકેશન MSc IT ના શૈક્ષણિક પ્રોજેક્ટના ભાગરૂપે બનાવવામાં આવી છે. આપવામાં આવેલું વિશ્લેષણ AI-સહાયિત છે અને તેને વ્યાવસાયિક કાનૂની સલાહ ગણવી ન જોઈએ. મહત્વના નિર્ણયો માટે હંમેશા લાયક કાનૂની નિષ્ણાતની સલાહ લો.',
  'settings.feedback': 'પ્રતિસાદ મોકલો',
  'settings.version': 'આવૃત્તિ 1.0.0',

  'home.tagline': 'સાઇન કરતા પહેલાં તમારો ભાડા કરાર સમજો',
  'home.disclaimerBanner':
    'આ એપ તમને ભાડા કરાર સમજવામાં મદદ કરે છે. તે કાનૂની સલાહ આપતી નથી.',
  'home.getStarted': 'શરૂ કરો',
  'home.scanTitle': 'કરાર સ્કેન કરો',
  'home.scanDesc':
    'ભાડા કરાર વાંચવા અને સરળ બનાવવા માટે કેમેરો તેના પર રાખો',
  'home.uploadTitle': 'PDF અપલોડ કરો',
  'home.uploadDesc': 'તમારા ડિવાઇસમાંથી ભાડા કરારની PDF ફાઇલ પસંદ કરો',
  'home.historyTitle': 'ઇતિહાસ જુઓ',
  'home.historyDesc': 'અગાઉ સ્કેન કરેલા કરારો જુઓ',
  'home.datesTitle': 'મુખ્ય તારીખો',
  'home.datesDesc': 'તમારા કરાર પરથી ગણતરી કરેલી સમયમર્યાદા',
  'home.bottomDisclaimer':
    'NyayaSimplify એ ભાડૂતોને ભાડા કરાર સમજવામાં મદદ કરવા બનાવેલો શૈક્ષણિક પ્રોજેક્ટ છે. બધું વિશ્લેષણ AI-સહાયિત છે અને તે વ્યાવસાયિક કાનૂની સલાહનો વિકલ્પ નથી.',

  'timeline.title': 'મુખ્ય તારીખો',
  'timeline.subtitle': 'તમારા કરાર પરથી ગણતરી કરેલી, હાથે લખેલી નહીં',
  'timeline.agreementDate': 'કરારની તારીખ',
  'timeline.agreementDateHint':
    'કરાર સાઇન થયો તે તારીખ (YYYY-MM-DD). અમે સ્કેનની તારીખ વાપરીએ છીએ.',
  'timeline.term': 'મુદત',
  'timeline.notice': 'નોટિસ સમયગાળો',
  'timeline.noticeHint': 'તમારા કરારની નોટિસ કલમમાંથી',
  'timeline.monthsUnit': 'મહિના',
  'timeline.registrationDeadline': 'નોંધણીની છેલ્લી તારીખ',
  'timeline.graceDeadline': 'મોડી નોંધણીની હદ (દંડ સાથે)',
  'timeline.noticeDeadline': 'નોટિસ આપવાની છેલ્લી તારીખ',
  'timeline.endDate': 'કરાર પૂરો થાય છે',
  'timeline.daysLeft': '{days} દિવસ બાકી',
  'timeline.overdue': '{days} દિવસ વીતી ગયા',
  'timeline.today': 'આજે જ',
  'timeline.basisRegistration':
    'નોંધણી અધિનિયમ, 1908 — કલમ 23: અમલના 4 મહિનામાં રજૂ કરવું.',
  'timeline.basisEnd': 'તમારી મુદત, કરારની તારીખથી ગણીને.',
  'timeline.basisNotice': 'અંતિમ તારીખમાંથી નોટિસ સમયગાળો બાદ.',
  'timeline.empty':
    'તારીખો જોવા માટે કરારની તારીખ અને મુદત ભરો.',
  'timeline.notRequired':
    'તમારી મુદત માટે જરૂરી નથી (12 મહિનાથી ઓછી) — નોંધણી વૈકલ્પિક છે.',
  'timeline.disclaimer':
    'તારીખો તમે ભરેલા આંકડા અને દર્શાવેલા કાનૂની નિયમ પરથી ગણવામાં આવે છે. આ યાદ અપાવવા માટે છે, કાનૂની નોટિસ નથી.',
  // Chat / Ask AI
  'results.askAi.title': 'AI ને પૂછો',
  'results.askAi.subtitle': 'આ કરાર વિશે કોઈ પણ પ્રશ્ન પૂછો',
  'chat.title': 'આ દસ્તાવેજ વિશે પૂછો',
  'chat.clausesIndexed': '{count} કલમો વાંચી',
  'chat.goBack': 'પાછા જાઓ',
  'chat.clear': 'ચેટ સાફ કરો',
  'chat.thisAgreement': 'આ કરાર',
  'chat.welcome': 'નમસ્તે! મેં {title} વાંચી લીધો છે અને તમારા પ્રશ્નોના જવાબ આપવા તૈયાર છું.',
  'chat.welcomeGeneral':
    'આ ભાડા કરાર વિશે કંઈ પણ પૂછો — ભાડું, ડિપોઝિટ, નોટિસ સમયગાળો, જોખમો, સમારકામ કે બીજું કંઈ પણ.',
  'chat.welcomeClause': '"{type}" કલમ (કલમ {id}) અથવા આખા કરાર વિશે કંઈ પણ પૂછો.',
  'chat.disclaimer':
    'જવાબો AI દ્વારા ફક્ત આ દસ્તાવેજમાંથી બનાવેલા છે અને ખોટા હોઈ શકે. આ કાનૂની સલાહ નથી.',
  'chat.suggestionsTitle': 'આ પૂછી જુઓ:',
  'chat.suggest.risky.label': 'મારે કઈ બાબતોમાં સાવચેત રહેવું જોઈએ?',
  'chat.suggest.risky.query':
    'આ કરારની કઈ કલમો મારા માટે જોખમી છે, અને મારે કઈ બાબતોનું ધ્યાન રાખવું જોઈએ?',
  'chat.suggest.deposit.label': 'મારી ડિપોઝિટ ક્યારે પાછી મળશે?',
  'chat.suggest.deposit.query': 'સિક્યોરિટી ડિપોઝિટ કેટલી છે, અને તે ક્યારે અને કેવી રીતે પાછી મળશે?',
  'chat.suggest.evict.label': 'શું માલિક મને જલ્દી ઘર ખાલી કરવા કહી શકે?',
  'chat.suggest.evict.query':
    'કરાર રદ કરવાના અને નોટિસ સમયગાળાના નિયમો શું છે? શું માલિક મને જલ્દી ઘર ખાલી કરવા કહી શકે?',
  'chat.suggest.rentHike.label': 'શું ભાડું વધારી શકાય?',
  'chat.suggest.rentHike.query': 'શું આ કરાર દરમિયાન ભાડું વધારી શકાય, અને કેટલું?',
  'chat.followUpsTitle': 'તમે આ પણ પૂછી શકો:',
  'chat.basedOn': 'આના આધારે:',
  'chat.thinking': 'તમારો કરાર વાંચી રહ્યા છીએ…',
  'chat.placeholder': 'આ કરાર વિશે પ્રશ્ન પૂછો…',
  'chat.send': 'સંદેશ મોકલો',
  'chat.waiting': 'જવાબની રાહ',
  'chat.error':
    'માફ કરશો, અત્યારે સેવા સાથે જોડાઈ શકાયું નથી. કૃપા કરીને તમારું ઇન્ટરનેટ તપાસો અને થોડી વાર પછી ફરી પ્રયાસ કરો.',
  'chat.rateLimited': 'તમે બહુ ઝડપથી પૂછી રહ્યા છો! કૃપા કરીને એક મિનિટ રાહ જોઈને ફરી પ્રયાસ કરો.',
  'chat.emptyTitle': 'કોઈ દસ્તાવેજ પસંદ કર્યો નથી',
  'chat.emptyText': 'પહેલા સ્કેન કરેલો કરાર ખોલો, પછી તેની કલમો અને જોખમો વિશે પૂછો.',
  'chat.emptyButton': 'પરિણામો પર પાછા જાઓ',
  'chat.focusLabel': 'કલમ {id} વિશે પૂછી રહ્યા છો: {type}',
  'chat.focusClear': 'તેના બદલે આખા કરાર વિશે પૂછો',
  'chat.clause.explain': 'આ કલમ સરળ ભાષામાં સમજાવો',
  'chat.clause.risky': 'શું આ કલમ મારા માટે જોખમી છે?',
  'chat.clause.breach': 'જો હું આ કલમનો ભંગ કરું તો શું થાય?',
  'chat.clause.negotiate': 'મારે માલિકને શું બદલવા કહેવું જોઈએ?',
  // R10 History (on this phone) + Phase 6 placeholder
  'common.cancel': 'રદ કરો',
  'checklist.phaseComingSoon': 'અહીં કંઈ ટિક કરવાનું નથી. એક જ પાનું જે કહે છે ક્યાં જવું, કોણે આવવું અને શું સાથે રાખવું, જેથી તમે એક જ વાર જાઓ, સહી કરો અને કામ પૂરું.',
  'history.privacyNote': 'ફક્ત આ ફોનમાં સાચવેલું છે. વિશ્લેષણ પછી અમારું સર્વર તમારો કરાર ભૂલી જાય છે.',
  'history.savingOff': 'સેટિંગ્સમાં સાચવવાનું બંધ છે, તેથી નવા કરારો સાચવાતા નથી.',
  'history.emptyTitle': 'હજી કોઈ કરાર સાચવેલો નથી',
  'history.emptyText': 'તમે સ્કેન કરેલા કરારો અહીં સચવાય છે — ફક્ત આ ફોનમાં.',
  'history.scanButton': 'કરાર સ્કેન કરો',
  'history.meta': '{date} · {count} કલમો',
  'history.risky': '{count} જોખમી',
  'history.caution': '{count} તપાસવા જેવી',
  'history.count': 'આ ફોનમાં {count} સાચવેલા',
  'history.delete': 'કાઢી નાખો',
  'history.deleteAll': 'બધું કાઢી નાખો',
  'history.deleteTitle': 'આ કરાર કાઢી નાખવો છે?',
  'history.deleteBody': 'તે આ ફોનમાંથી દૂર થશે.',
  'history.deleteAllTitle': 'બધા સાચવેલા કરારો કાઢી નાખવા છે?',
  'history.deleteAllBody': 'દરેક સાચવેલું વિશ્લેષણ આ ફોનમાંથી દૂર થશે. આ પાછું લાવી શકાશે નહીં.',
  'history.openHint': 'સાચવેલું વિશ્લેષણ ખોલે છે. કાઢવા માટે લાંબું દબાવો.',
  'history.openErrorTitle': 'ખોલી શકાયું નહીં',
  'history.openError': 'આ સાચવેલો કરાર વાંચી શકાયો નહીં, તેથી તેને દૂર કરવામાં આવ્યો. કૃપા કરીને ફરી સ્કેન કરો.',
  'settings.privacy': 'ગોપનીયતા અને ઇતિહાસ',
  'settings.privacySub': 'અમારું સર્વર તમારા કરારનું વિશ્લેષણ કરીને પછી તેને ભૂલી જાય છે. તમારો ઇતિહાસ આ ફોનમાં જ રહે છે.',
  'settings.saveHistory': 'કરારો આ ફોનમાં સાચવો',
  'settings.saveHistoryDesc': 'ઇતિહાસ ટેબમાંથી જૂના વિશ્લેષણ ફરી ખોલો. છેલ્લા 20 સચવાય છે.',
  'settings.deleteHistory': 'સાચવેલા કરારો કાઢી નાખો ({count})',
  'chat.expired': 'આ સાચવેલો કરાર હવે વિશ્લેષણ સર્વર પર નથી (ગોપનીયતા માટે સર્વર દસ્તાવેજો ભૂલી જાય છે). પ્રશ્નો પૂછવા માટે તેને ફરી સ્કેન કરો — બાકીનું બધું પહેલાની જેમ ચાલે છે.',
  // R8 Journey <-> agreement link
  'journey.forAgreement': 'આ માટે: {title} · {date}',
  'journey.newAgreement': 'નવો કરાર',
  'journey.newTitle': 'નવો કરાર શરૂ કરવો છે?',
  'journey.newBody': 'તમારું ચેકલિસ્ટ “{title}” માટે ચાલુ છે ({total} માંથી {done} પગલાં પૂરાં). નવો કરાર સ્કેન કરવાથી નવું ચેકલિસ્ટ શરૂ થશે. જૂનું વિશ્લેષણ ઇતિહાસમાં રહેશે.',
  'journey.continueCurrent': 'ચાલુ કરાર ચાલુ રાખો',
  'journey.scanNew': 'નવો સ્કેન કરો',
  'checklist.trackingTitle': 'આ ચેકલિસ્ટ આ કરાર માટે છે',
  'checklist.scannedOn': 'સ્કેન કર્યો: {date}',
  'checklist.openAgreement': 'કરાર ખોલો',
  'checklist.noAgreement': 'હજી કોઈ કરાર નથી. આ ચેકલિસ્ટ શરૂ કરવા તમારો ભાડા કરાર સ્કેન કરો.',
  'history.trackingBadge': 'ચેકલિસ્ટ',
  // R8 Journey card + property type
  'journey.inProgressFor': 'ચાલુ છે: {title}',
  'journey.completedFor': 'પૂર્ણ: {title}',
  'journey.scannedLeft': 'સ્કેન: {date} · {left} પગલાં બાકી',
  'journey.scannedOnly': 'સ્કેન: {date}',
  'journey.continue': 'ચાલુ રાખો',
  'journey.scanNewDoc': 'નવો દસ્તાવેજ સ્કેન કરો',
  'documents.residentialHint': 'ઘર, ફ્લેટ, PG',
  'documents.commercialHint': 'દુકાન, ઓફિસ, ગોડાઉન',
  // R8 Phase 6 Visit-Day Kit
  'checklist.phaseCtaKit': 'તમારી મુલાકાત-દિવસ કિટ ખોલો',
};

const hiTable: Partial<Record<TranslationKey, string>> = {
  'tab.home': 'होम',
  'tab.history': 'इतिहास',
  'tab.settings': 'सेटिंग्स',

  'common.back': 'पीछे',
  'common.optional': 'वैकल्पिक',

  'journey.title': 'आपकी साइन-सेफ यात्रा',
  'journey.label': 'साइन-सेफ यात्रा',
  'journey.allDone': 'सभी चरण पूरे — आप रहने के लिए तैयार हैं।',
  'journey.startPrompt': 'अपना किराया अनुबंध स्कैन करके शुरू करें।',
  'journey.stepsDone': '{total} में से {done} चरण पूरे',
  'journey.next': 'आगे: {title}',

  'level.teen.label': 'सरल',
  'level.teen.desc': 'सरल शब्द और छोटे वाक्य',
  'level.adult.label': 'मानक',
  'level.adult.desc': 'सरल भाषा, कानूनी जानकारी की जरूरत नहीं',
  'level.senior.label': 'अतिरिक्त स्पष्ट',
  'level.senior.desc': 'अतिरिक्त स्पष्ट शब्द, जटिल संख्याओं से बचता है',

  'settings.readingLevel': 'पठन स्तर',
  'settings.readingLevelSub': 'ऐप में व्याख्या कितनी सरल हो, यह चुनें',
  'settings.language': 'भाषा',
  'settings.languageSub': 'ऐप के लिए भाषा चुनें',
  'settings.languageNote':
    'अनुबंध का पाठ उसी भाषा में दिखेगा जिस भाषा में वह लिखा गया है।',
  'settings.about': 'NyayaSimplify के बारे में',
  'settings.aboutBody':
    'NyayaSimplify किरायेदारों को किराया अनुबंध समझने में मदद करता है — कानूनी भाषा सरल करके, जोखिम भरी धाराएँ दिखाकर और आपके दस्तावेज़ से जुड़े सवालों के जवाब देकर।',
  'settings.disclaimer': 'अस्वीकरण',
  'settings.disclaimerBody':
    'यह ऐप्लिकेशन MSc IT के शैक्षणिक प्रोजेक्ट के हिस्से के रूप में बनाया गया है। दिया गया विश्लेषण AI-सहायित है और इसे पेशेवर कानूनी सलाह नहीं माना जाना चाहिए। महत्वपूर्ण निर्णयों के लिए हमेशा योग्य कानूनी विशेषज्ञ से सलाह लें।',
  'settings.feedback': 'प्रतिक्रिया भेजें',
  'settings.version': 'संस्करण 1.0.0',

  'home.tagline': 'साइन करने से पहले अपना किराया अनुबंध समझें',
  'home.disclaimerBanner':
    'यह ऐप आपको किराया अनुबंध समझने में मदद करता है। यह कानूनी सलाह नहीं देता।',
  'home.getStarted': 'शुरू करें',
  'home.scanTitle': 'अनुबंध स्कैन करें',
  'home.scanDesc':
    'किराया अनुबंध पढ़ने और सरल बनाने के लिए कैमरा उस पर रखें',
  'home.uploadTitle': 'PDF अपलोड करें',
  'home.uploadDesc': 'अपने डिवाइस से किराया अनुबंध की PDF फ़ाइल चुनें',
  'home.historyTitle': 'इतिहास देखें',
  'home.historyDesc': 'पहले स्कैन किए गए अनुबंध देखें',
  'home.datesTitle': 'मुख्य तारीखें',
  'home.datesDesc': 'आपके अनुबंध से निकाली गई समय-सीमाएँ',
  'home.bottomDisclaimer':
    'NyayaSimplify किरायेदारों को किराया अनुबंध समझने में मदद के लिए बनाया गया एक शैक्षणिक प्रोजेक्ट है। सारा विश्लेषण AI-सहायित है और पेशेवर कानूनी सलाह का विकल्प नहीं है।',

  'timeline.title': 'मुख्य तारीखें',
  'timeline.subtitle': 'आपके अनुबंध से निकाली गई, हाथ से लिखी नहीं',
  'timeline.agreementDate': 'अनुबंध की तारीख',
  'timeline.agreementDateHint':
    'जिस तारीख को अनुबंध साइन हुआ (YYYY-MM-DD)। हम स्कैन की तारीख इस्तेमाल करते हैं।',
  'timeline.term': 'अवधि',
  'timeline.notice': 'नोटिस अवधि',
  'timeline.noticeHint': 'आपके अनुबंध की नोटिस धारा से',
  'timeline.monthsUnit': 'महीने',
  'timeline.registrationDeadline': 'पंजीकरण की अंतिम तारीख',
  'timeline.graceDeadline': 'देर से पंजीकरण की सीमा (जुर्माने सहित)',
  'timeline.noticeDeadline': 'नोटिस देने की अंतिम तारीख',
  'timeline.endDate': 'अनुबंध समाप्त होता है',
  'timeline.daysLeft': '{days} दिन शेष',
  'timeline.overdue': '{days} दिन बीत गए',
  'timeline.today': 'आज ही',
  'timeline.basisRegistration':
    'पंजीकरण अधिनियम, 1908 — धारा 23: निष्पादन के 4 महीने के भीतर प्रस्तुत करें।',
  'timeline.basisEnd': 'आपकी अवधि, अनुबंध की तारीख से गिनकर।',
  'timeline.basisNotice': 'अंतिम तारीख में से नोटिस अवधि घटाकर।',
  'timeline.empty': 'तारीखें देखने के लिए अनुबंध की तारीख और अवधि भरें।',
  'timeline.notRequired':
    'आपकी अवधि के लिए ज़रूरी नहीं (12 महीने से कम) — पंजीकरण वैकल्पिक है।',
  'timeline.disclaimer':
    'तारीखें आपके भरे आँकड़ों और दिखाए गए कानूनी नियम से निकाली जाती हैं। ये याद दिलाने के लिए हैं, कानूनी नोटिस नहीं।',
  // Chat / Ask AI
  'results.askAi.title': 'AI से पूछें',
  'results.askAi.subtitle': 'इस अनुबंध के बारे में कोई भी सवाल पूछें',
  'chat.title': 'इस दस्तावेज़ के बारे में पूछें',
  'chat.clausesIndexed': '{count} शर्तें पढ़ी गईं',
  'chat.goBack': 'वापस जाएँ',
  'chat.clear': 'चैट साफ़ करें',
  'chat.thisAgreement': 'यह अनुबंध',
  'chat.welcome': 'नमस्ते! मैंने {title} पढ़ लिया है और आपके सवालों के जवाब देने के लिए तैयार हूँ।',
  'chat.welcomeGeneral':
    'इस किराया अनुबंध के बारे में कुछ भी पूछें — किराया, जमा राशि, नोटिस अवधि, जोखिम, मरम्मत या कुछ और।',
  'chat.welcomeClause': '"{type}" शर्त (शर्त {id}) या पूरे अनुबंध के बारे में कुछ भी पूछें।',
  'chat.disclaimer':
    'जवाब AI द्वारा केवल इसी दस्तावेज़ से बनाए गए हैं और गलत हो सकते हैं। यह कानूनी सलाह नहीं है।',
  'chat.suggestionsTitle': 'ये पूछकर देखें:',
  'chat.suggest.risky.label': 'मुझे किन बातों से सावधान रहना चाहिए?',
  'chat.suggest.risky.query':
    'इस अनुबंध की कौन-सी शर्तें मेरे लिए जोखिम भरी हैं, और मुझे किन बातों का ध्यान रखना चाहिए?',
  'chat.suggest.deposit.label': 'मेरी जमा राशि कब वापस मिलेगी?',
  'chat.suggest.deposit.query': 'सिक्योरिटी डिपॉज़िट कितना है, और यह कब और कैसे वापस मिलेगा?',
  'chat.suggest.evict.label': 'क्या मालिक मुझे जल्दी घर खाली करने को कह सकता है?',
  'chat.suggest.evict.query':
    'अनुबंध खत्म करने और नोटिस अवधि के नियम क्या हैं? क्या मालिक मुझे जल्दी घर खाली करने को कह सकता है?',
  'chat.suggest.rentHike.label': 'क्या किराया बढ़ाया जा सकता है?',
  'chat.suggest.rentHike.query': 'क्या इस अनुबंध के दौरान किराया बढ़ाया जा सकता है, और कितना?',
  'chat.followUpsTitle': 'आप यह भी पूछ सकते हैं:',
  'chat.basedOn': 'इन पर आधारित:',
  'chat.thinking': 'आपका अनुबंध पढ़ रहे हैं…',
  'chat.placeholder': 'इस अनुबंध के बारे में सवाल पूछें…',
  'chat.send': 'संदेश भेजें',
  'chat.waiting': 'जवाब का इंतज़ार',
  'chat.error':
    'माफ़ कीजिए, अभी सेवा से जुड़ नहीं पाए। कृपया अपना इंटरनेट कनेक्शन जाँचें और थोड़ी देर बाद फिर कोशिश करें।',
  'chat.rateLimited': 'आप बहुत तेज़ी से पूछ रहे हैं! कृपया एक मिनट रुककर फिर कोशिश करें।',
  'chat.emptyTitle': 'कोई दस्तावेज़ नहीं चुना गया',
  'chat.emptyText': 'पहले कोई स्कैन किया हुआ अनुबंध खोलें, फिर उसकी शर्तों और जोखिमों के बारे में पूछें।',
  'chat.emptyButton': 'नतीजों पर वापस जाएँ',
  'chat.focusLabel': 'शर्त {id} के बारे में पूछ रहे हैं: {type}',
  'chat.focusClear': 'इसके बजाय पूरे अनुबंध के बारे में पूछें',
  'chat.clause.explain': 'इस शर्त को आसान भाषा में समझाएँ',
  'chat.clause.risky': 'क्या यह शर्त मेरे लिए जोखिम भरी है?',
  'chat.clause.breach': 'अगर मैं यह शर्त तोड़ूँ तो क्या होगा?',
  'chat.clause.negotiate': 'मुझे मालिक से क्या बदलने को कहना चाहिए?',
  // R10 History (on this phone) + Phase 6 placeholder
  'common.cancel': 'रद्द करें',
  'checklist.phaseComingSoon': 'यहाँ कुछ टिक नहीं करना है। एक ही पेज जो बताता है कहाँ जाना है, किसे आना है और क्या साथ ले जाना है, ताकि आप एक बार जाएँ, साइन करें और काम पूरा।',
  'history.privacyNote': 'सिर्फ़ इसी फ़ोन में सेव है। विश्लेषण के बाद हमारा सर्वर आपका अनुबंध भूल जाता है।',
  'history.savingOff': 'सेटिंग्स में सेव करना बंद है, इसलिए नए अनुबंध नहीं रखे जाते।',
  'history.emptyTitle': 'अभी कोई अनुबंध सेव नहीं है',
  'history.emptyText': 'आपके स्कैन किए अनुबंध यहाँ सेव होते हैं — सिर्फ़ इसी फ़ोन में।',
  'history.scanButton': 'अनुबंध स्कैन करें',
  'history.meta': '{date} · {count} शर्तें',
  'history.risky': '{count} जोखिम भरी',
  'history.caution': '{count} जाँचने लायक',
  'history.count': 'इस फ़ोन में {count} सेव',
  'history.delete': 'हटाएँ',
  'history.deleteAll': 'सब हटाएँ',
  'history.deleteTitle': 'यह अनुबंध हटाना है?',
  'history.deleteBody': 'यह इस फ़ोन से हट जाएगा।',
  'history.deleteAllTitle': 'सभी सेव किए अनुबंध हटाने हैं?',
  'history.deleteAllBody': 'सेव किया हर विश्लेषण इस फ़ोन से हट जाएगा। इसे वापस नहीं लाया जा सकता।',
  'history.openHint': 'सेव किया विश्लेषण खोलता है। हटाने के लिए देर तक दबाएँ।',
  'history.openErrorTitle': 'खोल नहीं सके',
  'history.openError': 'यह सेव किया अनुबंध पढ़ा नहीं जा सका, इसलिए इसे हटा दिया गया। कृपया इसे फिर से स्कैन करें।',
  'settings.privacy': 'गोपनीयता और इतिहास',
  'settings.privacySub': 'हमारा सर्वर आपके अनुबंध का विश्लेषण करके उसे भूल जाता है। आपका इतिहास इसी फ़ोन में रहता है।',
  'settings.saveHistory': 'अनुबंध इस फ़ोन में सेव करें',
  'settings.saveHistoryDesc': 'इतिहास टैब से पुराने विश्लेषण फिर खोलें। आख़िरी 20 सेव रहते हैं।',
  'settings.deleteHistory': 'सेव किए अनुबंध हटाएँ ({count})',
  'chat.expired': 'यह सेव किया अनुबंध अब विश्लेषण सर्वर पर नहीं है (गोपनीयता के लिए सर्वर दस्तावेज़ भूल जाता है)। सवाल पूछने के लिए इसे फिर से स्कैन करें — बाकी सब पहले जैसा काम करता है।',
  // R8 Journey <-> agreement link
  'journey.forAgreement': 'इसके लिए: {title} · {date}',
  'journey.newAgreement': 'नया अनुबंध',
  'journey.newTitle': 'नया अनुबंध शुरू करें?',
  'journey.newBody': 'आपकी चेकलिस्ट “{title}” के लिए चल रही है ({total} में से {done} चरण पूरे)। नया अनुबंध स्कैन करने पर नई चेकलिस्ट शुरू होगी। पुराना विश्लेषण इतिहास में रहेगा।',
  'journey.continueCurrent': 'मौजूदा जारी रखें',
  'journey.scanNew': 'नया स्कैन करें',
  'checklist.trackingTitle': 'यह चेकलिस्ट इस अनुबंध के लिए है',
  'checklist.scannedOn': 'स्कैन किया: {date}',
  'checklist.openAgreement': 'अनुबंध खोलें',
  'checklist.noAgreement': 'अभी कोई अनुबंध नहीं है। यह चेकलिस्ट शुरू करने के लिए अपना किराया अनुबंध स्कैन करें।',
  'history.trackingBadge': 'चेकलिस्ट',
  // R8 Journey card + property type
  'journey.inProgressFor': 'जारी है: {title}',
  'journey.completedFor': 'पूरा हुआ: {title}',
  'journey.scannedLeft': 'स्कैन: {date} · {left} चरण बाकी',
  'journey.scannedOnly': 'स्कैन: {date}',
  'journey.continue': 'जारी रखें',
  'journey.scanNewDoc': 'नया दस्तावेज़ स्कैन करें',
  'documents.residentialHint': 'घर, फ्लैट, PG',
  'documents.commercialHint': 'दुकान, ऑफिस, गोदाम',
  // R8 Phase 6 Visit-Day Kit
  'checklist.phaseCtaKit': 'अपनी विज़िट-डे किट खोलें',
};

export const TRANSLATIONS: Record<LocaleCode, Record<TranslationKey, string>> = {
  en,
  // Generated values sit *under* the hand-written table, so a reviewed
  // translation always wins over anything the script produced.
  gu: {
    ...(generatedGu as Partial<Record<TranslationKey, string>>),
    ...guTable,
  } as Record<TranslationKey, string>,
  hi: {
    ...(generatedHi as Partial<Record<TranslationKey, string>>),
    ...hiTable,
  } as Record<TranslationKey, string>,
};
