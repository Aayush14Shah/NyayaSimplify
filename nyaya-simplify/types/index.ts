// ---------------------------------------------------------------------------
// NyayaSimplify — Shared TypeScript types
// Mirrors the dataset format from the Master Project Document (Section 11)
// ---------------------------------------------------------------------------

/** Comprehension levels the user can toggle between */
export type ComprehensionLevel = 'teen' | 'adult' | 'senior';

/** Risk classification for a clause */
export type RiskLevel = 'safe' | 'caution' | 'risky';

/** Clause categories used by the clause classifier */
export type ClauseType =
  | 'rent_payment'
  | 'security_deposit'
  | 'termination'
  | 'maintenance'
  | 'penalty'
  | 'utilities'
  | 'subletting'
  | 'notice_period'
  | 'inspection'
  | 'alterations'
  | 'taxes'
  | 'dispute_resolution'
  | 'other';

/** A single clause with all model outputs */
export interface Clause {
  id: number;
  original: string;
  simplified: {
    teen: string;
    adult: string;
    senior: string;
  };
  clauseType: ClauseType;
  riskLevel: RiskLevel;
  riskReason: string;
  consequence: string;
}

/** A mandatory onboarding checklist item (Feature 1) */
export interface ChecklistItem {
  id: string;
  title: string;
  description: string;
  completed: boolean;
}

/** A processed document — the main data object in the app */
export interface Document {
  id: string;
  title: string;
  scanDate: string;
  clauses: Clause[];
  checklist?: ChecklistItem[];
  extractedInfo?: {
    rentAmount?: number;
    duration?: number;
    state?: string;
  };
}

// ---------------------------------------------------------------------------
// API request / response shapes
// ---------------------------------------------------------------------------

export interface ScanRequest {
  image?: string;   // base64-encoded image
  fileUri?: string; // local file URI for PDF uploads
}

export interface ScanResponse {
  documentId: string;
  status: 'processing' | 'completed' | 'error';
  message?: string;
}

export interface ProcessingResult {
  documentId: string;
  clauses: Clause[];
  checklist: ChecklistItem[];
  extractedInfo: {
    rentAmount?: number;
    duration?: number;
    state?: string;
  };
}

export interface ChatRequest {
  documentId: string;
  question: string;
}

export interface ChatResponse {
  answer: string;
  sourceClauseIds: number[];
}

/** A single message in the document Q&A chat (R9) */
export type ChatMessageRole = 'user' | 'assistant';

export interface ChatMessage {
  id: string;
  role: ChatMessageRole;
  content: string;
  timestamp: string;
  sourceClauseIds?: number[];
  isLoading?: boolean;
}
