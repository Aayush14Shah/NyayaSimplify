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
  generateProcessChecklist,
  groupByPhase,
  PHASES,
  type PhaseGroup,
  type ProcessStep,
} from '@/constants/checklistRules';
import { useAppContext } from '@/contexts/AppContext';

type ExpandedState = Record<string, boolean>;
type PhasesCollapsed = Record<string, boolean>;

export default function ChecklistScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    currentDocument,
    updateChecklistItem,
    setDocumentChecklist,
  } = useAppContext();

  const doc = currentDocument;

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

  // ---- Derive the checklist. If doc already has one, use it; otherwise
  //      seed the static process checklist. --------------------------------------------------------------
  const processSteps: ProcessStep[] = useMemo(() => {
    if (doc?.checklist && doc.checklist.length > 0) {
      // Doc already has checklist stored (possibly a legacy non-process one).
      // Cast is acceptable: the UI only uses {id,title,description,completed}
      // at minimum, plus process-only fields (quickSummary, proTips, phaseId)
      // which are all optional/guarded on this screen.
      return doc.checklist as unknown as ProcessStep[];
    }
    // New document — build the process-based checklist fresh from rules.
    const fresh = generateProcessChecklist();
    if (doc?.id) setDocumentChecklist(doc.id, fresh);
    return fresh;
  }, [doc, setDocumentChecklist]);

  // ---- Fallback: if the doc has a checklist WITHOUT phaseId (e.g. legacy
  //      6-item rent checklist), group it under a single "All steps" phase.
  const groupedPhases: PhaseGroup[] = useMemo(() => {
    const hasAnyPhaseId = processSteps.some((s) => !!s.phaseId);
    if (hasAnyPhaseId) return groupByPhase(processSteps);
    return [
      {
        phase: {
          id: 'phase_legacy',
          title: 'All steps',
          subtitle: 'Steps imported from a previous checklist',
          icon: 'document-text-outline',
        },
        steps: processSteps,
      },
    ];
  }, [processSteps]);

  // ---- Counters for progress bar ------------------------------------------
  const totalCount = processSteps.length;
  const completedCount = processSteps.filter((s) => s.completed).length;
  const progressPct = totalCount === 0 ? 0 : (completedCount / totalCount) * 100;

  // ---- Handlers -----------------------------------------------------------
  const handleToggle = (stepId: string, checked: boolean) => {
    if (!doc) return;
    updateChecklistItem(doc.id, stepId, checked);
  };

  const resetChecklist = () => {
    if (!doc) return;
    const fresh = generateProcessChecklist();
    setDocumentChecklist(doc.id, fresh);
  };

  const openFinder = (mode: 'notary' | 'registrar' | 'police') => {
    // R11 will be the Notary/Registration/Police station finder screen.
    // For now, pass a route param so R11 can pre-select the category.
    router.push({
      pathname: '/finder' as any,
      params: { mode },
    });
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
            <Text style={styles.headerTitle}>Sign-Safe Checklist</Text>
          </View>
          <View style={styles.iconButton} />
        </View>
        <View style={styles.empty}>
          <Ionicons
            name="checkbox-outline"
            size={64}
            color={Colors.border}
          />
          <Text style={styles.emptyTitle}>No document selected</Text>
          <Text style={styles.emptyText}>
            Open a scanned agreement first. The checklist walks you from
            scanning to final registration, one step at a time.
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
          <Text style={styles.headerTitle}>Sign-Safe Checklist</Text>
          <Text style={styles.headerSubtitle}>
            From scan → sign → move-in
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
        {/* ---- Flow intro: 6 phase chips at top ---------------------------- */}
        <View style={styles.flowCard}>
          <Text style={styles.flowHeading}>
            The 6-phase rental process
          </Text>
          <Text style={styles.flowSubheading}>
            Complete them roughly in order. You can revisit any phase.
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
                    {done}/{steps.length}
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
              <Text style={styles.progressTitle}>Your progress</Text>
              <Text style={styles.progressSubtitle}>
                {progressPct >= 100
                  ? 'All done — you\'re ready to move in.'
                  : progressPct >= 50
                    ? 'Past the halfway mark. Keep going.'
                    : 'Start with the top phases and work down.'}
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
                accessibilityLabel={`${collapsed ? 'Expand' : 'Collapse'} phase ${group.phase.title}`}
              >
                <View style={styles.phaseHeaderIcon}>
                  <Ionicons
                    name={group.phase.icon}
                    size={20}
                    color={Colors.primary}
                  />
                </View>
                <View style={styles.phaseHeaderText}>
                  <Text style={styles.phaseTitle}>{group.phase.title}</Text>
                  <Text style={styles.phaseSubtitle}>
                    {group.phase.subtitle}
                  </Text>
                </View>
                <View style={styles.phaseHeaderRight}>
                  <Text style={styles.phaseCounterPill}>
                    {groupDone}/{groupTotal}
                  </Text>
                  <Ionicons
                    name={collapsed ? 'chevron-down' : 'chevron-up'}
                    size={18}
                    color={Colors.textSecondary}
                  />
                </View>
              </PressableScale>

              {!collapsed && (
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
                              onPress={() =>
                                handleToggle(step.id, !step.completed)
                              }
                              style={styles.checkboxPressable}
                              accessibilityRole="checkbox"
                              accessibilityState={{ checked: step.completed }}
                              accessibilityLabel={`${step.title}. Mark as ${step.completed ? 'not done' : 'done'}.`}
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
                              accessibilityLabel={`${stepOpen ? 'Hide' : 'Show'} details for step ${idx + 1} ${step.title}`}
                            >
                              <Text
                                style={[
                                  styles.stepTitle,
                                  step.completed && styles.stepTextDone,
                                ]}
                                numberOfLines={stepOpen ? 0 : 3}
                              >
                                {step.title}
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
                                  {step.quickSummary}
                                </Text>
                              </View>
                            )}

                            {stepOpen && (
                              <View style={styles.description}>
                                <Text style={styles.descriptionText}>
                                  {step.description}
                                </Text>
                              </View>
                            )}

                            {stepOpen && step.proTips && step.proTips.length > 0 && (
                              <View style={styles.proTipsWrap}>
                                <Text style={styles.proTipsHeading}>
                                  Pro tips
                                </Text>
                                {step.proTips.map((t, i) => (
                                  <View
                                    key={i}
                                    style={styles.proTipRow}
                                  >
                                    <View style={styles.proTipBullet} />
                                    <Text style={styles.proTipText}>{t}</Text>
                                  </View>
                                ))}
                              </View>
                            )}

                            {/* R11 finder CTA — only shown on the
                                Professional Help steps */}
                            {stepOpen && isFinderStep(step.id) && (
                              <View style={styles.finderCtaRow}>
                                <PressableScale
                                  style={styles.finderCtaButton}
                                  onPress={() =>
                                    openFinder(
                                      step.id === 'pro_notary'
                                        ? 'notary'
                                        : step.id === 'pro_registrar_map'
                                          ? 'registrar'
                                          : 'police',
                                    )
                                  }
                                >
                                  <Ionicons
                                    name="map-outline"
                                    size={16}
                                    color="#FFFFFF"
                                  />
                                  <Text style={styles.finderCtaText}>
                                    Find on map
                                  </Text>
                                </PressableScale>
                                <Text style={styles.finderCtaHint}>
                                  Opens near-by places via R11 (Places API)
                                </Text>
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
            Checklist is general guidance based on Indian rental-agreement best
            practices. Rules vary by state, city, and property type. Confirm
            jurisdiction-specific requirements with a licensed advocate or the
            local sub-registrar office for important decisions.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

function isFinderStep(id: string) {
  return id === 'pro_notary' || id === 'pro_registrar_map' || id === 'pro_police_station';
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

  // R11 finder CTA
  finderCtaRow: {
    marginTop: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  finderCtaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.primary,
  },
  finderCtaText: {
    color: '#FFFFFF',
    fontSize: FontSize.sm,
    fontWeight: '700',
  },
  finderCtaHint: {
    flex: 1,
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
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
