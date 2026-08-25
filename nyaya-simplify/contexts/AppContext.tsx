// ---------------------------------------------------------------------------
// NyayaSimplify — App-wide state (React Context)
// "React Context API (Redux is unnecessary at this scope)" — Master Doc §6
// ---------------------------------------------------------------------------
import React, { createContext, useContext, useState, type ReactNode } from 'react';
import type { ComprehensionLevel, Document } from '@/types';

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
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [comprehensionLevel, setComprehensionLevel] =
    useState<ComprehensionLevel>('adult');
  const [documents, setDocuments] = useState<Document[]>([]);
  const [currentDocument, setCurrentDocument] = useState<Document | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const addDocument = (doc: Document) => {
    setDocuments((prev) => [doc, ...prev]);
  };

  const removeDocument = (id: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== id));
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
