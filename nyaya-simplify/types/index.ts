// ---------------------------------------------------------------------------
// NyayaSimplify — Shared TypeScript types
// Mirrors the dataset format from the Master Project Document (Section 11)
// ---------------------------------------------------------------------------

/** Comprehension levels the user can toggle between */
export type ComprehensionLevel = 'teen' | 'adult' | 'senior';

/** Risk classification for a clause */
export type RiskLevel = 'safe' | 'caution' | 'risky';

/** Clause categories used by the clause classifier (must match backend/app/schemas.py ClauseType) */
export type ClauseType =
  | 'rent_payment'
  | 'security_deposit'
  | 'termination'
  | 'maintenance'
  | 'penalty_and_damages'
  | 'utilities'
  | 'subletting_and_assignment'
  | 'notice_period'
  | 'inspection'
  | 'alterations_and_fixtures'
  | 'taxes_and_charges'
  | 'dispute_resolution'
  | 'lease_term'
  | 'permitted_use_and_occupancy'
  | 'renewal_option'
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

/** OCR metadata returned by the backend with every processed document */
export interface OcrInfo {
  /** How text was extracted */
  method: 'ocr' | 'pdf_text' | 'mixed';
  /** Tesseract confidence 0–100; null for digital PDFs (no OCR needed) */
  confidence: number | null;
  /** Tesseract lang string, e.g. "eng" */
  lang: string;
  /** Number of pages processed */
  page_count?: number;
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
  /** OCR quality metadata — present when backend processed the document */
  ocrInfo?: OcrInfo;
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
  /** OCR quality metadata forwarded from the backend response */
  ocrInfo?: OcrInfo;
}

export interface ChatRequest {
  documentId: string;
  question: string;
  /** Language the answer should come back in (the app's current locale). */
  language?: 'en' | 'hi' | 'gu';
  /** Previous turns, oldest first, so follow-up questions have context. */
  history?: { role: ChatMessageRole; content: string }[];
  /** Clause the user opened the chat from (Clause Detail → "Ask about this"). */
  focusClauseId?: number;
  readingLevel?: ComprehensionLevel;
}

export interface ChatResponse {
  answer: string;
  sourceClauseIds: number[];
  followUpQuestions?: string[];
}

/** A single message in the document Q&A chat (R9) */
export type ChatMessageRole = 'user' | 'assistant';

export interface ChatMessage {
  id: string;
  role: ChatMessageRole;
  content: string;
  timestamp: string;
  sourceClauseIds?: number[];
  followUpQuestions?: string[];
  isLoading?: boolean;
}
