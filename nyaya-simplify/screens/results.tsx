// ---------------------------------------------------------------------------
// R6 — Results Screen
// "Simplified clauses list with color-coded risk badges (green/yellow/red) and
//  a comprehension level." This is the single most important screen in the app.
// — Module Priority Guide §R6
// ---------------------------------------------------------------------------
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { ClauseCard } from '@/components/ClauseCard';
import { JourneyProgressBar } from '@/components/JourneyProgressBar';
import { PressableScale } from '@/components/PressableScale';
import { ReadingLevelBadge } from '@/components/ReadingLevelBadge';
import {
  BorderRadius,
  Colors,
  FontSize,
  RISK_META,
  Shadows,
  Spacing,
} from '@/constants/theme';
import { useAppContext } from '@/contexts/AppContext';
import { useTranslation } from '@/i18n';
import type { OcrInfo, RiskLevel } from '@/types';

// ---------------------------------------------------------------------------
// OCR / Scan quality badge
// ---------------------------------------------------------------------------
interface ScanQualityBadgeProps {
  ocrInfo: OcrInfo;
}

function ScanQualityBadge({ ocrInfo }: ScanQualityBadgeProps) {
  const { method, confidence } = ocrInfo;

  let icon: string;
  let label: string;
  let sublabel: string | null = null;
  let color: string;
  let bgColor: string;

  if (method === 'pdf_text') {
    icon = '📄';
    label = 'Digital PDF — 100% text accuracy';
    color = Colors.safe;
    bgColor = '#ECFDF5'; // green-50
  } else if (method === 'mixed') {
    icon = '📄';
    label = 'Mixed — digital + scanned pages';
    color = Colors.textSecondary;
    bgColor = Colors.surface;
  } else {
    // 'ocr' — scanned / photo
    const conf = confidence ?? 0;
    icon = '📷';
    if (conf >= 80) {
      label = `Scanned · ${conf.toFixed(0)}% quality`;
      color = Colors.safe;
      bgColor = '#ECFDF5';
    } else {
      label = `Scanned · ${conf.toFixed(0)}% quality`;
      sublabel = 'Some text may be misread — use a clearer scan for best results';
      color = Colors.caution ?? '#D97706';
      bgColor = '#FFFBEB'; // amber-50
    }
  }

  return (
    <View style={[sqStyles.wrap, { backgroundColor: bgColor, borderColor: color + '33' }]}>
      <Text style={sqStyles.icon}>{icon}</Text>
      <View style={sqStyles.textWrap}>
        <Text style={[sqStyles.label, { color }]}>{label}</Text>
        {sublabel && <Text style={sqStyles.sublabel}>{sublabel}</Text>}
      </View>
    </View>
  );
}

const sqStyles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    marginHorizontal: Spacing.md,
    marginBottom: Spacing.sm,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  icon: { fontSize: 16, marginTop: 1 },
  textWrap: { flex: 1 },
  label: { fontSize: FontSize.sm, fontWeight: '600', lineHeight: 18 },
  sublabel: { fontSize: FontSize.xs, color: Colors.textSecondary, marginTop: 2, lineHeight: 16 },
});

const RISK_ORDER: RiskLevel[] = ['risky', 'caution', 'safe'];

/**
 * Human-behaviour heuristic: a tenant realistically needs at least this long on
 * the Results screen to skim the risk overview and the flagged clauses before
 * they can honestly say they have "reviewed" it.
 */
const READ_SECONDS = 45;

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

interface CoverageRowProps {
  label: string;
  read: number;
  total: number;
  color: string;
}

/** One "N of M read" line in the Review coverage card. */
function CoverageRow({ label, read, total, color }: CoverageRowProps) {
  const pct = total === 0 ? 0 : (read / total) * 100;
  const complete = total > 0 && read === total;
  return (
    <View style={styles.coverageRow}>
      <View style={styles.coverageRowHead}>
        <View style={[styles.coverageDot, { backgroundColor: color }]} />
        <Text style={styles.coverageLabel}>{label}</Text>
        <Text style={styles.coverageCount}>
          {read} of {total} read
        </Text>
        {complete && (
          <Ionicons
            name="checkmark-circle"
            size={16}
            color={Colors.safe}
            accessibilityElementsHidden
          />
        )}
      </View>
      <View style={styles.coverageTrack}>
        <View
          style={[
            styles.coverageFill,
            { width: `${pct}%`, backgroundColor: color },
          ]}
        />
      </View>
    </View>
  );
}

export default function ResultsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { currentDocument, comprehensionLevel, completeJourneyStep, viewedClauses } =
    useAppContext();
  const { t } = useTranslation();

  const doc = currentDocument;

  const counts = useMemo(() => {
    const tally: Record<RiskLevel, number> = { safe: 0, caution: 0, risky: 0 };
    doc?.clauses.forEach((c) => {
      tally[c.riskLevel] += 1;
    });
    return tally;
  }, [doc]);

  // ---- Coverage: which flagged clauses the user has actually opened -------
  const riskyClauses = useMemo(
    () => doc?.clauses.filter((c) => c.riskLevel === 'risky') ?? [],
    [doc],
  );
  const cautionClauses = useMemo(
    () => doc?.clauses.filter((c) => c.riskLevel === 'caution') ?? [],
    [doc],
  );
  const riskyRead = useMemo(
    () =>
      doc
        ? riskyClauses.filter((c) => viewedClauses[`${doc.id}:${c.id}`]).length
        : 0,
    [doc, riskyClauses, viewedClauses],
  );
  const cautionRead = useMemo(
    () =>
      doc
        ? cautionClauses.filter((c) => viewedClauses[`${doc.id}:${c.id}`]).length
        : 0,
    [doc, cautionClauses, viewedClauses],
  );

  // ---- "Have you actually read it?" dwell timer ---------------------------
  // Counts seconds only while this screen is focused. Cumulative, so popping
  // into a clause and coming back keeps the credit earned so far.
  const [secondsRead, setSecondsRead] = useState(0);
  const hasRead = secondsRead >= READ_SECONDS;

  useFocusEffect(
    useCallback(() => {
      const id = setInterval(() => setSecondsRead((s) => s + 1), 1000);
      return () => clearInterval(id);
    }, []),
  );

  // Reading the risk overview IS the first step of the Review phase, so tick it
  // once the threshold is met. The live bar at the top reflects it immediately.
  useEffect(() => {
    if (hasRead) completeJourneyStep('review_summary');
  }, [hasRead, completeJourneyStep]);

  // Coverage tracking — the "read every flagged clause" steps only auto-tick
  // once the user has opened each one (see clauseDetail dwell). Steps with no
  // flagged clauses are left alone; they stay manually tickable in the
  // checklist. `review_ask_questions` is deliberately NOT wired here: asking
  // questions is always optional, so it is never required to advance.
  useEffect(() => {
    if (riskyClauses.length > 0 && riskyRead === riskyClauses.length) {
      completeJourneyStep('review_all_risky');
    }
  }, [riskyClauses.length, riskyRead, completeJourneyStep]);

  useEffect(() => {
    if (cautionClauses.length > 0 && cautionRead === cautionClauses.length) {
      completeJourneyStep('review_caution');
    }
  }, [cautionClauses.length, cautionRead, completeJourneyStep]);

  // ---- Toast --------------------------------------------------------------
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastOpacity = useRef(new Animated.Value(0)).current;
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback(
    (message: string) => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
      setToastMessage(message);
      Animated.timing(toastOpacity, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }).start();
      toastTimer.current = setTimeout(() => {
        Animated.timing(toastOpacity, {
          toValue: 0,
          duration: 220,
          useNativeDriver: true,
        }).start(() => setToastMessage(null));
      }, 2400);
    },
    [toastOpacity],
  );

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    [],
  );

  // ---- Next → Phase 3 "Prepare Documents" (gated by the read timer) ------
  const handleNext = () => {
    if (!hasRead) {
      showToast('Please read the agreement properly before continuing.');
      return;
    }
    router.push('/documents' as any);
  };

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

      {/* ---- R8 live journey bar (pinned — always tells you what's next) ---- */}
      <View style={styles.journeyWrap}>
        <JourneyProgressBar />
      </View>

      {/* ---- Current reading level (read-only; change it in Settings) ---- */}
      <ReadingLevelBadge style={styles.levelWrap} />

      {/* ---- Scan quality badge (shown when backend provides OCR metadata) ---- */}
      {doc.ocrInfo && <ScanQualityBadge ocrInfo={doc.ocrInfo} />}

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

        {/* ---- Review coverage (auto-ticks the checklist as clauses are read) ---- */}
        {(counts.risky > 0 || counts.caution > 0) && (
          <View style={styles.coverageCard}>
            <Text style={styles.coverageHeading}>Review coverage</Text>
            <Text style={styles.coverageSub}>
              Open each flagged clause to tick it off in your journey.
            </Text>
            {counts.risky > 0 && (
              <CoverageRow
                label="Risky"
                read={riskyRead}
                total={counts.risky}
                color={RISK_META.risky.color}
              />
            )}
            {counts.caution > 0 && (
              <CoverageRow
                label="Caution"
                read={cautionRead}
                total={counts.caution}
                color={RISK_META.caution.color}
              />
            )}
          </View>
        )}

        {/* ---- R9 quick action (checklist now lives in the pinned bar above) ---- */}
        <View style={styles.quickActionsRow}>
          <PressableScale
            style={[styles.quickAction, styles.quickActionChat]}
            onPress={() =>
              router.push({
                pathname: '/chat' as any,
                params: doc?.id ? { documentId: doc.id } : {},
              })
            }
            accessibilityRole="button"
            accessibilityLabel={t('results.askAi.subtitle')}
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
              <Text style={styles.quickActionTitle}>{t('results.askAi.title')}</Text>
              <Text style={styles.quickActionSubtitle}>
                {t('results.askAi.subtitle')}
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

      {/* ---- Footer: Next → Prepare Documents (gated by the read timer) ---- */}
      <View
        style={[styles.footer, { paddingBottom: insets.bottom + Spacing.sm }]}
      >
        <PressableScale
          style={[styles.nextButton, !hasRead && styles.nextButtonLocked]}
          onPress={handleNext}
          accessibilityRole="button"
          accessibilityLabel={
            hasRead ? 'Next' : 'Next — locked until you finish reading'
          }
        >
          <Ionicons
            name={hasRead ? 'arrow-forward' : 'lock-closed'}
            size={18}
            color={hasRead ? '#FFFFFF' : Colors.textSecondary}
          />
          <Text
            style={[
              styles.nextButtonText,
              !hasRead && styles.nextButtonTextLocked,
            ]}
          >
            Next
          </Text>
        </PressableScale>

        {toastMessage && (
          <Animated.View
            pointerEvents="none"
            style={[styles.toast, { opacity: toastOpacity }]}
          >
            <Ionicons name="alert-circle" size={16} color="#FFFFFF" />
            <Text style={styles.toastText}>{toastMessage}</Text>
          </Animated.View>
        )}
      </View>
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

  // R8 live journey bar
  journeyWrap: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.sm,
  },

  // Reading level (read-only)
  levelWrap: {
    marginHorizontal: Spacing.md,
    marginBottom: Spacing.sm,
  },

  // Scroll
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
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

  // Review coverage card
  coverageCard: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
    ...Shadows.card,
  },
  coverageHeading: {
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: Colors.text,
  },
  coverageSub: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
    marginTop: 2,
    marginBottom: Spacing.md,
    lineHeight: 16,
  },
  coverageRow: {
    marginBottom: Spacing.sm,
  },
  coverageRowHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: 6,
  },
  coverageDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  coverageLabel: {
    fontSize: FontSize.sm,
    fontWeight: '600',
    color: Colors.text,
  },
  coverageCount: {
    flex: 1,
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
    textAlign: 'right',
  },
  coverageTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.divider,
    overflow: 'hidden',
  },
  coverageFill: {
    height: 6,
    borderRadius: 3,
  },

  // R8 + R9 quick action row (stacked full-width so the cards stay compact)
  quickActionsRow: {
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  quickAction: {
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

  // Footer + Next button
  footer: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    backgroundColor: Colors.background,
  },
  nextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
  },
  nextButtonLocked: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  nextButtonText: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  nextButtonTextLocked: {
    color: Colors.textSecondary,
  },

  // Toast (floats just above the footer)
  toast: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: '100%',
    marginBottom: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.text,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.sm + 2,
    paddingHorizontal: Spacing.md,
    ...Shadows.raised,
  },
  toastText: {
    flex: 1,
    fontSize: FontSize.sm,
    fontWeight: '600',
    color: '#FFFFFF',
    lineHeight: 18,
  },
});
