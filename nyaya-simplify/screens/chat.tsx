// ---------------------------------------------------------------------------
// R9 — Chat / Q&A Screen
// "Chat UI for asking questions about the specific scanned document. Build
//  the UI and message list first; wire to the real retrieval endpoint once
//  AML's Q&A module is ready."
// — Module Priority Guide §R9
// ---------------------------------------------------------------------------
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputInstance,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { AiGeneratedTag } from '@/components/AiGeneratedTag';
import { JourneyProgressBar } from '@/components/JourneyProgressBar';
import { PressableScale } from '@/components/PressableScale';
import {
  BorderRadius,
  CLAUSE_TYPE_LABELS,
  Colors,
  FontSize,
  RISK_META,
  Shadows,
  Spacing,
} from '@/constants/theme';
import { useAppContext } from '@/contexts/AppContext';
import { useTranslation } from '@/i18n';
import type { TranslationKey } from '@/i18n/translations';
import { api } from '@/services/api';
import type { ChatMessage, Clause } from '@/types';

/** One-tap questions shown while a specific clause is in focus. */
const CLAUSE_QUESTIONS: TranslationKey[] = [
  'chat.clause.explain',
  'chat.clause.risky',
  'chat.clause.breach',
  'chat.clause.negotiate',
];

const SUGGESTED_QUESTIONS: { label: TranslationKey; query: TranslationKey }[] = [
  { label: 'chat.suggest.risky.label', query: 'chat.suggest.risky.query' },
  { label: 'chat.suggest.deposit.label', query: 'chat.suggest.deposit.query' },
  { label: 'chat.suggest.evict.label', query: 'chat.suggest.evict.query' },
  { label: 'chat.suggest.rentHike.label', query: 'chat.suggest.rentHike.query' },
];

/** How many previous messages are sent with each question so follow-ups make sense. */
const HISTORY_TURNS = 6;

export default function ChatScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    documentId?: string;
    prefill?: string;
    highlightClauseId?: string;
  }>();

  const {
    currentDocument,
    chatMessages,
    addChatMessage,
    clearChatMessages,
    setChatMessagesLoading,
    comprehensionLevel,
  } = useAppContext();
  const { t, locale } = useTranslation();

  const doc = currentDocument;
  const docId = doc?.id ?? params.documentId ?? '';
  // Clause the user came from ("Ask about this clause"). Sent with every question until cleared,
  // so "is this risky?" / "explain this" always refer to it.
  const [focusClauseId, setFocusClauseId] = useState<number | undefined>(() =>
    params.highlightClauseId ? Number(params.highlightClauseId) : undefined,
  );
  const focusClause =
    focusClauseId !== undefined
      ? doc?.clauses.find((c) => c.id === focusClauseId)
      : undefined;

  const [input, setInput] = useState(params.prefill ?? '');
  const flatRef = useRef<FlatList<ChatMessage>>(null);
  const inputRef = useRef<TextInputInstance>(null);

  // ---- Welcome message (only if chat is empty) ---------------------------
  const messages: ChatMessage[] = useMemo(() => {
    const existing = chatMessages[docId] ?? [];
    if (existing.length > 0) return existing;
    const intro = focusClause
      ? t('chat.welcomeClause', {
          type: CLAUSE_TYPE_LABELS[focusClause.clauseType],
          id: focusClause.id,
        })
      : t('chat.welcomeGeneral');
    return [
      {
        id: `welcome-${docId || 'draft'}`,
        role: 'assistant',
        content: `${t('chat.welcome', { title: doc?.title ?? t('chat.thisAgreement') })} ${intro}`,
        timestamp: new Date().toISOString(),
      },
    ];
  }, [chatMessages, docId, doc, focusClause, t]);

  const isLoading = messages.some((m) => m.isLoading);
  const hasConversation = (chatMessages[docId] ?? []).length > 0;

  // Follow-up chips only under the latest answer, and only when idle.
  const lastAssistantId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'assistant' && !messages[i].isLoading) {
        return messages[i].id;
      }
    }
    return undefined;
  }, [messages]);

  // ---- Handlers -----------------------------------------------------------
  const scrollToBottom = () => {
    requestAnimationFrame(() => {
      flatRef.current?.scrollToEnd({ animated: true });
    });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages.length, isLoading]);

  const sendMessage = async (rawText?: string) => {
    const text = (rawText ?? input).trim();
    if (!text || !docId || isLoading) return;

    // Previous real turns (no welcome / loading / error bubbles), captured before we add this one.
    const history = (chatMessages[docId] ?? [])
      .filter((m) => !m.isLoading && !m.id.startsWith('a-err-'))
      .slice(-HISTORY_TURNS)
      .map((m) => ({ role: m.role, content: m.content }));

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };
    addChatMessage(docId, userMsg);
    setInput('');
    setChatMessagesLoading(docId, true);

    try {
      const response = await api.chat({
        documentId: docId,
        question: text,
        language: locale,
        history,
        focusClauseId: focusClause?.id,
        readingLevel: comprehensionLevel,
      });
      setChatMessagesLoading(docId, false);
      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: response.answer,
        timestamp: new Date().toISOString(),
        sourceClauseIds: response.sourceClauseIds,
        followUpQuestions: response.followUpQuestions,
      };
      addChatMessage(docId, assistantMsg);
    } catch (err: any) {
      setChatMessagesLoading(docId, false);
      const status = err?.response?.status;
      // 404: the server forgets agreements on restart (privacy) — a copy opened
      // from History is still readable, but needs a fresh scan to chat.
      const errorKey =
        status === 429 ? 'chat.rateLimited' : status === 404 ? 'chat.expired' : 'chat.error';
      const errorMsg: ChatMessage = {
        id: `a-err-${Date.now()}`,
        role: 'assistant',
        content: t(errorKey),
        timestamp: new Date().toISOString(),
      };
      addChatMessage(docId, errorMsg);
    }
  };

  // ---- Empty state --------------------------------------------------------
  if (!doc) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            style={styles.iconButton}
            accessibilityRole="button"
            accessibilityLabel={t('chat.goBack')}
          >
            <Ionicons name="arrow-back" size={24} color={Colors.text} />
          </Pressable>
          <View style={styles.headerText}>
            <Text style={styles.headerTitle}>{t('chat.title')}</Text>
          </View>
          <View style={styles.iconButton} />
        </View>
        <View style={styles.empty}>
          <Ionicons
            name="chatbubble-ellipses-outline"
            size={64}
            color={Colors.border}
          />
          <Text style={styles.emptyTitle}>{t('chat.emptyTitle')}</Text>
          <Text style={styles.emptyText}>
            {t('chat.emptyText')}
          </Text>
          <PressableScale
            style={styles.emptyButton}
            onPress={() => router.back()}
          >
            <Text style={styles.emptyButtonText}>{t('chat.emptyButton')}</Text>
          </PressableScale>
        </View>
      </View>
    );
  }

  // ---- Helpers for rendering messages ------------------------------------
  const renderClauseReferences = (ids?: number[]) => {
    if (!ids || ids.length === 0) return null;
    const clauses = ids
      .map((id) => doc.clauses.find((c) => c.id === id))
      .filter((c): c is Clause => !!c);
    if (clauses.length === 0) return null;
    return (
      <View style={styles.refsWrap}>
        <Text style={styles.refsHeading}>{t('chat.basedOn')}</Text>
        {clauses.map((c) => {
          const meta = RISK_META[c.riskLevel];
          return (
            <PressableScale
              key={c.id}
              style={styles.refChip}
              onPress={() =>
                router.push({
                  pathname: '/clause-detail' as any,
                  params: { clauseId: String(c.id) },
                })
              }
            >
              <View
                style={[styles.refDot, { backgroundColor: meta.color }]}
              />
              <Text style={styles.refChipText} numberOfLines={1}>
                #{c.id} {CLAUSE_TYPE_LABELS[c.clauseType]}
              </Text>
            </PressableScale>
          );
        })}
      </View>
    );
  };

  const renderMessage = ({ item }: { item: ChatMessage }) => {
    const isUser = item.role === 'user';
    if (item.isLoading) {
      return (
        <View style={[styles.msgRow, styles.msgRowAssistant]}>
          <View style={[styles.msgBubble, styles.bubbleAssistant]}>
            <View style={styles.typingRow}>
              <ActivityIndicator size="small" color={Colors.primary} />
              <Text style={styles.typingText}>{t('chat.thinking')}</Text>
            </View>
          </View>
        </View>
      );
    }
    return (
      <View
        style={[
          styles.msgRow,
          isUser ? styles.msgRowUser : styles.msgRowAssistant,
        ]}
      >
        <View
          style={[
            styles.msgBubble,
            isUser ? styles.bubbleUser : styles.bubbleAssistant,
          ]}
        >
          <Text
            style={[
              styles.msgText,
              isUser ? styles.msgTextUser : styles.msgTextAssistant,
            ]}
            selectable
          >
            {item.content}
          </Text>
          {!isUser && renderClauseReferences(item.sourceClauseIds)}
          {!isUser && !item.id.startsWith('welcome-') && !item.id.startsWith('a-err-') && (
            <AiGeneratedTag style={styles.aiTag} />
          )}
        </View>
        {!isUser && item.id === lastAssistantId && !isLoading &&
          (item.followUpQuestions?.length ?? 0) > 0 && (
            <View style={styles.followUpsWrap}>
              <Text style={styles.followUpsTitle}>{t('chat.followUpsTitle')}</Text>
              {item.followUpQuestions!.map((q) => (
                <PressableScale
                  key={q}
                  style={styles.followUpChip}
                  onPress={() => sendMessage(q)}
                  accessibilityRole="button"
                >
                  <Ionicons name="return-down-forward" size={14} color={Colors.primary} />
                  <Text style={styles.followUpText} numberOfLines={2}>
                    {q}
                  </Text>
                </PressableScale>
              ))}
            </View>
          )}
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
    >
      {/* ---- Header ------------------------------------------------------- */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={styles.iconButton}
          accessibilityRole="button"
          accessibilityLabel={t('chat.goBack')}
        >
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {t('chat.title')}
          </Text>
          <View style={styles.headerStatusRow}>
            <View
              style={[
                styles.headerStatusDot,
                { backgroundColor: Colors.safe },
              ]}
            />
            <Text style={styles.headerStatusText}>
              {t('chat.clausesIndexed', { count: doc?.clauses.length ?? 0 })}
            </Text>
          </View>
        </View>
        {hasConversation ? (
          <Pressable
            onPress={() => clearChatMessages(docId)}
            disabled={isLoading}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            style={styles.iconButton}
            accessibilityRole="button"
            accessibilityLabel={t('chat.clear')}
          >
            <Ionicons name="refresh-outline" size={22} color={Colors.textSecondary} />
          </Pressable>
        ) : (
          <View style={styles.iconButton} />
        )}
      </View>

      {/* ---- R8 live journey bar ---- */}
      <View style={styles.journeyWrap}>
        <JourneyProgressBar />
      </View>
      <View style={styles.disclaimer}>
        <Ionicons name="information-circle-outline" size={14} color={Colors.textSecondary} />
        <Text style={styles.disclaimerText}>{t('chat.disclaimer')}</Text>
      </View>

      {/* ---- Messages list ----------------------------------------------- */}
      <FlatList
        ref={flatRef}
        data={messages}
        keyExtractor={(m) => m.id}
        renderItem={renderMessage}
        contentContainerStyle={styles.listContent}
        onContentSizeChange={scrollToBottom}
        showsVerticalScrollIndicator={false}
        ItemSeparatorComponent={() => <View style={{ height: Spacing.sm }} />}
        ListFooterComponent={
          messages.length <= 1 && !focusClause ? (
            <View style={styles.suggestionsCard}>
              <Text style={styles.suggestionsTitle}>{t('chat.suggestionsTitle')}</Text>
              <View style={styles.suggestionsWrap}>
                {SUGGESTED_QUESTIONS.map((q) => (
                  <PressableScale
                    key={q.label}
                    style={styles.suggestionChip}
                    onPress={() => sendMessage(t(q.query))}
                    disabled={isLoading}
                  >
                    <Ionicons
                      name="help-circle-outline"
                      size={14}
                      color={Colors.primary}
                    />
                    <Text style={styles.suggestionText} numberOfLines={2}>
                      {t(q.label)}
                    </Text>
                  </PressableScale>
                ))}
              </View>
            </View>
          ) : undefined
        }
      />

      {/* ---- Clause focus banner ("Ask about this clause") ----------------- */}
      {focusClause && (
        <View style={styles.focusBar}>
          <View style={styles.focusHeader}>
            <View
              style={[
                styles.refDot,
                { backgroundColor: RISK_META[focusClause.riskLevel].color },
              ]}
            />
            <Text style={styles.focusTitle} numberOfLines={1}>
              {t('chat.focusLabel', {
                id: focusClause.id,
                type: CLAUSE_TYPE_LABELS[focusClause.clauseType],
              })}
            </Text>
            <Pressable
              onPress={() => setFocusClauseId(undefined)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel={t('chat.focusClear')}
            >
              <Ionicons name="close-circle" size={18} color={Colors.textSecondary} />
            </Pressable>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.focusChips}
          >
            {CLAUSE_QUESTIONS.map((key) => (
              <PressableScale
                key={key}
                style={styles.focusChip}
                onPress={() => sendMessage(t(key))}
                disabled={isLoading}
              >
                <Text style={styles.focusChipText}>{t(key)}</Text>
              </PressableScale>
            ))}
          </ScrollView>
        </View>
      )}

      {/* ---- Input bar ---------------------------------------------------- */}
      <View style={[styles.inputBar, { paddingBottom: insets.bottom + Spacing.sm }]}>
        <View style={styles.inputWrap}>
          <TextInput
            ref={inputRef}
            style={styles.textInput}
            placeholder={t('chat.placeholder')}
            placeholderTextColor={Colors.textLight}
            value={input}
            onChangeText={setInput}
            multiline
            maxLength={500}
            returnKeyType="send"
            blurOnSubmit={false}
            onSubmitEditing={() => sendMessage()}
            editable={!isLoading}
            accessibilityLabel="Question input"
          />
        </View>
        <PressableScale
          style={[
            styles.sendButton,
            (!input.trim() || isLoading) && styles.sendButtonDisabled,
          ]}
          onPress={() => sendMessage()}
          disabled={!input.trim() || isLoading}
          accessibilityRole="button"
          accessibilityLabel={isLoading ? t('chat.waiting') : t('chat.send')}
        >
          {isLoading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Ionicons
              name="send"
              size={18}
              color={!input.trim() ? Colors.textLight : '#FFFFFF'}
            />
          )}
        </PressableScale>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
    backgroundColor: Colors.surface,
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
  },
  headerTitle: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.text,
  },
  headerStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  headerStatusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  headerStatusText: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },

  // Messages list
  listContent: {
    padding: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
  },

  // R8 live journey bar
  journeyWrap: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.sm,
  },

  msgRow: {
    width: '100%',
    flexDirection: 'row',
  },
  msgRowUser: {
    justifyContent: 'flex-end',
  },
  msgRowAssistant: {
    flexDirection: 'column',
    alignItems: 'flex-start',
  },
  msgBubble: {
    maxWidth: '86%',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
  },
  bubbleUser: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primaryDark,
    borderBottomRightRadius: BorderRadius.sm,
  },
  bubbleAssistant: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderBottomLeftRadius: BorderRadius.sm,
    ...Shadows.card,
  },
  msgText: {
    fontSize: FontSize.md,
    lineHeight: 22,
  },
  msgTextUser: {
    color: '#FFFFFF',
  },
  msgTextAssistant: {
    color: Colors.text,
  },

  // AI tag + follow-up suggestions under an answer
  aiTag: {
    marginTop: Spacing.sm,
  },
  followUpsWrap: {
    marginTop: Spacing.sm,
    maxWidth: '86%',
    gap: 6,
  },
  followUpsTitle: {
    fontSize: FontSize.xs,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  followUpChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: `${Colors.primary}33`,
    backgroundColor: Colors.surface,
  },
  followUpText: {
    flexShrink: 1,
    fontSize: FontSize.sm,
    fontWeight: '600',
    color: Colors.primaryDark,
  },

  // Clause focus banner
  focusBar: {
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
    backgroundColor: Colors.primarySoft,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xs,
  },
  focusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
  },
  focusTitle: {
    flex: 1,
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: Colors.primaryDark,
  },
  focusChips: {
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  focusChip: {
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: `${Colors.primary}33`,
  },
  focusChipText: {
    fontSize: FontSize.sm,
    fontWeight: '600',
    color: Colors.primaryDark,
  },

  // "Not legal advice" strip
  disclaimer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginHorizontal: Spacing.md,
    marginBottom: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.divider,
  },
  disclaimerText: {
    flex: 1,
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
    lineHeight: 16,
  },

  // Typing / loading state
  typingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  typingText: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    fontWeight: '500',
  },

  // Clause reference chips (sources for AI answers)
  refsWrap: {
    marginTop: Spacing.sm + 2,
    flexDirection: 'column',
    gap: 6,
  },
  refsHeading: {
    fontSize: FontSize.xs,
    fontWeight: '600',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    color: Colors.textSecondary,
    marginBottom: 2,
  },
  refChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    backgroundColor: Colors.primarySoft,
    borderRadius: BorderRadius.sm,
  },
  refDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  refChipText: {
    fontSize: FontSize.sm,
    fontWeight: '600',
    color: Colors.primaryDark,
    maxWidth: 220,
  },

  // Suggestions card — shown when chat history is empty
  suggestionsCard: {
    marginTop: Spacing.md,
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    ...Shadows.card,
  },
  suggestionsTitle: {
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: Spacing.sm,
  },
  suggestionsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  suggestionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexBasis: '48%',
    flexGrow: 1,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm + 2,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.primarySoft,
    borderWidth: 1,
    borderColor: `${Colors.primary}22`,
  },
  suggestionText: {
    flex: 1,
    fontSize: FontSize.sm,
    fontWeight: '600',
    color: Colors.primaryDark,
    lineHeight: 18,
  },

  // Input bar at bottom
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
    backgroundColor: Colors.surface,
  },
  inputWrap: {
    flex: 1,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.background,
    maxHeight: 120,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  textInput: {
    fontSize: FontSize.md,
    color: Colors.text,
    lineHeight: 22,
    padding: 0,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: Colors.border,
  },

  // Empty state
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  emptyTitle: {
    fontSize: FontSize.lg,
    fontWeight: '700',
    color: Colors.text,
    marginTop: Spacing.md,
  },
  emptyText: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: Spacing.sm,
    lineHeight: 20,
  },
  emptyButton: {
    marginTop: Spacing.lg,
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm + 4,
    borderRadius: BorderRadius.sm,
  },
  emptyButtonText: {
    color: '#FFFFFF',
    fontSize: FontSize.md,
    fontWeight: '600',
  },
});
