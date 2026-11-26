// ---------------------------------------------------------------------------
// R7 — Clause Detail Screen
// "Full risk explanation and consequence text for a single tapped clause."
// — Module Priority Guide §R7
// ---------------------------------------------------------------------------
import { useCallback } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { AiGeneratedTag } from '@/components/AiGeneratedTag';
import { PressableScale } from '@/components/PressableScale';
import { ReadingLevelBadge } from '@/components/ReadingLevelBadge';
import { RiskBadge } from '@/components/RiskBadge';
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

/**
 * Coverage heuristic: a clause only counts as "read" after the user has dwelt
 * on this screen for this long. Stops the checklist from being gamed by
 * tapping in and immediately backing out.
 */
const CLAUSE_DWELL_MS = 4000;

export default function ClauseDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { clauseId } = useLocalSearchParams<{ clauseId?: string }>();
  const { currentDocument, comprehensionLevel, markClauseViewed } =
    useAppContext();

  const clause = currentDocument?.clauses.find(
    (c) => c.id === Number(clauseId),
  );
  const documentId = currentDocument?.id;
  const clauseNumber = clause?.id;

  // ---- Coverage: count this clause as read after a focused dwell ----------
  useFocusEffect(
    useCallback(() => {
      if (documentId === undefined || clauseNumber === undefined) return;
      const id = setTimeout(
        () => markClauseViewed(documentId, clauseNumber),
        CLAUSE_DWELL_MS,
      );
      return () => clearTimeout(id);
    }, [documentId, clauseNumber, markClauseViewed]),
  );

  // ---- Empty / error state ----------------------------------------------
  if (!currentDocument || !clause) {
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
            <Text style={styles.headerTitle}>Clause not found</Text>
          </View>
          <View style={styles.iconButton} />
        </View>
        <View style={styles.empty}>
          <Ionicons name="alert-circle-outline" size={64} color={Colors.border} />
          <Text style={styles.emptyTitle}>Couldn&apos;t load clause</Text>
          <Text style={styles.emptyText}>
            The clause you tapped may no longer be part of this document.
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

  const meta = RISK_META[clause.riskLevel];

  const handleAskQuestion = () => {
    router.push({
      pathname: '/chat' as any,
      params: {
        // No pre-filled English text: the chat shows a clause banner with one-tap,
        // translated questions and sends this clause id with every question.
        documentId: currentDocument.id,
        highlightClauseId: String(clause.id),
      },
    });
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* ---- Header ---------------------------------------------------- */}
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
          <Text style={styles.headerKicker} numberOfLines={1}>
            Clause {clause.id} · {CLAUSE_TYPE_LABELS[clause.clauseType]}
          </Text>
        </View>
        <View style={styles.iconButton} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ---- Risk header ------------------------------------------------- */}
        <View
          style={[
            styles.riskHeader,
            { backgroundColor: meta.background, borderLeftColor: meta.color },
          ]}
        >
          <View style={styles.riskHeaderRow}>
            <RiskBadge level={clause.riskLevel} />
            <Text style={[styles.riskHeaderSummary, { color: meta.color }]}>
              {meta.summary}
            </Text>
          </View>
        </View>

        {/* ---- Reading level (read-only; change it in Settings) ----------- */}
        <ReadingLevelBadge style={styles.levelWrap} />

        {/* ---- Simplified clause ------------------------------------------ */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeading}>
            <Ionicons name="book" size={16} color={Colors.primary} /> What it
            says, simply
          </Text>
          <Text style={styles.simplified} selectable>
            {clause.simplified[comprehensionLevel]}
          </Text>
        </View>

        {/* ---- Risk reason ------------------------------------------------- */}
        <View style={styles.sectionCard}>
          <Text style={[styles.sectionHeading, { color: meta.color }]}>
            <Ionicons
              name={
                clause.riskLevel === 'risky'
                  ? 'warning'
                  : clause.riskLevel === 'caution'
                    ? 'alert-circle'
                    : 'checkmark-circle'
              }
              size={16}
              color={meta.color}
            />{' '}
            Why it&apos;s flagged{' '}
            <Text style={{ color: Colors.textSecondary, fontWeight: '400' }}>
              as {meta.label.toLowerCase()}
            </Text>
          </Text>
          <AiGeneratedTag style={styles.aiTag} />
          <Text style={styles.sectionBody}>{clause.riskReason}</Text>
        </View>

        {/* ---- Consequence ------------------------------------------------ */}
        <View style={[styles.sectionCard, styles.consequenceCard]}>
          <Text style={styles.sectionHeading}>
            <Ionicons
              name="alert"
              size={16}
              color={
                clause.riskLevel === 'risky'
                  ? Colors.risky
                  : clause.riskLevel === 'caution'
                    ? Colors.caution
                    : Colors.textSecondary
              }
            />{' '}
            If you sign as-is
          </Text>
          <AiGeneratedTag style={styles.aiTag} />
          <Text style={styles.sectionBody}>{clause.consequence}</Text>
        </View>

        {/* ---- Original clause -------------------------------------------- */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeading}>
            <Ionicons
              name="document-text-outline"
              size={16}
              color={Colors.textSecondary}
            />{' '}
            Original legal wording
          </Text>
          <Text style={styles.original} selectable>
            {clause.original}
          </Text>
        </View>

        {/* ---- Quick actions ---------------------------------------------- */}
        <View style={styles.actionsRow}>
          <PressableScale
            style={[styles.actionButton, styles.actionPrimary]}
            onPress={handleAskQuestion}
          >
            <Ionicons name="chatbubble-ellipses" size={18} color="#FFFFFF" />
            <Text style={styles.actionPrimaryText}>Ask about this clause</Text>
          </PressableScale>
        </View>

        {/* ---- Disclaimer ------------------------------------------------- */}
        <View style={styles.disclaimer}>
          <Ionicons
            name="information-circle"
            size={18}
            color={Colors.textSecondary}
            accessibilityElementsHidden
          />
          <Text style={styles.disclaimerText}>
            AI-assisted analysis for general understanding only. Not legal
            advice — consult a qualified professional for important decisions.
          </Text>
        </View>
      </ScrollView>
    </View>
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
  headerKicker: {
    fontSize: FontSize.sm,
    fontWeight: '600',
    color: Colors.text,
  },

  // Scroll
  scroll: { flex: 1 },
  scrollContent: {
    padding: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xxl,
  },

  // Risk header banner
  riskHeader: {
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    borderLeftWidth: 4,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  riskHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flexWrap: 'wrap',
  },
  riskHeaderSummary: {
    flex: 1,
    fontSize: FontSize.sm,
    fontWeight: '600',
    lineHeight: 20,
  },

  // Reading level (read-only)
  levelWrap: {
    marginBottom: Spacing.md,
  },

  // Section card (shared across all info blocks)
  sectionCard: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    ...Shadows.card,
  },
  consequenceCard: {
    borderLeftWidth: 4,
    borderLeftColor: Colors.caution,
  },
  sectionHeading: {
    flexDirection: 'row',
    fontSize: FontSize.sm,
    fontWeight: '700',
    letterSpacing: 0.2,
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  sectionBody: {
    fontSize: FontSize.md,
    lineHeight: 24,
    color: Colors.text,
  },
  aiTag: {
    marginTop: -4,
  },

  simplified: {
    fontSize: FontSize.xl,
    fontWeight: '500',
    lineHeight: 30,
    color: Colors.text,
  },
  original: {
    fontSize: FontSize.sm,
    lineHeight: 22,
    color: Colors.textSecondary,
    fontStyle: 'italic',
  },

  // Quick actions
  actionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.sm + 4,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    gap: Spacing.sm,
  },
  actionPrimary: {
    backgroundColor: Colors.primary,
  },
  actionPrimaryText: {
    color: '#FFFFFF',
    fontSize: FontSize.md,
    fontWeight: '600',
  },

  // Disclaimer
  disclaimer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  disclaimerText: {
    flex: 1,
    fontSize: FontSize.xs,
    lineHeight: 18,
    color: Colors.textSecondary,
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
