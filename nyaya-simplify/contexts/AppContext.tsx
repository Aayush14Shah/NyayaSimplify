// ---------------------------------------------------------------------------
// NyayaSimplify — App-wide state (React Context)
// "React Context API (Redux is unnecessary at this scope)" — Master Doc §6
// ---------------------------------------------------------------------------
import React, { createContext, useContext, useState, type ReactNode } from 'react';
import type { ChatMessage, ComprehensionLevel, Document } from '@/types';

interface AppContextType {
  /** Currently selected comprehension level */
  comprehensionLevel: ComprehensionLevel;
  setComprehensionLevel: (level: ComprehensionLevel) => void;

  /** All previously scanned documents (history) */
  documents: Document[];
  addDocument: (doc: Document) => void;
  removeDocument: (id: string) => void;

  /** The document currently being viewed */
  currentDocument: Document | null;
  setCurrentDocument: (doc: Document | null) => void;

  /** Global processing indicator */
  isLoading: boolean;
  setIsLoading: (loading: boolean) => void;

  /** R8 — Toggle a checklist item completed/uncompleted per document */
  updateChecklistItem: (
    documentId: string,
    itemId: string,
    completed: boolean,
  ) => void;

  /** R8 — Replace a document's checklist with a freshly generated one (from rule table) */
  setDocumentChecklist: (documentId: string, checklist: Document['checklist']) => void;

  /** R8 — Update a document's extracted info (rent/duration/state manual override) */
  updateExtractedInfo: (
    documentId: string,
    info: Partial<NonNullable<Document['extractedInfo']>>,
  ) => void;

  /** R9 — Chat messages stored per document ID */
  chatMessages: Record<string, ChatMessage[]>;
  addChatMessage: (documentId: string, message: ChatMessage) => void;
  clearChatMessages: (documentId: string) => void;
  setChatMessagesLoading: (documentId: string, isLoading: boolean) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [comprehensionLevel, setComprehensionLevel] =
    useState<ComprehensionLevel>('adult');
  const [documents, setDocuments] = useState<Document[]>([]);
  const [currentDocument, setCurrentDocument] = useState<Document | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState<Record<string, ChatMessage[]>>({});

  const addDocument = (doc: Document) => {
    setDocuments((prev) => [doc, ...prev]);
  };

  const removeDocument = (id: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== id));
  };

  const updateChecklistItem = (
    documentId: string,
    itemId: string,
    completed: boolean,
  ) => {
    const updateDoc = (d: Document): Document => {
      if (d.id !== documentId) return d;
      return {
        ...d,
        checklist: (d.checklist ?? []).map((item) =>
          item.id === itemId ? { ...item, completed } : item,
        ),
      };
    };
    setDocuments((prev) => prev.map(updateDoc));
    setCurrentDocument((prev) => (prev ? updateDoc(prev) : prev));
  };

  const setDocumentChecklist = (
    documentId: string,
    checklist: Document['checklist'],
  ) => {
    const updateDoc = (d: Document): Document => {
      if (d.id !== documentId) return d;
      return { ...d, checklist };
    };
    setDocuments((prev) => prev.map(updateDoc));
    setCurrentDocument((prev) => (prev ? updateDoc(prev) : prev));
  };

  const updateExtractedInfo = (
    documentId: string,
    info: Partial<NonNullable<Document['extractedInfo']>>,
  ) => {
    const updateDoc = (d: Document): Document => {
      if (d.id !== documentId) return d;
      return {
        ...d,
        extractedInfo: { ...(d.extractedInfo ?? {}), ...info },
      };
    };
    setDocuments((prev) => prev.map(updateDoc));
    setCurrentDocument((prev) => (prev ? updateDoc(prev) : prev));
  };

  const addChatMessage = (documentId: string, message: ChatMessage) => {
    setChatMessages((prev) => {
      const existing = prev[documentId] ?? [];
      return { ...prev, [documentId]: [...existing, message] };
    });
  };

  const clearChatMessages = (documentId: string) => {
    setChatMessages((prev) => {
      const next = { ...prev };
      delete next[documentId];
      return next;
    });
  };

  const setChatMessagesLoading = (documentId: string, isLoading: boolean) => {
    setChatMessages((prev) => {
      const existing = prev[documentId] ?? [];
      const filtered = existing.filter((m) => !m.isLoading);
      if (!isLoading) return { ...prev, [documentId]: filtered };
      return {
        ...prev,
        [documentId]: [
          ...filtered,
          {
            id: `loading-${Date.now()}`,
            role: 'assistant',
            content: '',
            timestamp: new Date().toISOString(),
            isLoading: true,
          },
        ],
      };
    });
  };

  return (
    <AppContext.Provider
      value={{
        comprehensionLevel,
        setComprehensionLevel,
        documents,
        addDocument,
        removeDocument,
        currentDocument,
        setCurrentDocument,
        isLoading,
        setIsLoading,
        updateChecklistItem,
        setDocumentChecklist,
        updateExtractedInfo,
        chatMessages,
        addChatMessage,
        clearChatMessages,
        setChatMessagesLoading,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

/** Hook to access app-wide state. Must be used inside <AppProvider>. */
export function useAppContext() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useAppContext must be used within an AppProvider');
  }
  return context;
}
