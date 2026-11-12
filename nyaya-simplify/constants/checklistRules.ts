// ---------------------------------------------------------------------------
// R8 — Mandatory Guidelines: END-TO-END PROCESS CHECKLIST
//
// The user explicitly asked us to re-scope R8. It used to cover ONLY the
// post-scan stamp/register/police steps. Now it covers the FULL user
// journey from "I have a rental agreement to sign" through to "I have
// everything registered, verified, and even know where to find a notary
// or advocate if I need help." — 6 Phases, ~20 steps.
//
// Per docs instructions: "No ML involved — pure React + a lookup table."
// ---------------------------------------------------------------------------
import type { ChecklistItem } from '@/types';

export interface ProcessStep extends ChecklistItem {
  /** Which phase group this step belongs to (see PHASES below) */
  phaseId: PhaseId;
  /** Short bold sub-heading shown when this row is expanded */
  quickSummary?: string;
  /** Optional links/CTA text shown at the bottom of the expanded row */
  proTips?: string[];
}

export type PhaseId =
  | 'phase_scan'
  | 'phase_review'
  | 'phase_docs'
  | 'phase_authority'
  | 'phase_movein'
  | 'phase_pro'
  | 'phase_legacy';

export interface Phase {
  id: PhaseId;
  /** Emoji-free short title. Icons come from Ionicons in the UI layer. */
  title: string;
  subtitle: string;
  /** Ionicon name used in the UI column. */
  icon:
    | 'scan-outline'
    | 'shield-checkmark-outline'
    | 'document-text-outline'
    | 'business-outline'
    | 'home-outline'
    | 'people-outline'
    | 'checkbox-outline';
}

export const PHASES: Phase[] = [
  {
    id: 'phase_scan',
    title: '1. Scan & Capture',
    subtitle: 'Get the agreement into the app, legibly',
    icon: 'scan-outline',
  },
  {
    id: 'phase_review',
    title: '2. Review & Understand',
    subtitle: 'Read the AI flagged clauses — do not skip',
    icon: 'shield-checkmark-outline',
  },
  {
    id: 'phase_docs',
    title: '3. Prepare Documents',
    subtitle: 'Stamp paper, IDs, signatures',
    icon: 'document-text-outline',
  },
  {
    id: 'phase_authority',
    title: '4. Register & Verify',
    subtitle: 'Sub-registrar, police, notary',
    icon: 'business-outline',
  },
  {
    id: 'phase_movein',
    title: '5. Utilities & Move-In',
    subtitle: 'Transfer utilities, do the walk-through',
    icon: 'home-outline',
  },
  {
    id: 'phase_pro',
    title: '6. Professional Help (Optional)',
    subtitle: 'When to call a notary or advocate',
    icon: 'people-outline',
  },
];

// ---------------------------------------------------------------------------
// The actual step list — researched, static, pure data. No ML.
// `generateProcessChecklist()` is what the UI actually renders.
// ---------------------------------------------------------------------------

const STEPS: ProcessStep[] = [
  // Phase 1 — Scan & Capture ------------------------------------------------
  {
    id: 'scan_clear_pages',
    phaseId: 'phase_scan',
    title: 'Capture every page clearly',
    quickSummary:
      'A blurry page = useless OCR. Retake it right away — you will not get a better chance.',
    description:
      'Using the in-app camera (or a flatbed scanner if you have one), photograph every page of the physical rental agreement. Tips: use a well-lit, flat, plain surface; keep the camera parallel to the page; include all four corners; avoid glares from overhead lamps; capture every annexure / schedule / attachment — not just the signature pages. If uploading a PDF, confirm it is not password-protected and contains selectable text (scanned-image PDFs also work but are slower).',
    proTips: [
      'If handwriting is scribbled in the margins, snap an extra close-up of that section too.',
      'For multi-page documents, keep pages in strict order — the app does not reorder them.',
    ],
    completed: false,
  },
  {
    id: 'scan_review_pictures',
    phaseId: 'phase_scan',
    title: 'Review photos before uploading',
    quickSummary:
      'Do a 10-second flip-through — if any page looks tilted, blurry, or cut off, retake it now.',
    description:
      'After capture, swipe through the preview thumbnails inside the app. Every number, every signature line, every stamp must be readable to the naked eye. The OCR engine is good but it is not magic — a photo you cannot read yourself will produce garbage output. Re-take immediately; once you leave the scan screen you lose the retake shortcut and have to begin over.',
    proTips: [
      'Zoom in on digits (rent, deposit, notice period) — these are the highest-value fields.',
      'If a page has both English and Hindi/regional script, confirm both scripts are in focus.',
    ],
    completed: false,
  },
  {
    id: 'scan_upload_process',
    phaseId: 'phase_scan',
    title: 'Wait for processing to finish',
    quickSummary:
      'Processing typically takes 30–60 seconds. Do not background or kill the app.',
    description:
      'Once you confirm the photos, the app transmits them to the backend which runs OCR, clause segmentation, classification, risk detection, and simplification. A progress screen with step indicators is shown. If the app is killed mid-transfer, the request is aborted on-device and no partial document is stored. After the processing screen closes, you automatically land on the Results screen with your first simplified view.',
    proTips: [
      'Expect 6–8 clauses per page. A 3-page agreement usually yields 15–22 clauses.',
      'If you see the error screen, retake the darkest/most blurry page and re-upload.',
    ],
    completed: false,
  },

  // Phase 2 — Review & Understand -------------------------------------------
  {
    id: 'review_summary',
    phaseId: 'phase_review',
    title: 'Read the Risk Overview summary first',
    quickSummary:
      'The 3 colored dots at the top tell you how worried you should be before you even open a clause.',
    description:
      'On the Results screen, the Risk Overview card shows three counters: Risky (red), Caution (yellow), Safe (green). If the Risky count is ≥ 2, assume the agreement needs renegotiation and do not sign until you have read every flagged clause in full. If the Risky count is zero but Caution is ≥ 3, you are still in a "review carefully" zone — not a "sign now" zone.',
    proTips: [
      'Open the Clause Detail screen for EVERY red clause, not just the first one.',
      'Take screenshots of the 2–3 most important red clauses to compare with any revised copy the landlord sends.',
    ],
    completed: false,
  },
  {
    id: 'review_all_risky',
    phaseId: 'phase_review',
    title: 'Open every RISKY clause — read the consequence',
    quickSummary:
      'A clause with no visible consequences can still ruin you. The "If you sign as-is" block is the most important paragraph on the screen.',
    description:
      'For every clause tagged Risky (red), tap into the Clause Detail screen. Read BOTH the simplified explanation AND the full "If you sign as-is" consequence block. Compare the consequence to your real situation. Example: a 7-day termination notice is materially worse if you have pets/kids/a job that cannot relocate that fast. Note the clauses you want renegotiated — write them down in your own notes app. Do NOT rely on memory during a phone call with the landlord.',
    proTips: [
      'Use the "Ask AI" button from Clause Detail to get plain-language follow-up answers.',
      'If a Risky clause relates to deposit refund, send the clause text to a trusted friend or family member for a second opinion.',
    ],
    completed: false,
  },
  {
    id: 'review_caution',
    phaseId: 'phase_review',
    title: 'Review every CAUTION clause',
    quickSummary:
      'Caution clauses are the ones that rarely ruin you but often annoy you for 11 months.',
    description:
      'Yellow / Caution clauses are individually less severe than red ones, but together they add up to a bad tenant experience. Typical Caution clauses: owner right of entry without 24-hr notice; minor penalty for a 1-day late payment; small repair bills billed to the tenant. Decide which Caution items you can live with vs. which ones you will politely push back on. Negotiate the 2–3 Caution items that matter most to you; do not attempt to renegotiate all of them — landlords will stop responding.',
    proTips: [
      'Ask AI "Is a X clause normal for a rental agreement in India?" to calibrate.',
      'Save the chat history for clauses you want to bring up verbally later.',
    ],
    completed: false,
  },
  {
    id: 'review_ask_questions',
    phaseId: 'phase_review',
    title: 'Ask questions in the Q&A chat (optional)',
    quickSummary:
      'Optional — ask only if something is unclear. If you ask just one question, make it about the security deposit refund.',
    description:
      'Use the Chat / Q&A screen to interrogate the document directly. Sample questions that almost every tenant should ask: (1) "Exactly when and how is my security deposit refunded?" (2) "What repairs am I responsible for vs. the owner?" (3) "Can I renew after 11 months and on what terms?" (4) "What counts as a breach that allows the owner to terminate early?" If the chat says "I did not find that in the document," the clause is missing entirely — that itself is a red flag.',
    proTips: [
      'Use the suggested-question chips on the first chat open — they are curated for rental agreements.',
      'If an answer cites a specific clause, tap the clause chip to verify the original wording yourself.',
    ],
    completed: false,
  },
  {
    id: 'review_negotiate',
    phaseId: 'phase_review',
    title: 'Negotiate the bad clauses BEFORE signing',
    quickSummary:
      'You have maximum leverage before you sign, not 6 months into the tenancy.',
    description:
      'List 2–4 clauses you want revised — short list, clearly worded. Send them via WhatsApp or email so there is a written record. Acceptable landlord concessions include: extending a 7-day notice to 30 days; capping penalty charges; removing an unrestricted owner-entry clause; splitting the maintenance / society charges with the owner. If the landlord refuses all changes AND there are ≥ 2 Risky clauses remaining: do not sign. Walk away. This is the single most common mistake tenants make: signing a bad agreement hoping the landlord "will not actually enforce it." They almost always do, eventually.',
    proTips: [
      'Be ready to offer something in exchange (e.g. 2 months deposit instead of 3 in return for a 30-day notice clause).',
      'Every verbal promise must be written into the agreement addendum. Verbal promises are not legally enforceable in rent disputes.',
    ],
    completed: false,
  },

  // Phase 3 — Prepare Documents ---------------------------------------------
  {
    id: 'docs_stamp_paper',
    phaseId: 'phase_docs',
    title: 'Get e-stamp paper of the correct denomination',
    quickSummary:
      'Use the government e-stamp portal. Never sign on plain paper — it is not admissible as evidence.',
    description:
      'Purchase the correct denomination of e-stamp paper for your agreement value. Visit your state SHCIL (Stock Holding Corporation of India Ltd) e-stamping portal or an authorised e-stamp vendor near the sub-registrar office. Carry: final rent figure, agreement duration, full names and addresses of both parties, and the draft agreement text. Ensure the stamp certificate shows the correct Consideration Amount and Parties. Do not proceed until you have the physical e-stamp certificate in your hands — receipts alone are not sufficient.',
    proTips: [
      'Download the e-stamp certificate PDF and store it on Google Drive as well — paper receipts fade.',
      'Check the serial number on the SHCIL portal to confirm the stamp is genuine; duplicate stamps exist in some cities.',
    ],
    completed: false,
  },
  {
    id: 'docs_id_copies',
    phaseId: 'phase_docs',
    title: 'Arrange ID & address proofs for both parties',
    quickSummary:
      'Both sides need 2 IDs + passport photos. Prepare in duplicate — one set for the agreement, one for the police station.',
    description:
      'Collect and self-attest the following for BOTH landlord (owner) AND tenant: (1) Aadhaar card copy — front AND back, (2) PAN card copy, (3) 2–3 recent passport-size photos, (4) one additional address proof (voter ID, passport, driving licence, or latest electricity bill) for the permanent address of each party. If the owner is signing via a POA (Power of Attorney) holder, the POA document must be registered / notarised and attached to the agreement packet as well.',
    proTips: [
      'Cross the stamp on every photo so it cannot be reused — a common anti-forgery step registrars look for.',
      'If you are a NRI / foreign national tenant, carry a copy of your passport and visa page as well.',
    ],
    completed: false,
  },
  {
    id: 'docs_owner_documents',
    phaseId: 'phase_docs',
    title: 'Verify the owner actually owns the property',
    quickSummary:
      'Do not pay money to someone who cannot produce a title document — many rental scams start this way.',
    description:
      'Ask to see one primary proof of ownership and take a signed, dated copy: (1) Original Sale Deed / Conveyance Deed in the owner\'s name, OR (2) latest Property Tax Receipt (Khata / mutation receipt) from the municipal body with the owner\'s name clearly visible, OR (3) Allotment Letter from the builder / housing society if it is a recent purchase. If the person signing is not the owner (e.g. parent signing for an NRI child), confirm the registered POA explicitly covers rental transactions. Do not hand over any advance deposit or token money without doing this verification.',
    proTips: [
      'A society share certificate alone is NOT a complete proof of ownership in most states; always cross-check against a sale deed or tax receipt.',
      'The name on the ID must exactly match the name on the title document — initials / shorthand are a common source of registration rejection.',
    ],
    completed: false,
  },
  {
    id: 'docs_signatures',
    phaseId: 'phase_docs',
    title: 'Signatures on every page + witness (if needed)',
    quickSummary:
      'Every single page needs full signatures, not just the last page. Ask the witnesses if this applies in your state.',
    description:
      'Both owner and tenant sign / put thumb impression at the bottom of EACH page of the final printed agreement, plus the signature block on the last page. Get the margin signatures done before registration — fixing a missing page signature after the sub-registrar has sealed the document is a tedious re-registration. Two witnesses are generally required for a registered rent agreement; both witnesses must also sign and print their full names and addresses. Witnesses should be present physically at registration, or sign the same copy ahead of time.',
    proTips: [
      'Use blue pen for signatures — most registrars prefer blue over black so photocopy detection is obvious.',
      'On the last page, write "Read and understood" above each party\'s signature line, then sign — it avoids future "I did not read it" claims.',
    ],
    completed: false,
  },

  // Phase 4 — Register & Verify ---------------------------------------------
  {
    id: 'reg_notarise_or_register',
    phaseId: 'phase_authority',
    title: 'Notary attestation (if under 12 months, optional)',
    quickSummary:
      'For short agreements, a notary provides a cheap, same-day alternative to full registration — but it is weaker evidence in court.',
    description:
      'If your agreement is under 12 months and you have decided (informed) that registration is not legally required in your jurisdiction, notary attestation is the lightweight alternative. Visit any local notary public with the signed agreement packet and 2 government IDs. Fee is usually ₹200–₹800 including the notarial stamp. The notary will: verify your identity with Aadhaar/PAN, check that both parties signed voluntarily, apply a notarial seal with a registration number, and enter the transaction in their register. You leave the same day with an attested copy.',
    proTips: [
      'Keep a soft copy of the notary\'s seal / registration number so you can confirm authenticity later if needed.',
      'Note that notarisation does NOT replace formal registration for agreements 12+ months — it is not valid for address-proof applications at banks or passport offices.',
    ],
    completed: false,
  },
  {
    id: 'reg_sub_registrar',
    phaseId: 'phase_authority',
    title: 'Register at the Sub-Registrar of Assurances',
    quickSummary:
      'This is the gold standard. A registered agreement is the strongest legal evidence in any rent dispute.',
    description:
      'If the agreement duration is 12 months or longer (or if your state mandates registration for all L&L agreements — e.g. Maharashtra, Karnataka), register it at the local Sub-Registrar of Assurances office under whose jurisdiction the property falls. Both parties attend in person, with 2 witnesses. Bring: agreement on e-stamp paper, all ID/address proofs (original + 1 copy set), 2–3 passport photos each, the scheduled registration fee (usually paid online in advance via the state IGR portal). The registrar checks identities, reads the schedule, witnesses, collects fingerprints in the biometric register, seals both copies, and returns one copy each to landlord and tenant.',
    proTips: [
      'Book a time-slot online via the state IGR portal if available — walk-in queues at sub-registrar offices are routinely 3+ hours long.',
      'You are legally entitled to walk out with a registered copy the same day; do not let touts tell you otherwise for an extra fee.',
    ],
    completed: false,
  },
  {
    id: 'reg_police_verification',
    phaseId: 'phase_authority',
    title: 'Police tenant / landlord verification',
    quickSummary:
      'Failing this gets both sides fined — up to ₹50,000 in cities like Delhi. Do it online.',
    description:
      'Submit a tenant verification form at your local police station or, more commonly, through the state police / citizen services online portal. Required documents (scanned copies work for most portals): rental agreement, Aadhaar & PAN of both parties, passport photos, and the previous address proof of the tenant (rent receipt from the last landlord, or a letter from the hostel/college/PG). The police may or may not schedule a physical visit. Within 2–10 working days you receive an acknowledgement slip, which is what matters legally. Landlords: keep the acknowledgement slip on file for as long as the tenancy lasts — you need it for society gate-passes and address-proof requests.',
    proTips: [
      'If the online portal shows "Verification Pending" for more than 14 days, visit the local Thana physically with your application number.',
      'Some landlords insist on this BEFORE allowing move-in — it is a reasonable request, do not push back.',
    ],
    completed: false,
  },
  {
    id: 'reg_receipt_safe',
    phaseId: 'phase_authority',
    title: 'Store all receipts digitally AND physically',
    quickSummary:
      'A registered agreement that you lost is legally equivalent to not having registered it.',
    description:
      'Make a high-resolution scan of the final, sealed registered agreement plus: (1) the e-stamp certificate, (2) the sub-registrar receipt, (3) the police verification acknowledgment, (4) any token money / advance rent paid receipts, and (5) the society NOC if applicable. Store originals in a fire-safe / bank locker at your permanent address. Store digital copies in TWO separate locations: a password-protected PDF on Google Drive / OneDrive, and an offline encrypted copy on a USB drive or family member\'s phone. Share the digital link with one trusted family member in case you lose access.',
    proTips: [
      'Name the files consistently: "2026-03_Rental_[FlatAddress]_Registered.pdf" so you can find them in 5 seconds during a dispute.',
      'If you are asked for the agreement for a passport application or bank account, submit a certified COPY, never the original.',
    ],
    completed: false,
  },

  // Phase 5 — Utilities & Move-In -------------------------------------------
  {
    id: 'utils_name_change',
    phaseId: 'phase_movein',
    title: 'Transfer electricity & gas into your name',
    quickSummary:
      'Outstanding electricity dues from the previous tenant are legally recoverable from the connection holder — do not inherit them.',
    description:
      'Before moving in, apply for a name-change / meter-shift with the local DISCOM (electricity distribution company) and PNG/city-gas provider. In most cities this can be done online via the DISCOM customer portal. You need: the registered agreement, ID proof, the latest meter reading (document it with a photo + timestamp), and a NOC letter from the owner. Pay any outstanding arrears shown on the account BEFORE the transfer — then get a written undertaking from the owner that anything before your move-in date is their liability. For water/sewerage and property tax, apply the same principle with the municipal body or society office.',
    proTips: [
      'Photograph every utility meter on move-in day, including the serial number visible. Email them to yourself and the landlord so there is a dated record.',
      'Do not rely on a verbal "the society bills it all" — confirm whether the meter is sub-metered inside the flat or society-metered.',
    ],
    completed: false,
  },
  {
    id: 'utils_internet',
    phaseId: 'phase_movein',
    title: 'Apply for broadband 3–5 days before move-in',
    quickSummary:
      'New connection activations reliably run 48–96 hours. Plan around it.',
    description:
      'Internet is a last-mile utility that is almost always a separate process from the owner / society. Call 2–3 local ISPs and compare the on-ground offerings for the exact building (society / apartment blocks often have exclusive wiring agreements that the owner is unaware of). Share a soft copy of the registered agreement as address proof at activation. Keep a copy of the installation receipt, the router serial number, and your customer ID — you will need all three when you call support at 11 pm on a Sunday.',
    proTips: [
      'If you work from home, buy a low-cost 4G/5G hotspot as backup for the first month while the fibre line stabilises.',
      'Ask the previous tenant what ISP they used and if the wiring in the flat is intact — it may save you the "drilling holes in the wall" conversation with the owner.',
    ],
    completed: false,
  },
  {
    id: 'utils_society_noc',
    phaseId: 'phase_movein',
    title: 'Society NOC, gate-pass, and joint walk-through',
    quickSummary:
      'The walk-through is when you document pre-existing damage. Do it before you move a single box in.',
    description:
      'Visit the society office (if applicable) to: (a) submit a copy of the registered agreement, (b) collect the society NOC where bye-laws require it, (c) obtain gate access passes, (d) confirm monthly maintenance, sinking fund, and parking charge contributions, and crucially (e) schedule a joint walk-through with the owner or society secretary. During the walk-through, document every pre-existing chip, scratch, stain, missing tile, cracked tap, broken cupboard handle, and appliance condition. Take dated photos AND make a written list. Both parties sign it at the bottom. This document is what you will rely on at vacating-time to get your full deposit back.',
    proTips: [
      'Record a 2–3 minute silent video of every room as well. Courts accept video as evidence of condition.',
      'For white goods / ACs / geysers, run them for 5 minutes during the walk-through to confirm they work.',
    ],
    completed: false,
  },
  {
    id: 'utils_first_month',
    phaseId: 'phase_movein',
    title: 'Pay first month by traceable method & get receipt',
    quickSummary:
      'Cash payments without a stamped receipt are the single most common source of "they never paid" disputes.',
    description:
      'Pay first month rent, security deposit, and any advance / token amounts via bank UPI, NEFT, RTGS, or an account payee cheque — never by un-receipted cash. If you must pay cash for a legitimate reason, insist on a printed rent receipt on 1-rupee revenue stamp, signed by the owner, listing exactly what the payment covers and the date. Store every rent receipt in the same digital folder as your registered agreement. Under Section 106 of the Transfer of Property Act, a notice is not valid unless there is proof of payment — receipts matter.',
    proTips: [
      'Set up a monthly calendar reminder 3 days before rent due date. Late payment penalties add up faster than you think.',
      'If paying via UPI, add the remark "Rent for [Month] [Year] — [Flat address]" so the payment itself is a clear record.',
    ],
    completed: false,
  },

  // Phase 6 — Professional Help (Optional) ----------------------------------
  {
    id: 'pro_notary',
    phaseId: 'phase_pro',
    title: 'Find a nearby notary public (for attestation, affidavits)',
    quickSummary:
      'Use a registered notary. Anyone with a rubber stamp is not automatically a notary — check their bar council registration.',
    description:
      'If you need a notary for document attestation, oath affidavits, POA witnessing, or statutory declarations, find one that is: (a) registered with the local Bar Council / District Court, (b) physically located within 2–5 km of your residence (most notaries charge a small travel fee if they come to you), and (c) able to produce their registration certificate on request. Typical fees for standard notarial acts: ₹200–₹500 for affidavit + stamp, ₹300–₹1,000 for agreement attestation depending on complexity. If you are using the R11 Notary Finder map, verify the location is open before visiting — many notaries list chambers they share only on specific days.',
    proTips: [
      'Always carry original Aadhaar + one secondary ID. Notaries have a legal duty to verify identity and can refuse if you do not.',
      'For agreement attestation both parties must sign IN FRONT OF the notary — pre-signed documents are often rejected.',
    ],
    completed: false,
  },
  {
    id: 'pro_registrar_map',
    phaseId: 'phase_pro',
    title: 'Locate the correct Sub-Registrar office for the property',
    quickSummary:
      'Jurisdiction is strictly by property location (not where you live). Visiting the wrong SRO wastes a full day.',
    description:
      'On the State IGR portal, look up the Sub-Registrar of Assurances (SRO) whose jurisdiction covers the EXACT locality of the rental property — not the tenant\'s current residence, not the owner\'s hometown. Carry or save the SRO name, address, working hours (usually 10 am – 5:30 pm, closed Sundays & 2nd/4th Saturdays), and booking portal link. Slot bookings are mandatory in MH, KA, DL, TN, TS and most urban SROs. If using R11 Place Finder, search the exact SRO name rather than a generic "sub registrar" keyword — the map API will otherwise return the nearest office to you geographically, which may be the wrong one for this property.',
    proTips: [
      'Confirm payment methods. Many SROs now only accept online payments via the state treasury portal, not cash at the counter.',
      'Arrive 20 minutes before your slot. Biometric queues inside the SRO often run 20–30 minutes behind even with a booking.',
    ],
    completed: false,
  },
  {
    id: 'pro_police_station',
    phaseId: 'phase_pro',
    title: 'Find the local Police Station for tenant verification',
    quickSummary:
      'The jurisdiction Thana is the one for the rented property, not the tenant\'s home district.',
    description:
      'Locate the police station whose beat covers the exact address of the rented flat. You can confirm jurisdiction on the state police website by entering the pin code and colony name. When visiting, carry: the registered / notarised agreement, Aadhaar of both parties, PAN of both parties, and photos. In cities with online verification (Delhi Police Tenant Verification Portal, MahaSevaSindhu, Seva Sindhu Karnataka) the physical visit may not be required, but a visit is often the fastest way to resolve a "pending" application. Note: for later tenancy disputes (e.g. non-refund of deposit), the same jurisdictional Thana is where you will file a Non-Cognizable Report (NCR) before approaching the Rent Control Court.',
    proTips: [
      'Save the SHO / Beat Officer contact number in your phone. Police are genuinely helpful for routine tenant queries if you have paperwork.',
      'Do not confuse a help-desk "Naka point" with the full jurisdictional police station — those desks cannot issue tenant verification acknowledgements.',
    ],
    completed: false,
  },
  {
    id: 'pro_advocate',
    phaseId: 'phase_pro',
    title: 'Know when to call a registered advocate',
    quickSummary:
      'For a standard 11-month agreement you probably do not need one. Call one only for the 4 situations below.',
    description:
      'You should strongly consider consulting a registered advocate (bar council enrolment number is verifiable) if any of the following apply to your situation: (1) the landlord refuses to change ≥ 2 Risky clauses and you still want the flat; (2) the deposit is 6 months or more, or the rent is above ₹50,000/month; (3) the property title is unclear (POA chain, inherited property with multiple legal heirs, partition pending); or (4) you need a formal legal notice drafted for deposit recovery, wrongful eviction, or a breach of agreement by the owner. Consumer / Rent Control forums are cheap to file in, but a correctly-drafted notice from an advocate is usually sufficient to recover money without a court case.',
    proTips: [
      'First consultation fees range ₹500–₹3,000 depending on city and seniority. Confirm the fee on the phone before visiting.',
      'The District Court complex always has a list of authorised advocates with separate panels for Rent Act matters — that is a cheaper and more specialised starting place than a random Google listing.',
    ],
    completed: false,
  },
];

/** Group steps by Phase, preserving the order in STEPS. */
export interface PhaseGroup {
  phase: Phase;
  steps: ProcessStep[];
}

export function generateProcessChecklist(): ProcessStep[] {
  // Deep clone so the UI can toggle `completed` without mutating the source.
  return STEPS.map((s) => ({ ...s }));
}

export function groupByPhase(steps: ProcessStep[]): PhaseGroup[] {
  return PHASES.map((phase) => ({
    phase,
    steps: steps.filter((s) => s.phaseId === phase.id),
  })).filter((g) => g.steps.length > 0);
}
