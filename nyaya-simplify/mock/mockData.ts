// ---------------------------------------------------------------------------
// NyayaSimplify — Mock data
// Matches the dataset format in Master Doc §11 / Feature Spec §2
// "Build the React module against a mocked/dummy JSON response first"
// — Module Priority Guide §1
// ---------------------------------------------------------------------------
import type { Document } from '@/types';

/** Sample processed rental agreement — used by screens before the real backend exists */
export const mockDocuments: Document[] = [
  {
    id: 'doc-1',
    title: 'Rental Agreement — 2BHK Apartment',
    scanDate: '2026-08-24',
    extractedInfo: { rentAmount: 15000, duration: 11, state: 'Maharashtra' },
    clauses: [
      {
        id: 1,
        original:
          'The Tenant shall pay a monthly rent of Rs. 15,000/- on or before the 5th of every calendar month.',
        simplified: {
          teen: 'You have to pay Rs. 15,000 every month before the 5th.',
          adult:
            'The tenant must pay Rs. 15,000 in rent on or before the 5th of each month.',
          senior:
            'Your rent is Rs. 15,000 per month. Please pay it by the 5th day of every month.',
        },
        clauseType: 'rent_payment',
        riskLevel: 'safe',
        riskReason:
          'Standard rent payment clause with a clear due date, consistent with typical rental agreements.',
        consequence:
          'Late payment may attract penalties as specified in the penalty clause.',
      },
      {
        id: 2,
        original:
          'The Owner may terminate this agreement at any time by giving the Tenant a notice period of 7 days, without assigning any reason whatsoever.',
        simplified: {
          teen: "The owner can end your rental agreement anytime, just by giving you 7 days' notice — and they don't even have to say why.",
          adult:
            'The owner can terminate the agreement at any time with only 7 days\' notice, without needing to give a reason.',
          senior:
            'The owner can end this agreement whenever they want, giving you just 7 days\' notice, with no reason required.',
        },
        clauseType: 'termination',
        riskLevel: 'risky',
        riskReason:
          '7-day notice is far shorter than the standard 30-day minimum seen in most rental agreements, and gives the owner unrestricted termination rights.',
        consequence:
          'You could be asked to vacate with only 7 days\' warning, leaving very little time to find new housing.',
      },
      {
        id: 3,
        original:
          'The Tenant shall pay a security deposit of Rs. 45,000/- which shall be refunded at the time of vacating the premises, after deducting any dues.',
        simplified: {
          teen: 'You need to pay Rs. 45,000 as a deposit. You\'ll get it back when you move out, minus anything you still owe.',
          adult:
            'A security deposit of Rs. 45,000 is required. It will be returned when you leave, after subtracting any outstanding amounts.',
          senior:
            'You must pay Rs. 45,000 as a deposit. When you move out, this money will be returned to you, minus any unpaid amounts.',
        },
        clauseType: 'security_deposit',
        riskLevel: 'caution',
        riskReason:
          'Deposit amount equals 3 months\' rent, which is above the typical 1-2 months. The phrase "any dues" is vague and could lead to disputes.',
        consequence:
          'You may face difficulty recovering the full deposit if the landlord makes broad claims about outstanding dues.',
      },
      {
        id: 4,
        original:
          'The Tenant shall not sublet, assign, or part with the possession of the premises or any part thereof without the prior written consent of the Owner.',
        simplified: {
          teen: 'You cannot let someone else live here or take over this agreement without the owner\'s written permission.',
          adult:
            'You are not allowed to sublet or hand over the property to anyone else without the owner\'s written approval.',
          senior:
            'You cannot let another person use this property or transfer this agreement to someone else unless the owner agrees in writing.',
        },
        clauseType: 'subletting',
        riskLevel: 'safe',
        riskReason:
          'Standard subletting prohibition clause requiring written consent, consistent with typical rental agreements.',
        consequence:
          'Subletting without permission could lead to immediate termination of the agreement and eviction.',
      },
    ],
    checklist: [
      {
        id: 'stamp',
        title: 'Stamp the Agreement',
        description:
          'Get the agreement printed on stamp paper of appropriate value as per Maharashtra Stamp Act.',
        completed: false,
      },
      {
        id: 'register',
        title: 'Register the Agreement',
        description:
          'Registration is mandatory in Maharashtra for leave & license agreements under Section 55 of the Maharashtra Rent Control Act.',
        completed: false,
      },
      {
        id: 'police',
        title: 'Complete Police Tenant Verification',
        description:
          'Submit tenant verification form at the local police station with ID proof and photos.',
        completed: false,
      },
      {
        id: 'utilities',
        title: 'Transfer / Set Up Utility Bills',
        description:
          'Transfer electricity meter, set up gas connection, and update water bill records in your name.',
        completed: false,
      },
    ],
  },
  {
    id: 'doc-2',
    title: 'Rental Agreement — 1RK Studio',
    scanDate: '2026-08-20',
    extractedInfo: { rentAmount: 8000, duration: 11, state: 'Karnataka' },
    clauses: [
      {
        id: 1,
        original:
          'The monthly rent shall be Rs. 8,000/- payable in advance on or before the 1st of every month.',
        simplified: {
          teen: 'Pay Rs. 8,000 rent before the 1st of each month.',
          adult:
            'The rent is Rs. 8,000 per month, due in advance on the 1st.',
          senior:
            'Your rent is Rs. 8,000. Pay it by the 1st of every month.',
        },
        clauseType: 'rent_payment',
        riskLevel: 'safe',
        riskReason:
          'Standard rent payment clause with clear amount and due date.',
        consequence: 'Late payment may attract a penalty as per the penalty clause.',
      },
    ],
    checklist: [
      {
        id: 'stamp',
        title: 'Stamp the Agreement',
        description: 'Get the agreement on e-stamp paper as per Karnataka Stamp Act.',
        completed: true,
      },
      {
        id: 'police',
        title: 'Complete Police Tenant Verification',
        description: 'Submit verification at the local police station.',
        completed: false,
      },
    ],
  },
];
