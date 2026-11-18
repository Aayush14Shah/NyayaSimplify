// ---------------------------------------------------------------------------
// JourneyProgressBar — R8
// A single, self-contained live view of the Sign-Safe journey. Drop it on any
// screen (Home, Results, History, Settings) and it shows where the user is in
// the process and exactly what to do next. Tapping it opens the full checklist.
//
//   variant="compact" → slim status bar for most screens
//   variant="hero"    → larger card used as the Home landing element
// ---------------------------------------------------------------------------
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { PressableScale } from '@/components/PressableScale';
import { BorderRadius, Colors, FontSize, Shadows, Spacing } from '@/constants/theme';
import { isRequiredStep } from '@/constants/checklistRules';
import { useAppContext } from '@/contexts/AppContext';
import { useStartNewAgreement } from '@/hooks/useStartNewAgreement';
import { useTranslation } from '@/i18n';
import { formatDate } from '@/services/historyStore';

interface JourneyProgressBarProps {
  variant?: 'compact' | 'hero';
  style?: StyleProp<ViewStyle>;
}

export function JourneyProgressBar({ variant = 'compact', style }: JourneyProgressBarProps) {
  const router = useRouter();
  const { journeyChecklist, journeyAgreement } = useAppContext();
  const { t } = useTranslation();
  const startNewAgreement = useStartNewAgreement();

  // Optional phases (Phase 5) never hold the journey back.
  const required = journeyChecklist.filter(isRequiredStep);
  const total = required.length;
  const done = required.filter((s) => s.completed).length;
  const pct = total === 0 ? 0 : (done / total) * 100;
  const nextStep = required.find((s) => !s.completed);
  const allDone = total > 0 && done === total;

  const nextLabel = allDone
    ? t('journey.allDone')
    : nextStep
      ? t(nextStep.title)
      : t('journey.startPrompt');

  const openChecklist = () => router.push('/checklist' as any);

  // The agreement this progress belongs to ("previous document still in
  // progress") plus Continue / Scan new document. Same box on every screen.
  const compact = variant !== 'hero';
  const agreement = journeyAgreement;
  const docBox = agreement ? (
    <View style={[styles.docBox, compact && styles.docBoxCompact]}>
      <View style={styles.docRow}>
        <View style={[styles.docIcon, allDone && styles.docIconDone]}>
          <Ionicons
            name={allDone ? 'checkmark-done' : 'document-text'}
            size={18}
            color={allDone ? Colors.safe : Colors.primary}
          />
        </View>
        <View style={styles.docTextWrap}>
          <Text style={styles.docTitle} numberOfLines={1}>
            {t(allDone ? 'journey.completedFor' : 'journey.inProgressFor', {
              title: agreement.title,
            })}
          </Text>
          <Text style={styles.docMeta} numberOfLines={1}>
            {allDone
              ? t('journey.scannedOnly', {
                  date: formatDate(agreement.scanDate),
                })
              : t('journey.scannedLeft', {
                  date: formatDate(agreement.scanDate),
                  left: total - done,
                })}
          </Text>
        </View>
      </View>
      <View style={styles.docActions}>
        {!allDone && (
          <PressableScale
            style={[styles.docAction, styles.docActionPrimary]}
            onPress={openChecklist}
            accessibilityRole="button"
            accessibilityLabel={t('journey.continue')}
          >
            <Ionicons name="play" size={14} color="#FFFFFF" />
            <Text style={styles.docActionPrimaryText}>{t('journey.continue')}</Text>
          </PressableScale>
        )}
        <PressableScale
          wrapperStyle={styles.docActionWrap}
          style={[styles.docAction, styles.docActionSecondary]}
          onPress={() => startNewAgreement('document')}
          accessibilityRole="button"
          accessibilityLabel={t('journey.scanNewDoc')}
        >
          <Ionicons name="add" size={16} color={Colors.primary} />
          <Text style={styles.docActionSecondaryText} numberOfLines={2}>
            {t('journey.scanNewDoc')}
          </Text>
        </PressableScale>
      </View>
    </View>
  ) : null;

  // ---- Hero (larger card) --------------------------------------------------
  if (variant === 'hero') {
    return (
      <PressableScale
        style={[styles.heroCard, style]}
        onPress={openChecklist}
        accessibilityRole="button"
        accessibilityLabel={`${t('journey.label')}. ${t('journey.stepsDone', { done, total })}. ${nextLabel}`}
      >
        <View style={styles.heroHeaderRow}>
          <View style={styles.heroIcon}>
            <Ionicons name="shield-checkmark" size={22} color={Colors.primary} />
          </View>
          <View style={styles.heroTextWrap}>
            <Text style={styles.heroTitle}>{t('journey.title')}</Text>
            <Text style={styles.heroSubtitle}>
              {allDone
                ? nextLabel
                : done === 0
                  ? t('journey.startPrompt')
                  : t('journey.stepsDone', { done, total })}
            </Text>
          </View>
          <View style={styles.heroCountWrap}>
            <Text style={styles.heroCount}>
              {done}
              <Text style={styles.heroCountTotal}>/{total}</Text>
            </Text>
          </View>
        </View>

        <View style={styles.track}>
          <View
            style={[
              styles.fill,
              {
                width: `${pct}%`,
                backgroundColor: allDone ? Colors.safe : Colors.primary,
              },
            ]}
          />
        </View>

        {docBox}

        {!allDone && nextStep && (
          <View style={styles.heroNextRow}>
            <Ionicons name="arrow-forward-circle" size={15} color={Colors.primary} />
            <Text style={styles.heroNextText} numberOfLines={1}>
              {t('journey.next', { title: t(nextStep.title) })}
            </Text>
            <Ionicons name="chevron-forward" size={16} color={Colors.textLight} />
          </View>
        )}
      </PressableScale>
    );
  }

  // ---- Compact (slim status bar) ------------------------------------------
  return (
    <PressableScale
      style={[styles.compact, style]}
      onPress={openChecklist}
      accessibilityRole="button"
      accessibilityLabel={`${t('journey.label')}. ${t('journey.stepsDone', { done, total })}. ${nextLabel}`}
    >
      <View style={styles.compactTop}>
        <Ionicons name="shield-checkmark" size={14} color={Colors.primary} />
        <Text style={styles.compactLabel}>{t('journey.label')}</Text>
        <Text style={styles.compactCount}>
          {done}
          <Text style={styles.compactCountTotal}>/{total}</Text>
        </Text>
        <Ionicons name="chevron-forward" size={14} color={Colors.textLight} />
      </View>

      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            {
              width: `${pct}%`,
              backgroundColor: allDone ? Colors.safe : Colors.primary,
            },
          ]}
        />
      </View>

      <View style={styles.compactNextRow}>
        <Ionicons
          name={allDone ? 'checkmark-circle' : 'arrow-forward-circle'}
          size={13}
          color={allDone ? Colors.safe : Colors.primary}
        />
        <Text style={styles.compactNextText} numberOfLines={1}>
          {allDone ? nextLabel : t('journey.next', { title: nextLabel })}
        </Text>
      </View>

      {docBox}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  // Shared progress track
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.divider,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 3,
  },

  // ---- Compact ----
  compact: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    gap: Spacing.sm,
    ...Shadows.card,
  },
  compactTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  compactLabel: {
    flex: 1,
    fontSize: FontSize.xs,
    fontWeight: '700',
    letterSpacing: 0.2,
    color: Colors.text,
  },
  compactCount: {
    fontSize: FontSize.sm,
    fontWeight: '800',
    color: Colors.primary,
    fontVariant: ['tabular-nums'],
  },
  compactCountTotal: {
    fontSize: FontSize.xs,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  compactNextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  compactNextText: {
    flex: 1,
    fontSize: FontSize.xs,
    fontWeight: '600',
    color: Colors.primaryDark,
  },

  // ---- Hero ----
  heroCard: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: Spacing.md,
    ...Shadows.card,
  },
  heroHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  heroIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTextWrap: {
    flex: 1,
  },
  heroTitle: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.text,
  },
  heroSubtitle: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  heroCountWrap: {
    alignItems: 'flex-end',
    minWidth: 44,
  },
  heroCount: {
    fontSize: FontSize.lg,
    fontWeight: '800',
    color: Colors.primary,
    fontVariant: ['tabular-nums'],
  },
  heroCountTotal: {
    fontSize: FontSize.xs,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  heroNextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  // "Previous document" box inside the hero card
  docBox: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: `${Colors.primary}33`,
    backgroundColor: Colors.primarySoft,
    padding: Spacing.sm + 2,
    gap: Spacing.sm,
  },
  docBoxCompact: {
    padding: Spacing.sm,
    gap: 6,
  },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  docIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: Colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docIconDone: {
    backgroundColor: Colors.safeBackground,
  },
  docTextWrap: { flex: 1 },
  docTitle: {
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: Colors.text,
  },
  docMeta: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  docActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  // "Continue" keeps its natural width; "Scan new document" takes the rest
  // and wraps to a second line instead of being cut off ("Scan new docum…").
  docActionWrap: { flex: 1 },
  docAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.sm,
  },
  docActionPrimary: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.md,
  },
  docActionPrimaryText: {
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  docActionSecondary: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  docActionSecondaryText: {
    flexShrink: 1,
    textAlign: 'center',
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: Colors.primary,
  },
  compactDocRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: -2,
  },
  newButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.primarySoft,
  },
  newButtonText: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    color: Colors.primary,
  },
  compactForText: {
    flex: 1,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  heroNextText: {
    flex: 1,
    fontSize: FontSize.xs,
    fontWeight: '600',
    color: Colors.primaryDark,
  },
});
