// ---------------------------------------------------------------------------
// NyayaSimplify — API Service Layer
// "A single typed service module wrapping every backend endpoint"
// — Module Priority Guide §R2
//
// Set USE_MOCKS = true while the FastAPI backend is not yet running.
// Swap to false once real endpoints are live.
// ---------------------------------------------------------------------------
import type {
  ScanRequest,
  ScanResponse,
  ProcessingResult,
  ChatRequest,
  ChatResponse,
} from '@/types';
import { apiClient } from './apiClient';
import { mockDocuments } from '@/mock/mockData';

/** Toggle this to switch between mock data and real API calls */
const USE_MOCKS = true;

// Small helper to simulate network delay when using mocks
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const api = {
  // ---- Document upload / scan ------------------------------------------
  async scanDocument(request: ScanRequest): Promise<ScanResponse> {
    if (USE_MOCKS) {
      await delay(1500);
      return { documentId: mockDocuments[0].id, status: 'processing' };
    }
    const { data } = await apiClient.post<ScanResponse>('/scan', request);
    return data;
  },

  // ---- Fetch processing results ----------------------------------------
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
    const { data } = await apiClient.get<ProcessingResult>(
      `/results/${documentId}`,
    );
    return data;
  },

  // ---- Chat / Q&A ------------------------------------------------------
  async chat(request: ChatRequest): Promise<ChatResponse> {
    if (USE_MOCKS) {
      await delay(800);
      return {
        answer:
          'Based on your rental agreement, the notice period for termination is 7 days, which is significantly shorter than the standard 30-day norm. This is flagged as risky.',
        sourceClauseIds: [2],
      };
    }
    const { data } = await apiClient.post<ChatResponse>('/chat', request);
    return data;
  },

  // ---- Document history ------------------------------------------------
  async getDocuments() {
    if (USE_MOCKS) {
      await delay(500);
      return mockDocuments;
    }
    const { data } = await apiClient.get('/documents');
    return data;
  },

  // ---- Delete a document -----------------------------------------------
  async deleteDocument(documentId: string): Promise<void> {
    if (USE_MOCKS) {
      await delay(300);
      return;
    }
    await apiClient.delete(`/documents/${documentId}`);
  },
};
