// ---------------------------------------------------------------------------
// NyayaSimplify — API Service Layer
// "A single typed service module wrapping every backend endpoint"
// — Module Priority Guide §R2
//
// USE_MOCKS is read from EXPO_PUBLIC_USE_MOCK in .env (defaults to mocked/true
// if that variable isn't set, so nothing breaks for teammates without a .env yet).
// ---------------------------------------------------------------------------
import type {
  ScanRequest,
  ScanResponse,
  ProcessingResult,
  ChatRequest,
  ChatResponse,
  Clause,
  OcrInfo,
} from '@/types';
import { apiClient, API_BASE_URL } from './apiClient';
import { mockDocuments } from '@/mock/mockData';

export const USE_MOCKS = process.env.EXPO_PUBLIC_USE_MOCK !== 'false';
console.log('[API]', USE_MOCKS ? 'MOCK DATA' : `REAL BACKEND @ ${API_BASE_URL}`);

// Small helper to simulate network delay when using mocks
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ---- shapes returned by the real backend (mirrors backend/app/schemas.py) ----
interface ApiClause {
  clause_id: number;
  kind: 'preamble' | 'clause' | 'closing';
  original_clause: string;
  clause_type: string | null;
  risk_level: string | null;
  risk_reason: string | null;
  consequence: string | null;
  level_teen: string | null;
  level_adult: string | null;
  level_senior: string | null;
}
interface ApiDocumentState {
  document_id: string;
  status: 'queued' | 'processing' | 'done' | 'failed';
  error: string | null;
  result: {
    clauses: ApiClause[];
    key_terms: {
      rent_amount: number | null;
      notice_period_days: number | null;
      duration_months: number | null;
    };
    ocr: {
      method: 'ocr' | 'pdf_text' | 'mixed';
      confidence: number | null;
      lang: string;
      page_count?: number;
    } | null;
  } | null;
}

/** backend (snake_case) -> app's existing ProcessingResult (camelCase). The only
 * place that needs to know the backend's field names. */

/** Strip the [STUB] sentinel the backend returns while A7 (simplifier) is not yet trained.
 *  Returns null so the caller can fall back to the original clause text. */
function stripStub(value: string | null): string | null {
  if (!value) return null;
  if (value.startsWith('[STUB]')) return null;
  return value;
}

function mapResult(state: ApiDocumentState): ProcessingResult {
  const r = state.result!;
  const clauses: Clause[] = r.clauses
    .filter((c) => c.kind === 'clause') // preamble / signature block aren't shown as clauses
    .map((c) => ({
      id: c.clause_id,
      original: c.original_clause,
      simplified: {
        // Fall back to original clause text when A7 hasn't produced real output yet.
        // stripStub turns "[STUB] ..." -> null so the ?? original_clause kicks in.
        teen: stripStub(c.level_teen) ?? c.original_clause,
        adult: stripStub(c.level_adult) ?? c.original_clause,
        senior: stripStub(c.level_senior) ?? c.original_clause,
      },
      clauseType: (c.clause_type ?? 'other') as Clause['clauseType'],
      riskLevel: (c.risk_level ?? 'caution') as Clause['riskLevel'],
      riskReason: stripStub(c.risk_reason) ?? 'Risk assessment is not available yet.',
      consequence: stripStub(c.consequence) ?? '',
    }));

  // Map OCR info from backend (present for image/scan inputs; null for digital PDFs)
  const ocrInfo: OcrInfo | undefined = r.ocr
    ? {
        method: r.ocr.method,
        confidence: r.ocr.confidence,
        lang: r.ocr.lang,
        page_count: r.ocr.page_count,
      }
    : undefined;

  return {
    documentId: state.document_id,
    clauses,
    checklist: [], // R8's static rule table fills this client-side, not from this endpoint
    extractedInfo: {
      rentAmount: r.key_terms.rent_amount ?? undefined,
      duration: r.key_terms.duration_months ?? undefined,
      // backend can't know the Indian state - left undefined; Processing screen
      // already falls back to a plain title when this is missing.
    },
    ocrInfo,
  };
}

export const api = {
  // ---- Document upload / scan ------------------------------------------
  async scanDocument(request: ScanRequest): Promise<ScanResponse> {
    if (USE_MOCKS) {
      await delay(1500);
      return { documentId: mockDocuments[0].id, status: 'processing' };
    }
    const uri = request.image ?? request.fileUri;
    if (!uri) throw new Error('No image or file was provided.');
    const isPdf = !!request.fileUri;
    const name = uri.split('/').pop() || (isPdf ? 'document.pdf' : 'scan.jpg');
    const type = isPdf ? 'application/pdf' : 'image/jpeg';

    const form = new FormData();
    // React Native's FormData file shape - not a real Blob, hence the cast.
    form.append('file', { uri, name, type } as unknown as Blob);

    const { data } = await apiClient.post<{ document_id: string }>('/v1/documents', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60_000, // phone photo uploads over Wi-Fi can be slow
    });
    return { documentId: data.document_id, status: 'processing' };
  },

  // ---- Fetch processing results (polls until the backend is done) ------
  async getResults(documentId: string): Promise<ProcessingResult> {
    if (USE_MOCKS) {
      await delay(1000);
      const doc = mockDocuments.find((d) => d.id === documentId) ?? mockDocuments[0];
      return {
        documentId: doc.id,
        clauses: doc.clauses,
        checklist: doc.checklist ?? [],
        extractedInfo: doc.extractedInfo ?? {},
      };
    }
    const deadline = Date.now() + 5 * 60_000; // Flan-T5 on CPU can be slow - generous timeout
    while (Date.now() < deadline) {
      const { data } = await apiClient.get<ApiDocumentState>(`/v1/documents/${documentId}`);
      if (data.status === 'failed') throw new Error(data.error ?? 'Processing failed.');
      if (data.status === 'done' && data.result) return mapResult(data);
      await delay(1000);
    }
    throw new Error('Processing is taking too long. Please try again.');
  },

  // ---- Chat / Q&A --------------------------------------------------------
  async chat(request: ChatRequest): Promise<ChatResponse> {
    if (USE_MOCKS) {
      await delay(800);
      return {
        answer:
          'Based on your rental agreement, the notice period for termination is 7 days, which is significantly shorter than the standard 30-day norm. This is flagged as risky.',
        sourceClauseIds: [2],
        followUpQuestions: ['Can I negotiate a longer notice period?', 'What happens to my deposit if I leave early?'],
      };
    }
    const { data } = await apiClient.post<{
      answer: string;
      source_clause_ids: number[];
      follow_up_questions?: string[];
    }>(
      `/v1/documents/${request.documentId}/chat`,
      {
        question: request.question,
        language: request.language ?? 'en',
        history: request.history ?? [],
        focus_clause_id: request.focusClauseId ?? null,
        reading_level: request.readingLevel ?? null,
      },
      { timeout: 45_000 }, // backend LLM timeout is 20 s (+1 retry)
    );
    return {
      answer: data.answer,
      sourceClauseIds: data.source_clause_ids,
      followUpQuestions: data.follow_up_questions ?? [],
    };
  },

  // ---- Document history ---------------------------------------------------
  // NOTE: the backend has no list/persistence endpoint yet (A8's store is in-memory
  // and single-document only - see Master Doc's "History" module, not yet built).
  // This stays on mock data regardless of USE_MOCKS until that lands.
  async getDocuments() {
    if (USE_MOCKS) {
      await delay(500);
      return mockDocuments;
    }
    const { data } = await apiClient.get('/documents');
    return data;
  },

  // ---- Delete a document ---------------------------------------------------
  // Same caveat as getDocuments: no backend endpoint yet.
  async deleteDocument(documentId: string): Promise<void> {
    if (USE_MOCKS) {
      await delay(300);
      return;
    }
    await apiClient.delete(`/documents/${documentId}`);
  },
};