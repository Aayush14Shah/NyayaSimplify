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
} from '@/types';
import { apiClient } from './apiClient';
import { mockDocuments } from '@/mock/mockData';

const USE_MOCKS = process.env.EXPO_PUBLIC_USE_MOCK !== 'false';
console.log('[API]', USE_MOCKS ? 'MOCK DATA' : 'REAL BACKEND', process.env.EXPO_PUBLIC_API_URL);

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
  } | null;
}

/** backend (snake_case) -> app's existing ProcessingResult (camelCase). The only
 * place that needs to know the backend's field names. */
function mapResult(state: ApiDocumentState): ProcessingResult {
  const r = state.result!;
  const clauses: Clause[] = r.clauses
    .filter((c) => c.kind === 'clause') // preamble / signature block aren't shown as clauses
    .map((c) => ({
      id: c.clause_id,
      original: c.original_clause,
      simplified: {
        teen: c.level_teen ?? c.original_clause,
        adult: c.level_adult ?? c.original_clause,
        senior: c.level_senior ?? c.original_clause,
      },
      clauseType: (c.clause_type ?? 'other') as Clause['clauseType'],
      riskLevel: (c.risk_level ?? 'caution') as Clause['riskLevel'],
      riskReason: c.risk_reason ?? 'Risk could not be assessed for this clause.',
      consequence: c.consequence ?? '',
    }));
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
      };
    }
    const { data } = await apiClient.post<{ answer: string; source_clause_ids: number[] }>(
      `/v1/documents/${request.documentId}/chat`,
      { question: request.question },
      { timeout: 60_000 },
    );
    return { answer: data.answer, sourceClauseIds: data.source_clause_ids };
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