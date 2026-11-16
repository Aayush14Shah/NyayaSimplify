// ---------------------------------------------------------------------------
// Stamp-duty rules — GUJARAT (single state, per user request).
//
// WHY A LOCAL TABLE AND NOT AN API:
//   India has no public/official stamp-duty API. Duty is a state subject, set
//   by each state's Stamp Act. So the honest approach is: encode the statutory
//   rule here, cite the source for every figure, and deep-link the user to the
//   official state portal to actually pay. Nothing below is invented.
//
// OFFICIAL SOURCES:
//   • NeSL circular NeSL/DDE/2025/0195 (13 Jun 2025). NeSL is the government-
//     authorised Central Record Keeping Agency for digital e-stamping; its
//     Gujarat schedule gives:
//       Art. 30(a)(i) — Lease < 1 yr, Residential = Rs.500 + 40% -> min Rs.700
//       Art. 30(a)(i) — Lease < 1 yr, Commercial  = Rs.1,000 + 40% -> min Rs.1,400
//   • Gujarat Stamp (Amendment) Act, 2025 (Gujarat Act No. 8 of 2025), assented
//     1 Apr 2025 — Revenue Department, Government of Gujarat.
//   • Section 3A, Gujarat Stamp Act, 1958 — the 40% additional stamp duty.
//   • Pay / verify: GARVI — https://garvi.gujarat.gov.in
//
// CONFIDENCE: only the "< 1 year" row is confirmed by the official e-stamp
// schedule above. The longer-term slabs are compiled from secondary sources, so
// they are tagged `indicative` and the UI tells the user to confirm on GARVI.
// ---------------------------------------------------------------------------

export type PropertyKind = 'residential' | 'commercial';
export type DutyConfidence = 'verified' | 'indicative';

/** One value per property kind — keeps the table explicit, no magic indices. */
export interface PerKind {
  residential: number;
  commercial: number;
}

export interface DutySlab {
  /** Applies when the term (in months) is below this; null = no upper bound. */
  upToMonthsExclusive: number | null;
  /** Short label shown in the estimator. */
  label: string;
  /** Flat basic duty (Rs.) — set for fixed-fee slabs. */
  flat?: PerKind;
  /** Rate applied to the average annual rent — set for rate slabs. */
  rate?: PerKind;
  /** Floor on the basic duty (Rs.) — applies to rate slabs. */
  min?: PerKind;
  confidence: DutyConfidence;
  /** The statutory basis, shown verbatim in the UI. */
  basis: string;
}

/** 40% additional stamp duty — s.3A, Gujarat Stamp Act, 1958. */
export const GUJARAT_ADDITIONAL_DUTY_RATE = 0.4;

export const GUJARAT_DUTY_SLABS: DutySlab[] = [
  {
    upToMonthsExclusive: 12,
    label: 'Under 12 months',
    flat: { residential: 500, commercial: 1000 },
    confidence: 'verified',
    basis: 'Art. 30(a)(i) — flat duty (Government e-stamp schedule)',
  },
  {
    upToMonthsExclusive: 60,
    label: '1 to 5 years',
    rate: { residential: 0.01, commercial: 0.01 },
    min: { residential: 1000, commercial: 5000 },
    confidence: 'indicative',
    basis: 'Art. 30 — 1% of average annual rent',
  },
  {
    upToMonthsExclusive: null,
    label: 'Over 5 years',
    rate: { residential: 0.02, commercial: 0.02 },
    min: { residential: 10000, commercial: 10000 },
    confidence: 'indicative',
    basis: 'Art. 30 — 2% of average annual rent',
  },
];

/** The official place to pay the duty and buy the e-stamp. */
export const GUJARAT_ESTAMP_PORTAL = {
  label: 'GARVI',
  url: 'https://garvi.gujarat.gov.in',
};

export const GUJARAT_LAW_SOURCE = {
  label: 'Gujarat Stamp Act, 1958 (amended 2025) · s.3A',
  url: 'https://revenuedepartment.gujarat.gov.in/',
};

// ---------------------------------------------------------------------------
// Phase 3 — "Prepare Documents" tracker items.
// Each item rolls up into one of the four Phase-3 checklist steps; when every
// (non-optional) item of a step is ticked, that step auto-completes in the
// journey checklist — the same honest pattern used for clause coverage.
// ---------------------------------------------------------------------------
export interface DocItem {
  id: string;
  /** The Phase-3 checklist step this item rolls up into. */
  stepId: string;
  label: string;
  hint: string;
  /** Optional items are shown but never block step completion. */
  optional?: boolean;
}

export const DOCUMENT_ITEMS: DocItem[] = [
  // docs_stamp_paper
  {
    id: 'stamp_bought',
    stepId: 'docs_stamp_paper',
    label: 'Bought an e-stamp for the correct amount',
    hint: 'Work out the duty with the estimator above, then pay on GARVI.',
  },
  {
    id: 'stamp_certificate',
    stepId: 'docs_stamp_paper',
    label: 'E-stamp certificate downloaded and stored',
    hint: 'A payment receipt alone is not accepted — you need the certificate.',
  },
  // docs_id_copies
  {
    id: 'id_tenant',
    stepId: 'docs_id_copies',
    label: "Tenant's Aadhaar, PAN and photo",
    hint: 'Self-attest each copy; cross the stamp on the photos.',
  },
  {
    id: 'id_owner',
    stepId: 'docs_id_copies',
    label: "Owner's Aadhaar, PAN and photo",
    hint: 'The name must match the title document exactly.',
  },
  {
    id: 'id_second_set',
    stepId: 'docs_id_copies',
    label: 'A second set for the police station',
    hint: 'One set for the agreement, one for police verification.',
  },
  // docs_owner_documents
  {
    id: 'own_proof',
    stepId: 'docs_owner_documents',
    label: 'Seen one ownership proof',
    hint: 'Sale deed, latest property tax receipt, or builder allotment letter.',
  },
  {
    id: 'own_poa',
    stepId: 'docs_owner_documents',
    label: 'POA (if a non-owner is signing) covers renting',
    hint: 'Skip if the owner signs in person.',
    optional: true,
  },
  // docs_signatures
  {
    id: 'sig_every_page',
    stepId: 'docs_signatures',
    label: 'Both parties signed every page',
    hint: 'Every page, not just the last one.',
  },
  {
    id: 'sig_witnesses',
    stepId: 'docs_signatures',
    label: 'Two witnesses signed with name and address',
    hint: 'Witnesses are normally required for a registered agreement.',
  },
  {
    id: 'sig_read_understood',
    stepId: 'docs_signatures',
    label: 'Wrote "Read and understood" above each signature',
    hint: 'Use blue pen — it defeats future "I did not read it" claims.',
  },
];

/** Phase-3 step ids the tracker rolls up into, in display order. */
export const DOCUMENT_STEP_IDS: string[] = [
  'docs_stamp_paper',
  'docs_id_copies',
  'docs_owner_documents',
  'docs_signatures',
];
