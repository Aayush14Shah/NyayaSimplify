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
import { api } from '@/services/api';
import type { ChatMessage, Clause } from '@/types';

const SUGGESTED_QUESTIONS: { label: string; query: string }[] = [
  { label: 'What should I watch out for?', query: 'What are the most risky clauses in this agreement and what should I watch out for?' },
  { label: 'How much is the security deposit?', query: 'How much is the security deposit and when will it be refunded?' },
  { label: 'Can the owner evict me quickly?', query: 'What are the termination and notice period rules? Can the owner evict me quickly?' },
  { label: 'Am I allowed to sublet?', query: 'Am I allowed to sublet the property or have long-term guests?' },
];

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
    setChatMessagesLoading,
  } = useAppContext();

  const doc = currentDocument;
  const docId = doc?.id ?? params.documentId ?? '';

  const [input, setInput] = useState(params.prefill ?? '');
  const flatRef = useRef<FlatList<ChatMessage>>(null);
  const inputRef = useRef<TextInputInstance>(null);

  // ---- Welcome message (only if chat is empty) ---------------------------
  const messages: ChatMessage[] = useMemo(() => {
    const existing = chatMessages[docId] ?? [];
    if (existing.length > 0) return existing;
    const highlight = params.highlightClauseId
      ? Number(params.highlightClauseId)
      : null;
    const clause = highlight
      ? doc?.clauses.find((c) => c.id === highlight)
      : null;
    const title = clause
      ? `Ask me anything about the "${CLAUSE_TYPE_LABELS[clause.clauseType]}" clause (clause ${clause.id}) or the full agreement.`
      : 'Ask me anything about this rental agreement — clauses, risks, notice periods, deposits, utilities, or anything else.';
    return [
      {
        id: `welcome-${docId || 'draft'}`,
        role: 'assistant',
        content:
          `Hi! I've read through ${doc?.title ?? 'this agreement'} and I'm ready to answer your questions. ${title}`,
        timestamp: new Date().toISOString(),
      },
    ];
  }, [chatMessages, docId, doc, params.highlightClauseId]);

  const isLoading = messages.some((m) => m.isLoading);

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
      });
      setChatMessagesLoading(docId, false);
      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: response.answer,
        timestamp: new Date().toISOString(),
        sourceClauseIds: response.sourceClauseIds,
      };
      addChatMessage(docId, assistantMsg);
    } catch (err) {
      setChatMessagesLoading(docId, false);
      const errorMsg: ChatMessage = {
        id: `a-err-${Date.now()}`,
        role: 'assistant',
        content:
          "Sorry, I couldn't reach the analysis service right now. Please check your connection and try again in a moment.",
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
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={24} color={Colors.text} />
          </Pressable>
          <View style={styles.headerText}>
            <Text style={styles.headerTitle}>Ask about this document</Text>
          </View>
          <View style={styles.iconButton} />
        </View>
        <View style={styles.empty}>
          <Ionicons
            name="chatbubble-ellipses-outline"
            size={64}
            color={Colors.border}
          />
          <Text style={styles.emptyTitle}>No document selected</Text>
          <Text style={styles.emptyText}>
            Open a scanned agreement first, then ask questions about its
            clauses and risks.
          </Text>
          <PressableScale
            style={styles.emptyButton}
            onPress={() => router.back()}
          >
            <Text style={styles.emptyButtonText}>Back to Results</Text>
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
        <Text style={styles.refsHeading}>Based on clause{clauses.length > 1 ? 's' : ''}:</Text>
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
              <Text style={styles.typingText}>Analysing your agreement…</Text>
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
        </View>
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
          accessibilityLabel="Go back to results"
        >
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            Ask about this document
          </Text>
          <View style={styles.headerStatusRow}>
            <View
              style={[
                styles.headerStatusDot,
                { backgroundColor: Colors.safe },
              ]}
            />
            <Text style={styles.headerStatusText}>
              {doc?.clauses.length ?? 0} clauses indexed
            </Text>
          </View>
        </View>
        <View style={styles.iconButton} />
      </View>

      {/* ---- R8 live journey bar ---- */}
      <View style={styles.journeyWrap}>
        <JourneyProgressBar />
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
          messages.length <= 1 ? (
            <View style={styles.suggestionsCard}>
              <Text style={styles.suggestionsTitle}>Try asking about:</Text>
              <View style={styles.suggestionsWrap}>
                {SUGGESTED_QUESTIONS.map((q) => (
                  <PressableScale
                    key={q.label}
                    style={styles.suggestionChip}
                    onPress={() => sendMessage(q.query)}
                    disabled={isLoading}
                  >
                    <Ionicons
                      name="help-circle-outline"
                      size={14}
                      color={Colors.primary}
                    />
                    <Text style={styles.suggestionText} numberOfLines={2}>
                      {q.label}
                    </Text>
                  </PressableScale>
                ))}
              </View>
            </View>
          ) : undefined
        }
      />

      {/* ---- Input bar ---------------------------------------------------- */}
      <View style={[styles.inputBar, { paddingBottom: insets.bottom + Spacing.sm }]}>
        <View style={styles.inputWrap}>
          <TextInput
            ref={inputRef}
            style={styles.textInput}
            placeholder="Ask a question about this agreement…"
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
          accessibilityLabel={isLoading ? 'Waiting for response' : 'Send message'}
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
    justifyContent: 'flex-start',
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
