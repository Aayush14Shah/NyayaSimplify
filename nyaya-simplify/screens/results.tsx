// ---------------------------------------------------------------------------
// R6 — Results Screen
// "Simplified clauses list with color-coded risk badges (green/yellow/red) and
//  a Teen/Adult/Senior comprehension-level toggle. This is the single most
//  important screen in the app."
// — Module Priority Guide §R6
// ---------------------------------------------------------------------------
import { useMemo } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { ClauseCard } from '@/components/ClauseCard';
import { ComprehensionToggle } from '@/components/ComprehensionToggle';
import { PressableScale } from '@/components/PressableScale';
import {
  BorderRadius,
  Colors,
  FontSize,
  RISK_META,
  Shadows,
  Spacing,
} from '@/constants/theme';
import { useAppContext } from '@/contexts/AppContext';
import type { RiskLevel } from '@/types';

const RISK_ORDER: RiskLevel[] = ['risky', 'caution', 'safe'];

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function ResultsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { currentDocument, comprehensionLevel, setComprehensionLevel } =
    useAppContext();

  const doc = currentDocument;

  const counts = useMemo(() => {
    const tally: Record<RiskLevel, number> = { safe: 0, caution: 0, risky: 0 };
    doc?.clauses.forEach((c) => {
      tally[c.riskLevel] += 1;
    });
    return tally;
  }, [doc]);

  // ---- Empty state (e.g. opened before a document was selected) ----------
  if (!doc) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.empty}>
          <Ionicons name="documents-outline" size={64} color={Colors.border} />
          <Text style={styles.emptyTitle}>No document selected</Text>
          <Text style={styles.emptyText}>
            Scan or upload a rental agreement to see simplified clauses and risk
            flags here.
          </Text>
          <PressableScale
            style={styles.emptyButton}
            onPress={() => router.replace('/')}
          >
            <Text style={styles.emptyButtonText}>Go to Home</Text>
          </PressableScale>
        </View>
      </View>
    );
  }

  const total = doc.clauses.length;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* ---- Header ---- */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={styles.closeButton}
          accessibilityRole="button"
          accessibilityLabel="Close results"
        >
          <Ionicons name="close" size={24} color={Colors.text} />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.title} numberOfLines={1}>
            {doc.title}
          </Text>
          <Text style={styles.subtitle}>
            {formatDate(doc.scanDate)} &middot; {total} clause
            {total === 1 ? '' : 's'}
          </Text>
        </View>
        <View style={styles.closeButton} />
      </View>

      {/* ---- Comprehension toggle (pinned) ---- */}
      <View style={styles.toggleWrap}>
        <Text style={styles.toggleLabel}>Reading level</Text>
        <ComprehensionToggle
          value={comprehensionLevel}
          onChange={setComprehensionLevel}
        />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ---- Attention banner (only if something is risky) ---- */}
        {counts.risky > 0 && (
          <View
            style={[styles.banner, { backgroundColor: RISK_META.risky.background }]}
          >
            <Ionicons
              name="warning"
              size={20}
              color={RISK_META.risky.color}
              accessibilityElementsHidden
            />
            <Text style={[styles.bannerText, { color: RISK_META.risky.color }]}>
              {counts.risky} clause{counts.risky === 1 ? '' : 's'} need
              {counts.risky === 1 ? 's' : ''} your attention before you sign.
            </Text>
          </View>
        )}

        {/* ---- Risk breakdown summary ---- */}
        <View style={styles.summaryCard}>
          <Text style={styles.summaryHeading}>Risk overview</Text>
          <View style={styles.summaryRow}>
            {RISK_ORDER.map((level) => {
              const meta = RISK_META[level];
              return (
                <View key={level} style={styles.summaryItem}>
                  <View
                    style={[styles.summaryDot, { backgroundColor: meta.color }]}
                  />
                  <Text style={styles.summaryCount}>{counts[level]}</Text>
                  <Text style={styles.summaryLabel}>{meta.label}</Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* ---- R8 + R9 quick actions ---- */}
        <View style={styles.quickActionsRow}>
          <PressableScale
            style={[styles.quickAction, styles.quickActionChecklist]}
            onPress={() => router.push('/checklist' as any)}
            accessibilityRole="button"
            accessibilityLabel="Open sign-safe process checklist"
          >
            <View
              style={[
                styles.quickActionIcon,
                { backgroundColor: '#FFF7ED' },
              ]}
            >
              <Ionicons
                name="checkbox-outline"
                size={18}
                color={Colors.primary}
              />
            </View>
            <View style={styles.quickActionTextWrap}>
              <Text style={styles.quickActionTitle}>Sign-Safe Checklist</Text>
              <Text style={styles.quickActionSubtitle}>
                Scan → Review → Sign → Move-in
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={Colors.textLight}
            />
          </PressableScale>

          <PressableScale
            style={[styles.quickAction, styles.quickActionChat]}
            onPress={() => router.push('/chat' as any)}
            accessibilityRole="button"
            accessibilityLabel="Ask questions about this agreement"
          >
            <View
              style={[
                styles.quickActionIcon,
                { backgroundColor: '#ECFDF5' },
              ]}
            >
              <Ionicons
                name="chatbubble-ellipses-outline"
                size={18}
                color="#047857"
              />
            </View>
            <View style={styles.quickActionTextWrap}>
              <Text style={styles.quickActionTitle}>Ask AI</Text>
              <Text style={styles.quickActionSubtitle}>
                Q&A about this document
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={Colors.textLight}
            />
          </PressableScale>
        </View>

        {/* ---- Clause list ---- */}
        <Text style={styles.sectionTitle}>Your clauses, simplified</Text>
        {doc.clauses.map((clause, i) => (
          <ClauseCard
            key={clause.id}
            clause={clause}
            level={comprehensionLevel}
            index={i}
          />
        ))}

        {/* ---- Disclaimer ---- */}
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
  closeButton: {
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
  title: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.text,
  },
  subtitle: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },

  // Toggle
  toggleWrap: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  toggleLabel: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: Colors.textSecondary,
    marginBottom: 6,
  },

  // Scroll
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xxl,
  },

  // Banner
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.md,
  },
  bannerText: {
    flex: 1,
    fontSize: FontSize.sm,
    fontWeight: '600',
    lineHeight: 20,
  },

  // Summary card
  summaryCard: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
    ...Shadows.card,
  },
  summaryHeading: {
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: Spacing.md,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  summaryItem: {
    alignItems: 'center',
    flex: 1,
  },
  summaryDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginBottom: 6,
  },
  summaryCount: {
    fontSize: FontSize.xl,
    fontWeight: '700',
    color: Colors.text,
  },
  summaryLabel: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },

  // R8 + R9 quick action row
  quickActionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  quickAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    ...Shadows.card,
  },
  quickActionChecklist: {
    borderLeftWidth: 3,
    borderLeftColor: Colors.primary,
  },
  quickActionChat: {
    borderLeftWidth: 3,
    borderLeftColor: '#047857',
  },
  quickActionIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickActionTextWrap: {
    flex: 1,
  },
  quickActionTitle: {
    fontSize: FontSize.sm,
    fontWeight: '600',
    color: Colors.text,
    lineHeight: 16,
  },
  quickActionSubtitle: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
    marginTop: 1,
    lineHeight: 14,
  },

  // Section title
  sectionTitle: {
    fontSize: FontSize.lg,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: Spacing.md,
  },

  // Disclaimer
  disclaimer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    marginTop: Spacing.md,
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
