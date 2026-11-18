// ---------------------------------------------------------------------------
// R8 / Phase 3 — "Prepare Documents" screen.
//
// Two honest, non-fake tools for the otherwise-offline Phase 3:
//   1. A stamp-duty ESTIMATOR driven by the statutory rule table in
//      constants/stampDutyRules.ts (Gujarat). Every figure carries its official
//      source; there is no stamp-duty API in India, so we compute + deep-link.
//   2. A DOCUMENT TRACKER. Ticking every required item of a Phase-3 step
//      auto-completes that step in the global journey checklist — the same
//      coverage pattern used for clause reading. Nothing is guessed.
// ---------------------------------------------------------------------------
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { JourneyProgressBar } from '@/components/JourneyProgressBar';
import { PressableScale } from '@/components/PressableScale';
import {
  BorderRadius,
  Colors,
  FontSize,
  Shadows,
  Spacing,
} from '@/constants/theme';
import {
  DOCUMENT_ITEMS,
  DOCUMENT_STEP_IDS,
  GUJARAT_ESTAMP_PORTAL,
  GUJARAT_LAW_SOURCE,
  type PropertyKind,
} from '@/constants/stampDutyRules';
import { estimateGujaratStampDuty, groupRupees } from '@/utils/stampDuty';
import { useAppContext } from '@/contexts/AppContext';
import { useTranslation } from '@/i18n';

/** Which required tracker items gate each Phase-3 step. Module-level so the
 *  roll-up effect never depends on changing state (avoids an update loop). */
const REQUIRED_BY_STEP: { stepId: string; itemIds: string[] }[] =
  DOCUMENT_STEP_IDS.map((stepId) => ({
    stepId,
    itemIds: DOCUMENT_ITEMS.filter((i) => i.stepId === stepId && !i.optional).map(
      (i) => i.id,
    ),
  }));

const PROPERTY_KINDS: {
  key: PropertyKind;
  label: string;
  hint: 'documents.residentialHint' | 'documents.commercialHint';
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: 'residential', label: 'Residential', hint: 'documents.residentialHint', icon: 'home-outline' },
  { key: 'commercial', label: 'Commercial', hint: 'documents.commercialHint', icon: 'business-outline' },
];

export default function DocumentsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const {
    journeyChecklist,
    completeJourneyStep,
    docTracker,
    toggleDocItem,
    currentDocument,
  } = useAppContext();

  // ---- Estimator inputs (prefilled from the scanned doc when available) ----
  const [propertyKind, setPropertyKind] = useState<PropertyKind>('residential');
  const [rentText, setRentText] = useState('');
  const [termText, setTermText] = useState('');
  const prefilled = useRef(false);

  useEffect(() => {
    if (prefilled.current) return;
    const info = currentDocument?.extractedInfo;
    if (info?.rentAmount) setRentText(String(Math.round(info.rentAmount)));
    if (info?.duration) setTermText(String(Math.round(info.duration)));
    prefilled.current = true;
  }, [currentDocument]);

  const monthlyRent = Number(rentText.replace(/[^0-9]/g, ''));
  const termMonths = Number(termText.replace(/[^0-9]/g, ''));
  const canEstimate = monthlyRent > 0 && termMonths > 0;

  const result = useMemo(
    () =>
      canEstimate
        ? estimateGujaratStampDuty({ propertyKind, monthlyRent, termMonths })
        : null,
    [canEstimate, propertyKind, monthlyRent, termMonths],
  );

  // ---- Roll-up: tick the Phase-3 step once its required items are in ------
  useEffect(() => {
    REQUIRED_BY_STEP.forEach(({ stepId, itemIds }) => {
      if (itemIds.length > 0 && itemIds.every((id) => docTracker[id])) {
        completeJourneyStep(stepId);
      }
    });
  }, [docTracker, completeJourneyStep]);

  const groups = useMemo(
    () =>
      DOCUMENT_STEP_IDS.map((stepId) => ({
        stepId,
        title:
          journeyChecklist.find((s) => s.id === stepId)?.title ??
          'checklist.stepFallback',
        items: DOCUMENT_ITEMS.filter((i) => i.stepId === stepId),
      })),
    [journeyChecklist],
  );

  const requiredItems = DOCUMENT_ITEMS.filter((i) => !i.optional);
  const readyCount = requiredItems.filter((i) => docTracker[i.id]).length;

  const openGarvi = () => {
    Linking.openURL(GUJARAT_ESTAMP_PORTAL.url).catch(() => {});
  };
  const openLawSource = () => {
    Linking.openURL(GUJARAT_LAW_SOURCE.url).catch(() => {});
  };

  const verified = result?.confidence === 'verified';

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* ---- Header ---- */}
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
          <Text style={styles.headerTitle}>Prepare Documents</Text>
          <Text style={styles.headerSubtitle}>Phase 3 — stamp, IDs, signatures</Text>
        </View>
        <View style={styles.iconButton} />
      </View>

      {/* ---- Live journey bar (pinned) ---- */}
      <View style={styles.journeyWrap}>
        <JourneyProgressBar />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ================= Stamp-duty estimator ================= */}
        <View style={styles.card}>
          <View style={styles.cardHead}>
            <View style={styles.cardHeadIcon}>
              <Ionicons
                name="calculator-outline"
                size={18}
                color={Colors.primary}
              />
            </View>
            <View style={styles.cardHeadText}>
              <Text style={styles.cardTitle}>Stamp-duty estimator</Text>
              <Text style={styles.cardSub}>
                Gujarat · lease / rental agreement
              </Text>
            </View>
          </View>

          {/* Property kind */}
          <Text style={styles.fieldLabel}>Property type</Text>
          <View style={styles.segment}>
            {PROPERTY_KINDS.map((k) => {
              const active = propertyKind === k.key;
              return (
                <PressableScale
                  key={k.key}
                  // flex must sit on the animated wrapper, or both options
                  // shrink to their text and run together on one line.
                  wrapperStyle={styles.segmentWrap}
                  style={[styles.segmentItem, active && styles.segmentItemActive]}
                  onPress={() => setPropertyKind(k.key)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`${k.label} property`}
                >
                  <View style={[styles.segmentIcon, active && styles.segmentIconActive]}>
                    <Ionicons
                      name={k.icon}
                      size={20}
                      color={active ? '#FFFFFF' : Colors.primary}
                    />
                  </View>
                  <Text
                    style={[
                      styles.segmentText,
                      active && styles.segmentTextActive,
                    ]}
                  >
                    {k.label}
                  </Text>
                  <Text style={styles.segmentHint} numberOfLines={1}>
                    {t(k.hint)}
                  </Text>
                  {active && (
                    <View style={styles.segmentCheck}>
                      <Ionicons name="checkmark-circle" size={18} color={Colors.primary} />
                    </View>
                  )}
                </PressableScale>
              );
            })}
          </View>

          {/* Inputs */}
          <View style={styles.inputRow}>
            <View style={styles.inputCol}>
              <Text style={styles.fieldLabel}>Monthly rent</Text>
              <View style={styles.inputWrap}>
                <Text style={styles.inputAffix}>₹</Text>
                <TextInput
                  value={rentText}
                  onChangeText={setRentText}
                  keyboardType="number-pad"
                  placeholder="15000"
                  placeholderTextColor={Colors.textLight}
                  style={styles.input}
                  accessibilityLabel="Monthly rent in rupees"
                />
              </View>
            </View>
            <View style={styles.inputCol}>
              <Text style={styles.fieldLabel}>Term (months)</Text>
              <View style={styles.inputWrap}>
                <TextInput
                  value={termText}
                  onChangeText={setTermText}
                  keyboardType="number-pad"
                  placeholder="11"
                  placeholderTextColor={Colors.textLight}
                  style={styles.input}
                  accessibilityLabel="Agreement term in months"
                />
                <Text style={styles.inputAffix}>mo</Text>
              </View>
            </View>
          </View>

          {/* Result */}
          {result ? (
            <View style={styles.resultBox}>
              <Text style={styles.resultTotalLabel}>Total payable</Text>
              <Text style={styles.resultTotal}>
                ₹{groupRupees(result.totalDuty)}
              </Text>

              <View style={styles.resultRow}>
                <Text style={styles.resultRowLabel}>Basic duty</Text>
                <Text style={styles.resultRowValue}>
                  ₹{groupRupees(result.basicDuty)}
                </Text>
              </View>
              <View style={styles.resultRow}>
                <Text style={styles.resultRowLabel}>
                  Additional duty (40% · s.3A)
                </Text>
                <Text style={styles.resultRowValue}>
                  ₹{groupRupees(result.additionalDuty)}
                </Text>
              </View>

              {/* ---- Why this number: the actual working, in plain steps ---- */}
              <View style={styles.calcBox}>
                <View style={styles.calcHead}>
                  <Ionicons
                    name="calculator-outline"
                    size={14}
                    color={Colors.primaryDark}
                  />
                  <Text style={styles.calcHeading}>
                    How we got ₹{groupRupees(result.totalDuty)}
                  </Text>
                </View>

                <View style={styles.calcStep}>
                  <Text style={styles.calcStepNo}>1</Text>
                  <Text style={styles.calcStepText}>
                    The agreement runs {termMonths} month
                    {termMonths === 1 ? '' : 's'}, so it falls in the{' '}
                    <Text style={styles.calcStrong}>“{result.slabLabel}”</Text>{' '}
                    slab.
                  </Text>
                </View>

                {result.isFlat ? (
                  <View style={[styles.calcStep, styles.calcStepFlag]}>
                    <Text style={styles.calcStepNo}>2</Text>
                    <Text style={styles.calcStepText}>
                      This slab is a{' '}
                      <Text style={styles.calcStrong}>flat fee</Text>, so the
                      duty does not depend on your rent — ₹
                      {groupRupees(result.basicDuty)} is payable whatever the
                      rent is. Type ₹8,000 or ₹80,000, the figure is the same.
                      Rent only starts to matter once the term crosses 12
                      months.
                    </Text>
                  </View>
                ) : (
                  <>
                    <View style={styles.calcStep}>
                      <Text style={styles.calcStepNo}>2</Text>
                      <Text style={styles.calcStepText}>
                        Average annual rent = ₹{groupRupees(monthlyRent)} × 12 ={' '}
                        <Text style={styles.calcStrong}>
                          ₹{groupRupees(result.averageAnnualRent)}
                        </Text>
                      </Text>
                    </View>
                    <View style={styles.calcStep}>
                      <Text style={styles.calcStepNo}>3</Text>
                      <Text style={styles.calcStepText}>
                        Apply the {Math.round((result.rate ?? 0) * 100)}% slab
                        rate = ₹{groupRupees(result.rateDuty ?? 0)}
                        {result.floorApplied
                          ? `, but the slab minimum is ₹${groupRupees(
                              result.floor ?? 0,
                            )} — the higher figure applies.`
                          : '.'}
                      </Text>
                    </View>
                  </>
                )}

                <View style={styles.calcStep}>
                  <Text style={styles.calcStepNo}>{result.isFlat ? 3 : 4}</Text>
                  <Text style={styles.calcStepText}>
                    <Text style={styles.calcStrong}>Basic duty</Text> = ₹
                    {groupRupees(result.basicDuty)}
                  </Text>
                </View>

                <View style={styles.calcStep}>
                  <Text style={styles.calcStepNo}>{result.isFlat ? 4 : 5}</Text>
                  <Text style={styles.calcStepText}>
                    <Text style={styles.calcStrong}>Additional duty</Text> = 40%
                    of ₹{groupRupees(result.basicDuty)} = ₹
                    {groupRupees(result.additionalDuty)}{' '}
                    <Text style={styles.calcNote}>(s.3A)</Text>
                  </Text>
                </View>

                <View style={[styles.calcStep, styles.calcStepTotal]}>
                  <Text style={styles.calcStepNo}>{result.isFlat ? 5 : 6}</Text>
                  <Text style={styles.calcStepText}>
                    <Text style={styles.calcStrong}>Total</Text> = ₹
                    {groupRupees(result.basicDuty)} + ₹
                    {groupRupees(result.additionalDuty)} ={' '}
                    <Text style={styles.calcStrong}>
                      ₹{groupRupees(result.totalDuty)}
                    </Text>
                  </Text>
                </View>

                <Text style={styles.calcSource}>Basis: {result.basis}</Text>
              </View>

              <View
                style={[
                  styles.confidence,
                  verified ? styles.confidenceOk : styles.confidenceWarn,
                ]}
              >
                <Ionicons
                  name={verified ? 'shield-checkmark' : 'alert-circle-outline'}
                  size={14}
                  color={verified ? Colors.safe : Colors.caution}
                />
                <Text
                  style={[
                    styles.confidenceText,
                    { color: verified ? Colors.safe : Colors.caution },
                  ]}
                >
                  {verified
                    ? 'Confirmed against the official e-stamp schedule'
                    : 'Indicative — confirm the exact amount on GARVI'}
                </Text>
              </View>
            </View>
          ) : (
            <View style={styles.resultEmpty}>
              <Ionicons
                name="information-circle-outline"
                size={18}
                color={Colors.textSecondary}
              />
              <Text style={styles.resultEmptyText}>
                Enter the monthly rent and the agreement term to see the
                estimated e-stamp value.
              </Text>
            </View>
          )}

          {/* Pay on GARVI */}
          <PressableScale
            style={styles.garviButton}
            onPress={openGarvi}
            accessibilityRole="button"
            accessibilityLabel={`Buy the e-stamp on ${GUJARAT_ESTAMP_PORTAL.label}`}
          >
            <Ionicons name="open-outline" size={16} color="#FFFFFF" />
            <Text style={styles.garviButtonText}>
              Buy e-stamp on {GUJARAT_ESTAMP_PORTAL.label}
            </Text>
            <Ionicons name="chevron-forward" size={16} color="#FFFFFF" />
          </PressableScale>

          <Pressable
            onPress={openLawSource}
            style={styles.lawLink}
            accessibilityRole="link"
            accessibilityLabel={`Open source: ${GUJARAT_LAW_SOURCE.label}`}
          >
            <Ionicons
              name="document-text-outline"
              size={13}
              color={Colors.textSecondary}
            />
            <Text style={styles.lawLinkText}>
              Source: {GUJARAT_LAW_SOURCE.label}
            </Text>
          </Pressable>
        </View>

        {/* ================= Document tracker ================= */}
        <View style={styles.trackerHead}>
          <Text style={styles.sectionTitle}>Document tracker</Text>
          <Text style={styles.trackerCount}>
            {readyCount} of {requiredItems.length} ready
          </Text>
        </View>

        {groups.map((group) => {
          const items = group.items;
          const done = items.filter((i) => docTracker[i.id]).length;
          const complete = done === items.length;
          return (
            <View key={group.stepId} style={styles.stepCard}>
              <View style={styles.stepHead}>
                <View
                  style={[
                    styles.stepBadge,
                    complete && styles.stepBadgeDone,
                  ]}
                >
                  <Ionicons
                    name={complete ? 'checkmark' : 'document-text-outline'}
                    size={14}
                    color={complete ? '#FFFFFF' : Colors.primary}
                  />
                </View>
                <Text style={styles.stepTitle}>{t(group.title)}</Text>
                <Text
                  style={[
                    styles.stepCounter,
                    complete && styles.stepCounterDone,
                  ]}
                >
                  {done}/{items.length}
                </Text>
              </View>

              {items.map((item) => {
                const checked = !!docTracker[item.id];
                return (
                  <PressableScale
                    key={item.id}
                    scaleTo={0.98}
                    style={styles.itemRow}
                    onPress={() => toggleDocItem(item.id)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked }}
                    accessibilityLabel={`${item.label}. Mark as ${
                      checked ? 'not ready' : 'ready'
                    }.`}
                  >
                    <View
                      style={[styles.checkbox, checked && styles.checkboxChecked]}
                    >
                      {checked && (
                        <Ionicons
                          name="checkmark"
                          size={14}
                          color="#FFFFFF"
                          accessibilityElementsHidden
                        />
                      )}
                    </View>
                    <View style={styles.itemBody}>
                      <Text
                        style={[styles.itemLabel, checked && styles.itemLabelDone]}
                      >
                        {item.label}
                        {item.optional ? (
                          <Text style={styles.itemOptional}> (optional)</Text>
                        ) : null}
                      </Text>
                      <Text style={styles.itemHint}>{item.hint}</Text>
                    </View>
                  </PressableScale>
                );
              })}
            </View>
          );
        })}

        {/* ---- Disclaimer ---- */}
        <View style={styles.disclaimer}>
          <Ionicons
            name="information-circle"
            size={18}
            color={Colors.textSecondary}
            accessibilityElementsHidden
          />
          <Text style={styles.disclaimerText}>
            The estimate applies the Gujarat Stamp Act rates to the rent and term
            you enter; it is guidance, not a demand notice. State rules and
            exemptions change — confirm the final amount and pay only on the
            official GARVI portal.
          </Text>
        </View>
      </ScrollView>

      {/* ---- Footer: Next → Phase 4 "Register & Verify" ---- */}
      <View
        style={[styles.footer, { paddingBottom: insets.bottom + Spacing.sm }]}
      >
        <PressableScale
          style={styles.nextButton}
          onPress={() => router.push('/register')}
          accessibilityRole="button"
          accessibilityLabel="Next — go to Register and Verify"
        >
          <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
          <Text style={styles.nextButtonText}>Next</Text>
        </PressableScale>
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

  journeyWrap: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.sm,
  },

  scroll: { flex: 1 },
  scrollContent: {
    padding: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xxl,
  },

  // Generic card
  card: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
    ...Shadows.card,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  cardHeadIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardHeadText: { flex: 1 },
  cardTitle: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.text,
  },
  cardSub: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },

  // Segmented control
  fieldLabel: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginBottom: 6,
  },
  segment: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  segmentWrap: {
    flex: 1,
  },
  segmentItem: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  segmentItemActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primarySoft,
  },
  segmentIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primarySoft,
    marginBottom: 6,
  },
  segmentIconActive: {
    backgroundColor: Colors.primary,
  },
  segmentText: {
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: Colors.text,
  },
  segmentTextActive: {
    color: Colors.primaryDark,
  },
  segmentHint: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  segmentCheck: {
    position: 'absolute',
    top: 6,
    right: 6,
  },

  // Inputs
  inputRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  inputCol: { flex: 1 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.sm,
    backgroundColor: Colors.surface,
  },
  inputAffix: {
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  input: {
    flex: 1,
    paddingVertical: Spacing.sm + 2,
    fontSize: FontSize.md,
    fontWeight: '600',
    color: Colors.text,
  },

  // Result
  resultBox: {
    backgroundColor: Colors.primarySoft,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: `${Colors.primary}22`,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  resultTotalLabel: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: Colors.primaryDark,
  },
  resultTotal: {
    fontSize: FontSize.xxl,
    fontWeight: '800',
    color: Colors.primaryDark,
    marginTop: 2,
    marginBottom: Spacing.sm,
    fontVariant: ['tabular-nums'],
  },
  resultRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  resultRowLabel: {
    fontSize: FontSize.sm,
    color: Colors.text,
  },
  resultRowValue: {
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: Colors.text,
    fontVariant: ['tabular-nums'],
  },
  // "How we got this" working
  calcBox: {
    marginTop: Spacing.sm,
    padding: Spacing.sm + 2,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: `${Colors.primary}22`,
  },
  calcHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: Spacing.sm,
  },
  calcHeading: {
    fontSize: FontSize.xs,
    fontWeight: '800',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    color: Colors.primaryDark,
  },
  calcStep: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    paddingVertical: 4,
  },
  calcStepFlag: {
    backgroundColor: Colors.cautionBackground,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    marginVertical: 4,
  },
  calcStepTotal: {
    marginTop: 4,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  calcStepNo: {
    width: 18,
    fontSize: FontSize.xs,
    fontWeight: '800',
    color: Colors.primary,
    textAlign: 'center',
    marginTop: 2,
  },
  calcStepText: {
    flex: 1,
    fontSize: FontSize.xs,
    lineHeight: 18,
    color: Colors.text,
  },
  calcStrong: {
    fontWeight: '800',
    color: Colors.primaryDark,
    fontVariant: ['tabular-nums'],
  },
  calcNote: {
    color: Colors.textSecondary,
  },
  calcSource: {
    marginTop: Spacing.sm,
    fontSize: 11,
    lineHeight: 15,
    color: Colors.textSecondary,
    fontStyle: 'italic',
  },
  confidence: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: Spacing.sm,
    padding: Spacing.sm,
    borderRadius: BorderRadius.sm,
  },
  confidenceOk: {
    backgroundColor: Colors.safeBackground,
  },
  confidenceWarn: {
    backgroundColor: Colors.cautionBackground,
  },
  confidenceText: {
    flex: 1,
    fontSize: FontSize.xs,
    fontWeight: '600',
    lineHeight: 16,
  },
  resultEmpty: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  resultEmptyText: {
    flex: 1,
    fontSize: FontSize.sm,
    lineHeight: 20,
    color: Colors.textSecondary,
  },

  garviButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md - 2,
  },
  garviButtonText: {
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  lawLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: Spacing.sm,
  },
  lawLinkText: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
    textDecorationLine: 'underline',
  },

  // Tracker
  trackerHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    fontSize: FontSize.lg,
    fontWeight: '700',
    color: Colors.text,
  },
  trackerCount: {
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
  stepCard: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    ...Shadows.card,
  },
  stepHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  stepBadge: {
    width: 24,
    height: 24,
    borderRadius: 7,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBadgeDone: {
    backgroundColor: Colors.safe,
  },
  stepTitle: {
    flex: 1,
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: Colors.text,
    lineHeight: 20,
  },
  stepCounter: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  stepCounterDone: {
    color: Colors.safe,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxChecked: {
    backgroundColor: Colors.safe,
    borderColor: Colors.safe,
  },
  itemBody: { flex: 1 },
  itemLabel: {
    fontSize: FontSize.sm,
    fontWeight: '600',
    color: Colors.text,
    lineHeight: 20,
  },
  itemLabelDone: {
    color: Colors.textSecondary,
  },
  itemOptional: {
    fontSize: FontSize.xs,
    fontWeight: '600',
    color: Colors.textLight,
  },
  itemHint: {
    fontSize: FontSize.xs,
    lineHeight: 16,
    color: Colors.textSecondary,
    marginTop: 2,
  },

  // Disclaimer
  disclaimer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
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
  nextButtonText: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
