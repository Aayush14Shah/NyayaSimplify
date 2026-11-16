// ---------------------------------------------------------------------------
// NyayaSimplify — App-wide state (React Context)
// "React Context API (Redux is unnecessary at this scope)" — Master Doc §6
// ---------------------------------------------------------------------------
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';

import type { ChatMessage, ComprehensionLevel, Document } from '@/types';
import {
  generateProcessChecklist,
  type PhaseId,
  type ProcessStep,
} from '@/constants/checklistRules';
import {
  DEFAULT_LOCALE,
  LOCALE_CODES,
  type LocaleCode,
} from '@/i18n/translations';

const LOCALE_STORAGE_KEY = 'nyayasimplify.locale';

function isLocaleCode(value: string | null | undefined): value is LocaleCode {
  return !!value && (LOCALE_CODES as string[]).includes(value);
}

/** Best-effort device language, used only until the saved choice loads. */
function detectDeviceLocale(): LocaleCode {
  try {
    const code = getLocales()[0]?.languageCode;
    if (isLocaleCode(code)) return code;
  } catch {
    // expo-localization unavailable — fall through to the default.
  }
  return DEFAULT_LOCALE;
}

interface AppContextType {
  /** Currently selected comprehension level */
  comprehensionLevel: ComprehensionLevel;
  setComprehensionLevel: (level: ComprehensionLevel) => void;

  /** R13 — UI language, persisted across restarts. */
  locale: LocaleCode;
  setLocale: (locale: LocaleCode) => void;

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

  /** R8 — The single Sign-Safe journey checklist (global; scan → move-in).
   *  Lives outside any document so it can start at 0 on Home and keep
   *  growing as the user moves through the app. */
  journeyChecklist: ProcessStep[];
  /** R8 — Tick / untick a journey step */
  toggleJourneyStep: (stepId: string) => void;
  /** R8 — Mark one journey step done (auto-advance from app actions) */
  completeJourneyStep: (stepId: string) => void;
  /** R8 — Mark every step in a phase done (auto-advance from app actions) */
  completeJourneyPhase: (phaseId: PhaseId) => void;
  /** R8 — Reset the journey back to a fresh, untouched checklist */
  resetJourneyChecklist: () => void;

  /** R7/R6 — Clause coverage: clauses the user has actually opened and dwelt
   *  on. Keyed `${documentId}:${clauseId}` so a new document never inherits
   *  another document's reading credit. */
  viewedClauses: Record<string, true>;
  /** R7 — Record that a clause was genuinely read (called after a dwell). */
  markClauseViewed: (documentId: string, clauseId: number) => void;

  /** R8 / Phase 3 — Prepare-Documents tracker ticks, keyed by DocItem id. */
  docTracker: Record<string, true>;
  /** R8 — Tick / untick one Phase-3 document item. */
  toggleDocItem: (itemId: string) => void;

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
  // R13 — UI language. Seeded from the device, replaced by the saved choice.
  const [locale, setLocaleState] = useState<LocaleCode>(detectDeviceLocale);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [currentDocument, setCurrentDocument] = useState<Document | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState<Record<string, ChatMessage[]>>({});
  // R8 — single global journey checklist, seeded at 0 progress on app launch.
  const [journeyChecklist, setJourneyChecklist] = useState<ProcessStep[]>(() =>
    generateProcessChecklist(),
  );
  // R7/R6 — clause-level reading coverage (see markClauseViewed).
  const [viewedClauses, setViewedClauses] = useState<Record<string, true>>({});
  // R8 / Phase 3 — Prepare-Documents tracker (see toggleDocItem).
  const [docTracker, setDocTracker] = useState<Record<string, true>>({});

  const addDocument = (doc: Document) => {
    setDocuments((prev) => [doc, ...prev]);
  };

  const removeDocument = (id: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== id));
  };

  // R13 — restore the saved language once, on launch.
  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(LOCALE_STORAGE_KEY)
      .then((saved) => {
        if (!cancelled && isLocaleCode(saved)) setLocaleState(saved);
      })
      .catch(() => {
        // Storage unavailable — the device guess stands.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const setLocale = useCallback((next: LocaleCode) => {
    setLocaleState(next);
    AsyncStorage.setItem(LOCALE_STORAGE_KEY, next).catch(() => {
      // Persisting is best-effort; the in-memory choice still applies.
    });
  }, []);

  const toggleJourneyStep = useCallback((stepId: string) => {
    setJourneyChecklist((prev) =>
      prev.map((s) => (s.id === stepId ? { ...s, completed: !s.completed } : s)),
    );
  }, []);

  const completeJourneyStep = useCallback((stepId: string) => {
    setJourneyChecklist((prev) =>
      prev.map((s) => (s.id === stepId ? { ...s, completed: true } : s)),
    );
  }, []);

  const completeJourneyPhase = useCallback((phaseId: PhaseId) => {
    setJourneyChecklist((prev) =>
      prev.map((s) => (s.phaseId === phaseId ? { ...s, completed: true } : s)),
    );
  }, []);

  const resetJourneyChecklist = useCallback(() => {
    setJourneyChecklist(generateProcessChecklist());
    setViewedClauses({});
    setDocTracker({});
  }, []);

  const markClauseViewed = useCallback(
    (documentId: string, clauseId: number) => {
      const key = `${documentId}:${clauseId}`;
      setViewedClauses((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
    },
    [],
  );

  const toggleDocItem = useCallback((itemId: string) => {
    setDocTracker((prev) => {
      if (prev[itemId]) {
        const next = { ...prev };
        delete next[itemId];
        return next;
      }
      return { ...prev, [itemId]: true };
    });
  }, []);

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
        locale,
        setLocale,
        documents,
        addDocument,
        removeDocument,
        currentDocument,
        setCurrentDocument,
        isLoading,
        setIsLoading,
        journeyChecklist,
        toggleJourneyStep,
        completeJourneyStep,
        completeJourneyPhase,
        resetJourneyChecklist,
        viewedClauses,
        markClauseViewed,
        docTracker,
        toggleDocItem,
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
