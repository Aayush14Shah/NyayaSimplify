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
//
// The user-facing strings (phase / step titles, summaries, descriptions, and
// pro-tips) no longer live here — they are i18n keys authored once in the `en`
// table of i18n/translations.ts and resolved with t() at render time.
// ---------------------------------------------------------------------------
import type { ChecklistItem } from '@/types';
import type { TranslationKey } from '@/i18n/translations';

export interface ProcessStep
  extends Omit<ChecklistItem, 'title' | 'description'> {
  /** i18n key, resolved with t() at render time */
  title: TranslationKey;
  /** i18n key, resolved with t() at render time */
  description: TranslationKey;
  phaseId: PhaseId;
  /** i18n key for the short bold sub-heading */
  quickSummary?: TranslationKey;
  /** i18n keys for the pro-tip bullets */
  proTips?: TranslationKey[];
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
  /** Emoji-free short title (i18n key). Icons come from Ionicons in the UI layer. */
  title: TranslationKey;
  subtitle: TranslationKey;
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
    title: 'phase.phase_scan.title',
    subtitle: 'phase.phase_scan.subtitle',
    icon: 'scan-outline',
  },
  {
    id: 'phase_review',
    title: 'phase.phase_review.title',
    subtitle: 'phase.phase_review.subtitle',
    icon: 'shield-checkmark-outline',
  },
  {
    id: 'phase_docs',
    title: 'phase.phase_docs.title',
    subtitle: 'phase.phase_docs.subtitle',
    icon: 'document-text-outline',
  },
  {
    id: 'phase_authority',
    title: 'phase.phase_authority.title',
    subtitle: 'phase.phase_authority.subtitle',
    icon: 'business-outline',
  },
  {
    id: 'phase_movein',
    title: 'phase.phase_movein.title',
    subtitle: 'phase.phase_movein.subtitle',
    icon: 'home-outline',
  },
  {
    id: 'phase_pro',
    title: 'phase.phase_pro.title',
    subtitle: 'phase.phase_pro.subtitle',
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
    title: 'checklist.scan_clear_pages.title',
    quickSummary: 'checklist.scan_clear_pages.summary',
    description: 'checklist.scan_clear_pages.description',
    proTips: [
      'checklist.scan_clear_pages.tip.0',
      'checklist.scan_clear_pages.tip.1',
    ],
    completed: false,
  },
  {
    id: 'scan_review_pictures',
    phaseId: 'phase_scan',
    title: 'checklist.scan_review_pictures.title',
    quickSummary: 'checklist.scan_review_pictures.summary',
    description: 'checklist.scan_review_pictures.description',
    proTips: [
      'checklist.scan_review_pictures.tip.0',
      'checklist.scan_review_pictures.tip.1',
    ],
    completed: false,
  },
  {
    id: 'scan_upload_process',
    phaseId: 'phase_scan',
    title: 'checklist.scan_upload_process.title',
    quickSummary: 'checklist.scan_upload_process.summary',
    description: 'checklist.scan_upload_process.description',
    proTips: [
      'checklist.scan_upload_process.tip.0',
      'checklist.scan_upload_process.tip.1',
    ],
    completed: false,
  },

  // Phase 2 — Review & Understand -------------------------------------------
  {
    id: 'review_summary',
    phaseId: 'phase_review',
    title: 'checklist.review_summary.title',
    quickSummary: 'checklist.review_summary.summary',
    description: 'checklist.review_summary.description',
    proTips: [
      'checklist.review_summary.tip.0',
      'checklist.review_summary.tip.1',
    ],
    completed: false,
  },
  {
    id: 'review_all_risky',
    phaseId: 'phase_review',
    title: 'checklist.review_all_risky.title',
    quickSummary: 'checklist.review_all_risky.summary',
    description: 'checklist.review_all_risky.description',
    proTips: [
      'checklist.review_all_risky.tip.0',
      'checklist.review_all_risky.tip.1',
    ],
    completed: false,
  },
  {
    id: 'review_caution',
    phaseId: 'phase_review',
    title: 'checklist.review_caution.title',
    quickSummary: 'checklist.review_caution.summary',
    description: 'checklist.review_caution.description',
    proTips: [
      'checklist.review_caution.tip.0',
      'checklist.review_caution.tip.1',
    ],
    completed: false,
  },
  {
    id: 'review_ask_questions',
    phaseId: 'phase_review',
    title: 'checklist.review_ask_questions.title',
    quickSummary: 'checklist.review_ask_questions.summary',
    description: 'checklist.review_ask_questions.description',
    proTips: [
      'checklist.review_ask_questions.tip.0',
      'checklist.review_ask_questions.tip.1',
    ],
    completed: false,
  },
  {
    id: 'review_negotiate',
    phaseId: 'phase_review',
    title: 'checklist.review_negotiate.title',
    quickSummary: 'checklist.review_negotiate.summary',
    description: 'checklist.review_negotiate.description',
    proTips: [
      'checklist.review_negotiate.tip.0',
      'checklist.review_negotiate.tip.1',
    ],
    completed: false,
  },

  // Phase 3 — Prepare Documents ---------------------------------------------
  {
    id: 'docs_stamp_paper',
    phaseId: 'phase_docs',
    title: 'checklist.docs_stamp_paper.title',
    quickSummary: 'checklist.docs_stamp_paper.summary',
    description: 'checklist.docs_stamp_paper.description',
    proTips: [
      'checklist.docs_stamp_paper.tip.0',
      'checklist.docs_stamp_paper.tip.1',
    ],
    completed: false,
  },
  {
    id: 'docs_id_copies',
    phaseId: 'phase_docs',
    title: 'checklist.docs_id_copies.title',
    quickSummary: 'checklist.docs_id_copies.summary',
    description: 'checklist.docs_id_copies.description',
    proTips: [
      'checklist.docs_id_copies.tip.0',
      'checklist.docs_id_copies.tip.1',
    ],
    completed: false,
  },
  {
    id: 'docs_owner_documents',
    phaseId: 'phase_docs',
    title: 'checklist.docs_owner_documents.title',
    quickSummary: 'checklist.docs_owner_documents.summary',
    description: 'checklist.docs_owner_documents.description',
    proTips: [
      'checklist.docs_owner_documents.tip.0',
      'checklist.docs_owner_documents.tip.1',
    ],
    completed: false,
  },
  {
    id: 'docs_signatures',
    phaseId: 'phase_docs',
    title: 'checklist.docs_signatures.title',
    quickSummary: 'checklist.docs_signatures.summary',
    description: 'checklist.docs_signatures.description',
    proTips: [
      'checklist.docs_signatures.tip.0',
      'checklist.docs_signatures.tip.1',
    ],
    completed: false,
  },

  // Phase 4 — Register & Verify ---------------------------------------------
  {
    id: 'reg_notarise_or_register',
    phaseId: 'phase_authority',
    title: 'checklist.reg_notarise_or_register.title',
    quickSummary: 'checklist.reg_notarise_or_register.summary',
    description: 'checklist.reg_notarise_or_register.description',
    proTips: [
      'checklist.reg_notarise_or_register.tip.0',
      'checklist.reg_notarise_or_register.tip.1',
    ],
    completed: false,
  },
  {
    id: 'reg_sub_registrar',
    phaseId: 'phase_authority',
    title: 'checklist.reg_sub_registrar.title',
    quickSummary: 'checklist.reg_sub_registrar.summary',
    description: 'checklist.reg_sub_registrar.description',
    proTips: [
      'checklist.reg_sub_registrar.tip.0',
      'checklist.reg_sub_registrar.tip.1',
    ],
    completed: false,
  },
  {
    id: 'reg_police_verification',
    phaseId: 'phase_authority',
    title: 'checklist.reg_police_verification.title',
    quickSummary: 'checklist.reg_police_verification.summary',
    description: 'checklist.reg_police_verification.description',
    proTips: [
      'checklist.reg_police_verification.tip.0',
      'checklist.reg_police_verification.tip.1',
    ],
    completed: false,
  },
  {
    id: 'reg_receipt_safe',
    phaseId: 'phase_authority',
    title: 'checklist.reg_receipt_safe.title',
    quickSummary: 'checklist.reg_receipt_safe.summary',
    description: 'checklist.reg_receipt_safe.description',
    proTips: [
      'checklist.reg_receipt_safe.tip.0',
      'checklist.reg_receipt_safe.tip.1',
    ],
    completed: false,
  },

  // Phase 5 — Utilities & Move-In -------------------------------------------
  {
    id: 'utils_name_change',
    phaseId: 'phase_movein',
    title: 'checklist.utils_name_change.title',
    quickSummary: 'checklist.utils_name_change.summary',
    description: 'checklist.utils_name_change.description',
    proTips: [
      'checklist.utils_name_change.tip.0',
      'checklist.utils_name_change.tip.1',
    ],
    completed: false,
  },
  {
    id: 'utils_internet',
    phaseId: 'phase_movein',
    title: 'checklist.utils_internet.title',
    quickSummary: 'checklist.utils_internet.summary',
    description: 'checklist.utils_internet.description',
    proTips: [
      'checklist.utils_internet.tip.0',
      'checklist.utils_internet.tip.1',
    ],
    completed: false,
  },
  {
    id: 'utils_society_noc',
    phaseId: 'phase_movein',
    title: 'checklist.utils_society_noc.title',
    quickSummary: 'checklist.utils_society_noc.summary',
    description: 'checklist.utils_society_noc.description',
    proTips: [
      'checklist.utils_society_noc.tip.0',
      'checklist.utils_society_noc.tip.1',
    ],
    completed: false,
  },
  {
    id: 'utils_first_month',
    phaseId: 'phase_movein',
    title: 'checklist.utils_first_month.title',
    quickSummary: 'checklist.utils_first_month.summary',
    description: 'checklist.utils_first_month.description',
    proTips: [
      'checklist.utils_first_month.tip.0',
      'checklist.utils_first_month.tip.1',
    ],
    completed: false,
  },

  // Phase 6 — Professional Help (Optional) ----------------------------------
  {
    id: 'pro_notary',
    phaseId: 'phase_pro',
    title: 'checklist.pro_notary.title',
    quickSummary: 'checklist.pro_notary.summary',
    description: 'checklist.pro_notary.description',
    proTips: [
      'checklist.pro_notary.tip.0',
      'checklist.pro_notary.tip.1',
    ],
    completed: false,
  },
  {
    id: 'pro_registrar_map',
    phaseId: 'phase_pro',
    title: 'checklist.pro_registrar_map.title',
    quickSummary: 'checklist.pro_registrar_map.summary',
    description: 'checklist.pro_registrar_map.description',
    proTips: [
      'checklist.pro_registrar_map.tip.0',
      'checklist.pro_registrar_map.tip.1',
    ],
    completed: false,
  },
  {
    id: 'pro_police_station',
    phaseId: 'phase_pro',
    title: 'checklist.pro_police_station.title',
    quickSummary: 'checklist.pro_police_station.summary',
    description: 'checklist.pro_police_station.description',
    proTips: [
      'checklist.pro_police_station.tip.0',
      'checklist.pro_police_station.tip.1',
    ],
    completed: false,
  },
  {
    id: 'pro_advocate',
    phaseId: 'phase_pro',
    title: 'checklist.pro_advocate.title',
    quickSummary: 'checklist.pro_advocate.summary',
    description: 'checklist.pro_advocate.description',
    proTips: [
      'checklist.pro_advocate.tip.0',
      'checklist.pro_advocate.tip.1',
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
