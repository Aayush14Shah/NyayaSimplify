// ---------------------------------------------------------------------------
// NyayaSimplify — App-wide state (React Context)
// "React Context API (Redux is unnecessary at this scope)" — Master Doc §6
// ---------------------------------------------------------------------------
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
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
import {
  HISTORY_LIMIT,
  loadHistoryDocument,
  loadHistoryEnabled,
  loadHistoryIndex,
  loadJourney,
  removeHistoryDocuments,
  saveHistoryDocument,
  saveHistoryEnabled,
  saveHistoryIndex,
  saveJourney,
  toHistoryEntry,
  type HistoryEntry,
  type JourneyAgreement,
} from '@/services/historyStore';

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

  /** R10 — History saved ON THIS PHONE only (newest first). */
  history: HistoryEntry[];
  /** False until the saved index has been read on launch. */
  historyLoaded: boolean;
  /** User setting: save new analyses on this phone (default on). */
  historyEnabled: boolean;
  setHistoryEnabled: (enabled: boolean) => void;
  /** Save (or refresh) a finished analysis. No-op when history is off. */
  saveToHistory: (doc: Document) => void;
  /** Load a saved analysis and make it the current document. */
  openFromHistory: (id: string) => Promise<Document | null>;
  deleteFromHistory: (id: string) => void;
  clearHistory: () => void;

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
  /** R8 — The agreement the journey is tracking (null = nothing scanned yet). */
  journeyAgreement: JourneyAgreement | null;
  /** R8 — An analysis finished: track this agreement. A different agreement
   *  starts a fresh checklist; the same one just ticks "Scan & Capture". */
  beginJourneyFor: (doc: Document) => void;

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
  // R10 — on-device history (see services/historyStore.ts).
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const historyRef = useRef<HistoryEntry[]>([]);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [historyEnabled, setHistoryEnabledState] = useState(true);
  const lastWrittenDoc = useRef<Document | null>(null);
  const [journeyLoaded, setJourneyLoaded] = useState(false);
  const [journeyAgreement, setJourneyAgreement] = useState<JourneyAgreement | null>(null);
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

  // ---- R10 history ---------------------------------------------------------
  const commitHistory = useCallback((next: HistoryEntry[]) => {
    historyRef.current = next;
    setHistory(next);
    saveHistoryIndex(next);
  }, []);

  // Restore the history index, the save-history setting and the journey ticks once.
  useEffect(() => {
    let cancelled = false;
    Promise.all([loadHistoryIndex(), loadHistoryEnabled(), loadJourney()]).then(
      ([entries, enabled, journey]) => {
        if (cancelled) return;
        // Keep anything saved in the few ms before the index finished loading.
        const early = historyRef.current;
        const restored = [...early, ...entries.filter((e) => !early.some((x) => x.id === e.id))];
        historyRef.current = restored;
        setHistory(restored);
        if (early.length) saveHistoryIndex(restored);
        setHistoryEnabledState(enabled);
        setHistoryLoaded(true);
        if (journey) {
          const done = new Set(journey.doneStepIds);
          setJourneyChecklist(
            generateProcessChecklist().map((s) => ({ ...s, completed: done.has(s.id) })),
          );
          setDocTracker(journey.docTracker);
          // Progress saved before the checklist was linked to an agreement has
          // no `agreement`; adopt the newest saved scan so the user still sees
          // which document the ticks belong to.
          const latest = restored[0];
          setJourneyAgreement(
            journey.agreement ??
              (journey.doneStepIds.length > 0 && latest
                ? { id: latest.id, title: latest.title, scanDate: latest.scanDate }
                : null),
          );
        }
        setJourneyLoaded(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const saveToHistory = useCallback(
    (doc: Document) => {
      if (!historyEnabled) return;
      lastWrittenDoc.current = doc;
      saveHistoryDocument(doc).then((ok) => {
        if (!ok) return;
        const prev = historyRef.current;
        const existing = prev.find((e) => e.id === doc.id);
        const merged = [toHistoryEntry(doc, existing?.savedAt), ...prev.filter((e) => e.id !== doc.id)];
        const kept = merged.slice(0, HISTORY_LIMIT);
        removeHistoryDocuments(merged.slice(HISTORY_LIMIT).map((e) => e.id));
        commitHistory(kept);
      });
    },
    [historyEnabled, commitHistory],
  );

  const openFromHistory = useCallback(async (id: string) => {
    const doc = await loadHistoryDocument(id);
    if (doc) {
      lastWrittenDoc.current = doc; // already on disk — don't rewrite it
      setCurrentDocument(doc);
    }
    return doc;
  }, []);

  const deleteFromHistory = useCallback(
    (id: string) => {
      removeHistoryDocuments([id]);
      commitHistory(historyRef.current.filter((e) => e.id !== id));
    },
    [commitHistory],
  );

  const clearHistory = useCallback(() => {
    removeHistoryDocuments(historyRef.current.map((e) => e.id));
    commitHistory([]);
  }, [commitHistory]);

  const setHistoryEnabled = useCallback((enabled: boolean) => {
    setHistoryEnabledState(enabled);
    saveHistoryEnabled(enabled);
  }, []);

  // Keep a saved agreement in sync when it changes after saving
  // (e.g. the rent / state override on the Prepare Documents screen).
  useEffect(() => {
    const doc = currentDocument;
    if (!doc || doc === lastWrittenDoc.current) return;
    if (!historyRef.current.some((e) => e.id === doc.id)) return;
    lastWrittenDoc.current = doc;
    saveHistoryDocument(doc);
  }, [currentDocument]);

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

  // R8 — persist journey ticks (ids only). Waits for the restore so the
  // fresh, empty checklist never overwrites the saved progress.
  useEffect(() => {
    if (!journeyLoaded) return;
    saveJourney({
      doneStepIds: journeyChecklist.filter((s) => s.completed).map((s) => s.id),
      docTracker,
      agreement: journeyAgreement,
    });
  }, [journeyLoaded, journeyChecklist, docTracker, journeyAgreement]);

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
    setJourneyAgreement(null);
  }, []);

  const journeyAgreementRef = useRef<JourneyAgreement | null>(null);
  useEffect(() => {
    journeyAgreementRef.current = journeyAgreement;
  }, [journeyAgreement]);

  const beginJourneyFor = useCallback((doc: Document) => {
    const isNew = journeyAgreementRef.current?.id !== doc.id;
    setJourneyChecklist((steps) =>
      (isNew ? generateProcessChecklist() : steps).map((s) =>
        s.phaseId === 'phase_scan' ? { ...s, completed: true } : s,
      ),
    );
    if (isNew) setDocTracker({});
    setJourneyAgreement({ id: doc.id, title: doc.title, scanDate: doc.scanDate });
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
        history,
        historyLoaded,
        historyEnabled,
        setHistoryEnabled,
        saveToHistory,
        openFromHistory,
        deleteFromHistory,
        clearHistory,
        currentDocument,
        setCurrentDocument,
        isLoading,
        setIsLoading,
        journeyChecklist,
        toggleJourneyStep,
        completeJourneyStep,
        completeJourneyPhase,
        resetJourneyChecklist,
        journeyAgreement,
        beginJourneyFor,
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
