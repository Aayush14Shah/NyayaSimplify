// ---------------------------------------------------------------------------
// Phase 4 — Register & Verify: rule data.
//
// The four Phase-4 checklist steps are real-world, offline acts. The app cannot
// perform any of them; it can only (a) tell the user honestly whether
// registration is even required for their term, and (b) track the paperwork
// they actually complete. Every rule below is cited.
//
// Sources:
//   • Registration Act, 1908 — s.17: a lease of immovable property for a term
//     of 12 months or more is compulsorily registrable. Below 12 months it is
//     optional, which is why the "11-month agreement" convention exists.
//   • Gujarat Stamp Act, 1958 (amended 2025) — stamp duty is separate from the
//     registration fee charged at the Sub-Registrar's office.
//   • There is NO public API for registration fees, SRO addresses or notary
//     directories. We therefore link out to the official portals rather than
//     inventing numbers or addresses. See constants/officeDirectory.ts.
// ---------------------------------------------------------------------------

/** Registration Act, 1908 s.17 — leases at or above this term must be registered. */
export const MANDATORY_REGISTRATION_MONTHS = 12;

export type RegistrationNeed = 'mandatory' | 'optional';

export interface RegistrationVerdict {
  need: RegistrationNeed;
  headline: string;
  detail: string;
  /** What the alternative (notarisation) costs the user in legal strength. */
  tradeoff: string;
}

export function registrationVerdict(termMonths: number): RegistrationVerdict {
  if (termMonths >= MANDATORY_REGISTRATION_MONTHS) {
    return {
      need: 'mandatory',
      headline: 'Registration is required',
      detail: `Your term is ${termMonths} months. Under s.17 of the Registration Act, 1908, a lease of 12 months or more must be registered at the Sub-Registrar's office. A notary stamp will not substitute for it.`,
      tradeoff:
        'Budget for the registration fee on top of the stamp duty you already paid. The exact fee is set by the state and collected at the Sub-Registrar’s office.',
    };
  }
  return {
    need: 'optional',
    headline: 'Registration is optional',
    detail: `Your term is ${termMonths} month${
      termMonths === 1 ? '' : 's'
    } — under 12 months, so registration is not legally compulsory. This is exactly why the "11-month agreement" is so common.`,
    tradeoff:
      'Notarisation is cheaper and same-day, but it is weaker evidence if the agreement is ever challenged. Registering anyway is allowed and gives you the strongest proof.',
  };
}

// ---------------------------------------------------------------------------
// The tracker items. `stepId` maps each item onto one of the four Phase-4
// checklist steps so ticking them rolls up into the global journey.
// ---------------------------------------------------------------------------

export interface RegItem {
  id: string;
  stepId: string;
  label: string;
  hint: string;
  optional?: boolean;
  /** Only surfaced / required when the term needs registration. */
  onlyIfMandatory?: boolean;
}

export const REGISTER_ITEMS: RegItem[] = [
  // --- reg_notarise_or_register -------------------------------------------
  {
    id: 'dec_choice',
    stepId: 'reg_notarise_or_register',
    label: 'Decided between notarisation and registration',
    hint: 'Notarisation is cheaper and faster; registration is stronger proof. Your term decides whether you even have the choice.',
  },
  {
    id: 'dec_notary_done',
    stepId: 'reg_notarise_or_register',
    label: 'Notary attested the agreement (if you chose that route)',
    hint: 'Both parties sign in front of the notary; the notary keeps a register entry with a serial number.',
    optional: true,
  },

  // --- reg_sub_registrar --------------------------------------------------
  {
    id: 'sro_slot',
    stepId: 'reg_sub_registrar',
    label: 'Time-slot booked at the Sub-Registrar office',
    hint: 'Walk-in queues routinely run 3+ hours. Book online where the portal allows it.',
    onlyIfMandatory: true,
  },
  {
    id: 'sro_originals',
    stepId: 'reg_sub_registrar',
    label: 'Originals + both parties’ ID carried to the office',
    hint: 'The e-stamp certificate, the signed agreement, and photo ID for both sides.',
    onlyIfMandatory: true,
  },
  {
    id: 'sro_fee_paid',
    stepId: 'reg_sub_registrar',
    label: 'Registration fee paid and receipt collected',
    hint: 'This is separate from e-stamp duty. Never leave without the receipt.',
    onlyIfMandatory: true,
  },
  {
    id: 'sro_copy_out',
    stepId: 'reg_sub_registrar',
    label: 'Registered copy in hand before leaving the office',
    hint: 'You are entitled to a registered copy the same day — touts often claim otherwise for a fee.',
    onlyIfMandatory: true,
  },

  // --- reg_police_verification -------------------------------------------
  {
    id: 'pol_form',
    stepId: 'reg_police_verification',
    label: 'Tenant / landlord verification form filled',
    hint: 'Available at the local police station; some cities accept it through an online tenant-verification portal.',
  },
  {
    id: 'pol_docs',
    stepId: 'reg_police_verification',
    label: 'ID copy + passport photos attached',
    hint: 'Keep a spare set — the station usually keeps one and stamps the other.',
  },
  {
    id: 'pol_submitted',
    stepId: 'reg_police_verification',
    label: 'Submitted and acknowledgement obtained',
    hint: 'File is usually submitted by the tenant; some stations require the owner. Confirm who signs what at your station.',
  },

  // --- reg_receipt_safe ---------------------------------------------------
  {
    id: 'rec_physical',
    stepId: 'reg_receipt_safe',
    label: 'Physical originals stored in a safe place',
    hint: 'A registered agreement you lost is legally the same as never registering it.',
  },
  {
    id: 'rec_digital',
    stepId: 'reg_receipt_safe',
    label: 'Digital scans backed up off-device',
    hint: 'Cloud drive or emailed to yourself. Rename them so you can find them in seconds during a dispute.',
  },
];

export const REGISTER_STEP_IDS: string[] = [
  'reg_notarise_or_register',
  'reg_sub_registrar',
  'reg_police_verification',
  'reg_receipt_safe',
];
