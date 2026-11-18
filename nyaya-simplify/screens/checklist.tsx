// ---------------------------------------------------------------------------
// R8 — Mandatory Guidelines Checklist Screen
// NEW SCOPE (per user request): full end-to-end process flow, not just
// stamp/register/police. 6 phases, ~22 steps.
//
// 1. Scan & Capture → 2. Review & Understand → 3. Prepare Documents →
// 4. Register & Verify → 5. Utilities & Move-In → 6. Professional Help
// ---------------------------------------------------------------------------
import { useMemo, useState } from 'react';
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

import { PressableScale } from '@/components/PressableScale';
import {
  BorderRadius,
  Colors,
  FontSize,
  Shadows,
  Spacing,
} from '@/constants/theme';
import {
  groupByPhase,
  isRequiredStep,
  PHASES,
  type PhaseGroup,
  type PhaseId,
  type ProcessStep,
} from '@/constants/checklistRules';
import { useAppContext } from '@/contexts/AppContext';
import { useStartNewAgreement } from '@/hooks/useStartNewAgreement';
import { useTranslation, type TranslationKey } from '@/i18n';
import { formatDate } from '@/services/historyStore';

type ExpandedState = Record<string, boolean>;
type PhasesCollapsed = Record<string, boolean>;

/** Phases that have a dedicated helper screen behind them. */
const PHASE_ACTION: Partial<
  Record<
    PhaseId,
    {
      route: string;
      label: TranslationKey;
      icon: 'calculator-outline' | 'business-outline' | 'bag-check-outline';
    }
  >
> = {
  phase_docs: {
    route: '/documents',
    label: 'checklist.phaseCtaDocs',
    icon: 'calculator-outline',
  },
  phase_authority: {
    route: '/register',
    label: 'checklist.phaseCtaRegister',
    icon: 'business-outline',
  },
  phase_pro: {
    route: '/visit-kit',
    label: 'checklist.phaseCtaKit',
    icon: 'bag-check-outline',
  },
};

export default function ChecklistScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const {
    journeyChecklist,
    toggleJourneyStep,
    resetJourneyChecklist,
    journeyAgreement,
    currentDocument,
    history,
    openFromHistory,
  } = useAppContext();
  const startNewAgreement = useStartNewAgreement();

  // ---- Which agreement this checklist tracks -------------------------------
  const agreementOpenable =
    !!journeyAgreement &&
    (currentDocument?.id === journeyAgreement.id ||
      history.some((e) => e.id === journeyAgreement.id));
  const openAgreement = async () => {
    if (!journeyAgreement) return;
    if (currentDocument?.id === journeyAgreement.id) {
      router.push('/results');
      return;
    }
    if (await openFromHistory(journeyAgreement.id)) router.push('/results');
  };

  // ---- Per-phase collapse/expand (the 6 phase headers are collapsible) ----
  const [phasesCollapsed, setPhasesCollapsed] = useState<PhasesCollapsed>({});
  const togglePhase = (phaseId: string) => {
    setPhasesCollapsed((prev) => ({ ...prev, [phaseId]: !prev[phaseId] }));
  };

  // ---- Per-step expanded detail (quickSummary + description + proTips) ----
  const [expanded, setExpanded] = useState<ExpandedState>({});
  const toggleStep = (stepId: string) => {
    setExpanded((prev) => ({ ...prev, [stepId]: !prev[stepId] }));
  };

  // ---- The single global journey checklist (R8). It lives in AppContext so
  //      progress starts at 0 on Home and advances automatically as the user
  //      moves through the app. No per-document seeding is needed any more. --
  const processSteps: ProcessStep[] = journeyChecklist;

  const groupedPhases: PhaseGroup[] = useMemo(
    () => groupByPhase(processSteps),
    [processSteps],
  );

  // ---- Counters for progress bar ------------------------------------------
  // Phase 5 is optional — it is shown but not counted.
  const requiredSteps = processSteps.filter(isRequiredStep);
  const totalCount = requiredSteps.length;
  const completedCount = requiredSteps.filter((s) => s.completed).length;
  const progressPct = totalCount === 0 ? 0 : (completedCount / totalCount) * 100;

  // ---- Handlers -----------------------------------------------------------
  const handleToggle = (stepId: string) => {
    toggleJourneyStep(stepId);
  };

  const resetChecklist = () => {
    resetJourneyChecklist();
  };

  /** CTA card under Phases 3 & 4 that opens their dedicated helper screen. */
  const renderPhaseAction = (phaseId: PhaseId) => {
    const action = PHASE_ACTION[phaseId];
    if (!action) return null;
    return (
      <PressableScale
        style={styles.phaseCta}
        onPress={() => router.push(action.route as any)}
        accessibilityRole="button"
        accessibilityLabel={t(action.label)}
      >
        <Ionicons name={action.icon} size={16} color="#FFFFFF" />
        <Text style={styles.phaseCtaText}>{t(action.label)}</Text>
        <Ionicons name="chevron-forward" size={16} color="#FFFFFF" />
      </PressableScale>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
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
          <Text style={styles.headerTitle}>{t('checklist.headerTitle')}</Text>
          <Text style={styles.headerSubtitle}>
            {t('checklist.headerSubtitle')}
          </Text>
        </View>
        <Pressable
          onPress={resetChecklist}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={styles.iconButton}
          accessibilityRole="button"
          accessibilityLabel="Reset checklist"
        >
          <Ionicons
            name="refresh"
            size={20}
            color={Colors.textSecondary}
          />
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ---- Which agreement this checklist is for ------------------------- */}
        <View style={styles.agreementCard}>
          <View style={styles.agreementIcon}>
            <Ionicons name="document-text" size={20} color={Colors.primary} />
          </View>
          <View style={styles.agreementTextWrap}>
            {journeyAgreement ? (
              <>
                <Text style={styles.agreementLabel}>{t('checklist.trackingTitle')}</Text>
                <Text style={styles.agreementTitle} numberOfLines={1}>
                  {journeyAgreement.title}
                </Text>
                <Text style={styles.agreementMeta}>
                  {t('checklist.scannedOn', { date: formatDate(journeyAgreement.scanDate) })}
                </Text>
              </>
            ) : (
              <Text style={styles.agreementMeta}>{t('checklist.noAgreement')}</Text>
            )}
          </View>
        </View>
        <View style={styles.agreementActions}>
          {agreementOpenable && (
            <PressableScale style={styles.agreementButton} onPress={openAgreement}>
              <Ionicons name="open-outline" size={16} color={Colors.primary} />
              <Text style={styles.agreementButtonText}>{t('checklist.openAgreement')}</Text>
            </PressableScale>
          )}
          <PressableScale
            style={[styles.agreementButton, styles.agreementButtonPrimary]}
            onPress={() => startNewAgreement('document')}
          >
            <Ionicons name="add-circle-outline" size={16} color="#FFFFFF" />
            <Text style={[styles.agreementButtonText, { color: '#FFFFFF' }]}>
              {journeyAgreement ? t('journey.newAgreement') : t('history.scanButton')}
            </Text>
          </PressableScale>
        </View>

        {/* ---- Flow intro: 6 phase chips at top ---------------------------- */}
        <View style={styles.flowCard}>
          <Text style={styles.flowHeading}>
            {t('checklist.flowHeading')}
          </Text>
          <Text style={styles.flowSubheading}>
            {t('checklist.flowSub')}
          </Text>
          <View style={styles.phaseChipsRow}>
            {PHASES.map((p, i) => {
              const steps = processSteps.filter((s) => s.phaseId === p.id);
              const done = steps.filter((s) => s.completed).length;
              return (
                <PressableScale
                  key={p.id}
                  style={[
                    styles.phaseChip,
                    i === 0 && styles.phaseChipFirst,
                    i === PHASES.length - 1 && styles.phaseChipLast,
                  ]}
                  onPress={() =>
                    setPhasesCollapsed((prev) => ({
                      ...prev,
                      [p.id]: false,
                    }))
                  }
                >
                  <Ionicons
                    name={p.icon}
                    size={14}
                    color={Colors.primary}
                  />
                  <Text style={styles.phaseChipText} numberOfLines={1}>
                    {steps.length === 0 ? '—' : `${done}/${steps.length}`}
                  </Text>
                </PressableScale>
              );
            })}
          </View>
        </View>

        {/* ---- Progress ---------------------------------------------------- */}
        <View style={styles.progressCard}>
          <View style={styles.progressHeader}>
            <View>
              <Text style={styles.progressTitle}>
                {t('checklist.progressTitle')}
              </Text>
              <Text style={styles.progressSubtitle}>
                {progressPct >= 100
                  ? t('checklist.progressAllDone')
                  : progressPct >= 50
                    ? t('checklist.progressHalf')
                    : t('checklist.progressStart')}
              </Text>
            </View>
            <View style={styles.progressRingOuter}>
              <Text style={styles.progressCount}>
                {completedCount}
                <Text style={styles.progressCountSmall}> / {totalCount}</Text>
              </Text>
            </View>
          </View>
          <View style={styles.progressBar}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${progressPct}%`,
                  backgroundColor:
                    progressPct >= 100
                      ? Colors.safe
                      : progressPct >= 50
                        ? Colors.primary
                        : Colors.primaryLight,
                },
              ]}
            />
          </View>
        </View>

        {/* ---- Phase groups ------------------------------------------------ */}
        {groupedPhases.map((group) => {
          const collapsed = !!phasesCollapsed[group.phase.id];
          const groupDone = group.steps.filter((s) => s.completed).length;
          const groupTotal = group.steps.length;
          return (
            <View key={group.phase.id} style={styles.phaseSection}>
              <PressableScale
                style={styles.phaseHeader}
                onPress={() => togglePhase(group.phase.id)}
                accessibilityRole="button"
                accessibilityLabel={`${collapsed ? 'Expand' : 'Collapse'} phase ${t(group.phase.title)}`}
              >
                <View style={styles.phaseHeaderIcon}>
                  <Ionicons
                    name={group.phase.icon}
                    size={20}
                    color={Colors.primary}
                  />
                </View>
                <View style={styles.phaseHeaderText}>
                  <Text style={styles.phaseTitle}>
                    {t(group.phase.title)}
                  </Text>
                  <Text style={styles.phaseSubtitle}>
                    {t(group.phase.subtitle)}
                  </Text>
                </View>
                <View style={styles.phaseHeaderRight}>
                  {groupTotal > 0 && (
                    <Text style={styles.phaseCounterPill}>
                      {groupDone}/{groupTotal}
                    </Text>
                  )}
                  <Ionicons
                    name={collapsed ? 'chevron-down' : 'chevron-up'}
                    size={18}
                    color={Colors.textSecondary}
                  />
                </View>
              </PressableScale>

              {/* Phase 6 is a summary page, not steps — explain it above its button. */}
              {!collapsed && groupTotal === 0 && (
                <View style={styles.comingSoon}>
                  <Ionicons
                    name="bag-check-outline"
                    size={18}
                    color={Colors.primary}
                  />
                  <Text style={styles.comingSoonText}>
                    {t('checklist.phaseComingSoon')}
                  </Text>
                </View>
              )}

              {/* Phases 3, 4 and 6 open their dedicated helper screen. */}
              {!collapsed && renderPhaseAction(group.phase.id)}

              {!collapsed && groupTotal > 0 && (
                <View style={styles.stepsList}>
                  {group.steps.map((step, idx) => {
                    const stepOpen = !!expanded[step.id];
                    return (
                      <View key={step.id} style={styles.stepWrap}>
                        <View
                          style={[
                            styles.stepCard,
                            step.completed && styles.stepCardDone,
                          ]}
                        >
                          {/* Checkbox + index column */}
                          <View style={styles.stepLeftCol}>
                            <PressableScale
                              scaleTo={0.9}
                              onPress={() => handleToggle(step.id)}
                              style={styles.checkboxPressable}
                              accessibilityRole="checkbox"
                              accessibilityState={{ checked: step.completed }}
                              accessibilityLabel={`${t(step.title)}. Mark as ${step.completed ? 'not done' : 'done'}.`}
                              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            >
                              <View
                                style={[
                                  styles.checkbox,
                                  step.completed && styles.checkboxChecked,
                                ]}
                              >
                                {step.completed && (
                                  <Ionicons
                                    name="checkmark"
                                    size={16}
                                    color="#FFFFFF"
                                    accessibilityElementsHidden
                                  />
                                )}
                              </View>
                            </PressableScale>
                            <Text
                              style={[
                                styles.stepIndex,
                                step.completed && styles.stepIndexDone,
                              ]}
                            >
                              {String(idx + 1).padStart(2, '0')}
                            </Text>
                          </View>

                          {/* Main content */}
                          <View style={styles.stepBody}>
                            <Pressable
                              onPress={() => toggleStep(step.id)}
                              style={styles.stepTitleRow}
                              accessibilityRole="button"
                              accessibilityLabel={`${stepOpen ? 'Hide' : 'Show'} details for step ${idx + 1} ${t(step.title)}`}
                            >
                              <Text
                                style={[
                                  styles.stepTitle,
                                  step.completed && styles.stepTextDone,
                                ]}
                                numberOfLines={stepOpen ? 0 : 3}
                              >
                                {t(step.title)}
                              </Text>
                              <Ionicons
                                name={stepOpen ? 'remove' : 'add'}
                                size={18}
                                color={Colors.primary}
                              />
                            </Pressable>

                            {stepOpen && step.quickSummary && (
                              <View style={styles.quickSummary}>
                                <Ionicons
                                  name="bulb-outline"
                                  size={14}
                                  color={Colors.primary}
                                />
                                <Text style={styles.quickSummaryText}>
                                  {t(step.quickSummary)}
                                </Text>
                              </View>
                            )}

                            {stepOpen && (
                              <View style={styles.description}>
                                <Text style={styles.descriptionText}>
                                  {t(step.description)}
                                </Text>
                              </View>
                            )}

                            {stepOpen && step.proTips && step.proTips.length > 0 && (
                              <View style={styles.proTipsWrap}>
                                <Text style={styles.proTipsHeading}>
                                  {t('checklist.proTips')}
                                </Text>
                                {step.proTips.map((tip, i) => (
                                  <View
                                    key={i}
                                    style={styles.proTipRow}
                                  >
                                    <View style={styles.proTipBullet} />
                                    <Text style={styles.proTipText}>
                                      {t(tip)}
                                    </Text>
                                  </View>
                                ))}
                              </View>
                            )}

                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          );
        })}

        {/* ---- Footer disclaimer ---------------------------------------- */}
        <View style={styles.disclaimer}>
          <Ionicons
            name="information-circle"
            size={18}
            color={Colors.textSecondary}
          />
          <Text style={styles.disclaimerText}>
            {t('checklist.footerDisclaimer')}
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
  headerSubtitle: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },

  // Scroll
  scroll: { flex: 1 },
  scrollContent: {
    padding: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xxl,
  },

  // Flow / phase chip intro card
  flowCard: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    ...Shadows.card,
  },
  flowHeading: {
    fontSize: FontSize.lg,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 2,
  },
  flowSubheading: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
  },
  phaseChipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  phaseChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: Spacing.sm,
    paddingHorizontal: 4,
    backgroundColor: Colors.primarySoft,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: Colors.border,
    marginHorizontal: -1,
  },
  phaseChipFirst: {
    borderLeftWidth: 1,
    borderTopLeftRadius: BorderRadius.md,
    borderBottomLeftRadius: BorderRadius.md,
    marginLeft: 0,
  },
  phaseChipLast: {
    borderRightWidth: 1,
    borderTopRightRadius: BorderRadius.md,
    borderBottomRightRadius: BorderRadius.md,
    marginRight: 0,
  },
  phaseChipText: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    color: Colors.primaryDark,
    fontVariant: ['tabular-nums'],
  },

  // Progress card
  progressCard: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
    ...Shadows.card,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  progressTitle: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.text,
  },
  progressSubtitle: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    marginTop: 2,
    maxWidth: 240,
  },
  progressRingOuter: {
    minWidth: 68,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  progressCount: {
    fontSize: FontSize.xl + 2,
    fontWeight: '800',
    color: Colors.primary,
    fontVariant: ['tabular-nums'],
  },
  progressCountSmall: {
    fontSize: FontSize.sm,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  progressBar: {
    height: 8,
    backgroundColor: Colors.divider,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },

  // Phase section
  phaseSection: {
    marginBottom: Spacing.lg,
  },
  phaseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.sm + 2,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  phaseHeaderIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  phaseHeaderText: {
    flex: 1,
  },
  phaseTitle: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.text,
  },
  phaseSubtitle: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  phaseHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  phaseCounterPill: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    color: Colors.primaryDark,
    backgroundColor: Colors.primarySoft,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: 10,
    overflow: 'hidden',
    fontVariant: ['tabular-nums'],
  },

  stepsList: {
    marginTop: Spacing.sm,
    gap: Spacing.sm,
  },

  // Phase-3 direct entry into the Prepare Documents screen
  phaseCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.primary,
  },
  phaseCtaText: {
    flex: 1,
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // Step card
  stepWrap: {},
  stepCard: {
    flexDirection: 'row',
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: Spacing.sm,
    ...Shadows.card,
  },
  stepCardDone: {
    opacity: 0.92,
  },
  stepLeftCol: {
    alignItems: 'center',
    gap: Spacing.xs + 2,
    paddingTop: 2,
  },
  checkboxPressable: {
    alignSelf: 'flex-start',
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: Colors.safe,
    borderColor: Colors.safe,
  },
  stepIndex: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  stepIndexDone: {
    color: Colors.safe,
  },

  stepBody: {
    flex: 1,
  },
  stepTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  stepTitle: {
    flex: 1,
    fontSize: FontSize.md,
    fontWeight: '600',
    color: Colors.text,
    lineHeight: 22,
  },
  stepTextDone: {
    textDecorationLine: 'line-through',
    color: Colors.textSecondary,
  },

  // Step expanded content
  quickSummary: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: Spacing.md,
    padding: Spacing.sm,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.primarySoft,
    borderWidth: 1,
    borderColor: `${Colors.primary}22`,
  },
  quickSummaryText: {
    flex: 1,
    fontSize: FontSize.sm,
    fontWeight: '600',
    lineHeight: 20,
    color: Colors.primaryDark,
  },
  description: {
    marginTop: Spacing.sm,
    padding: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: Colors.divider,
  },
  descriptionText: {
    fontSize: FontSize.sm,
    lineHeight: 22,
    color: Colors.text,
  },
  proTipsWrap: {
    marginTop: Spacing.sm,
    padding: Spacing.md,
    paddingBottom: Spacing.sm,
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.border,
  },
  proTipsHeading: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
  proTipRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: Spacing.sm,
  },
  proTipBullet: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.primary,
    marginTop: 10,
  },
  proTipText: {
    flex: 1,
    fontSize: FontSize.sm,
    lineHeight: 20,
    color: Colors.text,
  },

  // Agreement this checklist tracks
  agreementCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  agreementIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  agreementTextWrap: {
    flex: 1,
  },
  agreementLabel: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },
  agreementTitle: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.text,
  },
  agreementMeta: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
    marginTop: 2,
    lineHeight: 17,
  },
  agreementActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    marginBottom: Spacing.md,
  },
  agreementButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: Spacing.sm + 2,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.primarySoft,
  },
  agreementButtonPrimary: {
    backgroundColor: Colors.primary,
  },
  agreementButtonText: {
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: Colors.primary,
  },

  // Empty phase (Phase 6) placeholder
  comingSoon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.primarySoft,
  },
  comingSoonText: {
    flex: 1,
    fontSize: FontSize.sm,
    lineHeight: 20,
    color: Colors.text,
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
});
