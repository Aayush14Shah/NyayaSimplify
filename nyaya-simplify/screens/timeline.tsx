// ---------------------------------------------------------------------------
// R14 — "Key Dates" (deadline engine).
//
// This is the first genuinely automated surface in the app: instead of asking
// the user to tick a box saying "remember to register", it computes the dates
// they would otherwise have to work out themselves, from the agreement's own
// figures plus one cited statutory rule:
//
//   • Registration window closes — execution + 4 months (Registration Act,
//     1908, s.23)
//   • Late-registration limit   — execution + 8 months, with fine (s.25)
//   • Notice deadline           — end date − notice period (contract)
//   • Agreement ends            — execution + term (contract)
//
// Nothing here is inferred from an LLM. If the inputs are unusable the screen
// says so rather than inventing a date.
// ---------------------------------------------------------------------------
import { useEffect, useMemo, useRef, useState } from 'react';
import {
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
import {
  BorderRadius,
  Colors,
  FontSize,
  Shadows,
  Spacing,
} from '@/constants/theme';
import { useAppContext } from '@/contexts/AppContext';
import { useTranslation } from '@/i18n';
import {
  computeKeyDates,
  diffDays,
  formatDisplayDate,
  todayISO,
} from '@/utils/deadlines';

type Tone = 'safe' | 'caution' | 'risky';

const TONE_COLORS: Record<Tone, { fg: string; bg: string }> = {
  safe: { fg: Colors.safe, bg: Colors.safeBackground },
  caution: { fg: Colors.caution, bg: Colors.cautionBackground },
  risky: { fg: Colors.risky, bg: Colors.riskyBackground },
};

const digitsOnly = (value: string) => value.replace(/[^0-9]/g, '');

export default function TimelineScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { currentDocument } = useAppContext();

  const [dateText, setDateText] = useState('');
  const [termText, setTermText] = useState('');
  const [noticeText, setNoticeText] = useState('1');
  const prefilled = useRef(false);

  // Seed from the scanned document once, then leave the fields to the user.
  useEffect(() => {
    if (prefilled.current) return;
    const scanDate = currentDocument?.scanDate?.slice(0, 10);
    if (scanDate) setDateText(scanDate);
    const duration = currentDocument?.extractedInfo?.duration;
    if (duration) setTermText(String(Math.round(duration)));
    prefilled.current = true;
  }, [currentDocument]);

  const termMonths = Number(digitsOnly(termText));
  const noticeMonths = Number(digitsOnly(noticeText));
  const today = useMemo(() => todayISO(), []);

  const keyDates = useMemo(
    () => computeKeyDates(dateText, termMonths, noticeMonths),
    [dateText, termMonths, noticeMonths],
  );

  /** Turn a target date into "{n} days left" / "overdue" / "due today". */
  const renderRemaining = (date: string) => {
    const days = diffDays(today, date);
    if (days === null) return null;

    let text: string;
    let tone: Tone;
    if (days < 0) {
      text = t('timeline.overdue', { days: -days });
      tone = 'risky';
    } else if (days === 0) {
      text = t('timeline.today');
      tone = 'caution';
    } else {
      text = t('timeline.daysLeft', { days });
      tone = days <= 30 ? 'caution' : 'safe';
    }

    return (
      <View style={[styles.badge, { backgroundColor: TONE_COLORS[tone].bg }]}>
        <Text style={[styles.badgeText, { color: TONE_COLORS[tone].fg }]}>
          {text}
        </Text>
      </View>
    );
  };

  const renderDateRow = (label: string, date: string, basis: string) => (
    <View key={label} style={styles.dateRow}>
      <View style={styles.dateRowHead}>
        <Text style={styles.dateRowLabel}>{label}</Text>
        {renderRemaining(date)}
      </View>
      <Text style={styles.dateValue}>{formatDisplayDate(date)}</Text>
      <Text style={styles.dateBasis}>{basis}</Text>
    </View>
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* ---- Header ---- */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={styles.iconButton}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
        >
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>{t('timeline.title')}</Text>
          <Text style={styles.headerSubtitle}>{t('timeline.subtitle')}</Text>
        </View>
        <View style={styles.iconButton} />
      </View>

      <View style={styles.journeyWrap}>
        <JourneyProgressBar />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ---- Inputs ---- */}
        <View style={styles.card}>
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>{t('timeline.agreementDate')}</Text>
            <TextInput
              style={styles.input}
              value={dateText}
              onChangeText={setDateText}
              placeholder="2026-08-24"
              placeholderTextColor={Colors.textLight}
              keyboardType="numbers-and-punctuation"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Text style={styles.fieldHint}>{t('timeline.agreementDateHint')}</Text>
          </View>

          <View style={styles.fieldRow}>
            <View style={[styles.field, styles.fieldHalf]}>
              <Text style={styles.fieldLabel}>{t('timeline.term')}</Text>
              <View style={styles.inputWithUnit}>
                <TextInput
                  style={[styles.input, styles.inputFlex]}
                  value={termText}
                  onChangeText={setTermText}
                  placeholder="11"
                  placeholderTextColor={Colors.textLight}
                  keyboardType="number-pad"
                />
                <Text style={styles.unit}>{t('timeline.monthsUnit')}</Text>
              </View>
            </View>

            <View style={[styles.field, styles.fieldHalf]}>
              <Text style={styles.fieldLabel}>{t('timeline.notice')}</Text>
              <View style={styles.inputWithUnit}>
                <TextInput
                  style={[styles.input, styles.inputFlex]}
                  value={noticeText}
                  onChangeText={setNoticeText}
                  placeholder="1"
                  placeholderTextColor={Colors.textLight}
                  keyboardType="number-pad"
                />
                <Text style={styles.unit}>{t('timeline.monthsUnit')}</Text>
              </View>
            </View>
          </View>
          <Text style={styles.fieldHint}>{t('timeline.noticeHint')}</Text>
        </View>

        {/* ---- Computed dates ---- */}
        {!keyDates ? (
          <View style={styles.emptyCard}>
            <Ionicons
              name="calendar-outline"
              size={22}
              color={Colors.textLight}
            />
            <Text style={styles.emptyText}>{t('timeline.empty')}</Text>
          </View>
        ) : (
          <View style={styles.card}>
            {renderDateRow(
              t('timeline.endDate'),
              keyDates.endDate,
              t('timeline.basisEnd'),
            )}

            {noticeMonths > 0 &&
              renderDateRow(
                t('timeline.noticeDeadline'),
                keyDates.noticeDeadline,
                t('timeline.basisNotice'),
              )}

            {keyDates.registrationRequired ? (
              <>
                {renderDateRow(
                  t('timeline.registrationDeadline'),
                  keyDates.registrationDeadline,
                  t('timeline.basisRegistration'),
                )}
                {renderDateRow(
                  t('timeline.graceDeadline'),
                  keyDates.graceDeadline,
                  t('timeline.basisRegistration'),
                )}
              </>
            ) : (
              <View style={styles.notRequired}>
                <Ionicons
                  name="information-circle-outline"
                  size={18}
                  color={Colors.textSecondary}
                />
                <Text style={styles.notRequiredText}>
                  {t('timeline.notRequired')}
                </Text>
              </View>
            )}
          </View>
        )}

        <Text style={styles.disclaimer}>{t('timeline.disclaimer')}</Text>
      </ScrollView>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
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
  },
  headerTitle: {
    fontSize: FontSize.lg,
    fontWeight: '700',
    color: Colors.text,
  },
  headerSubtitle: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
    marginTop: 1,
  },

  journeyWrap: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
  },

  content: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },

  // Cards
  card: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    ...Shadows.card,
  },

  // Inputs
  field: {
    marginBottom: Spacing.sm,
  },
  fieldRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  fieldHalf: {
    flex: 1,
  },
  fieldLabel: {
    fontSize: FontSize.sm,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  fieldHint: {
    fontSize: FontSize.xs,
    color: Colors.textLight,
    marginTop: Spacing.xs,
    lineHeight: 16,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
    fontSize: FontSize.md,
    color: Colors.text,
    backgroundColor: Colors.surface,
  },
  inputWithUnit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  inputFlex: {
    flex: 1,
  },
  unit: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
  },

  // Date rows
  dateRow: {
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  dateRowHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  dateRowLabel: {
    flex: 1,
    fontSize: FontSize.sm,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  dateValue: {
    fontSize: FontSize.xl,
    fontWeight: '700',
    color: Colors.text,
    marginTop: 2,
  },
  dateBasis: {
    fontSize: FontSize.xs,
    color: Colors.textLight,
    marginTop: 2,
    lineHeight: 16,
  },
  badge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
  },
  badgeText: {
    fontSize: FontSize.xs,
    fontWeight: '700',
  },

  // Empty / not-required
  emptyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    borderStyle: 'dashed',
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  emptyText: {
    flex: 1,
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  notRequired: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingTop: Spacing.sm,
  },
  notRequiredText: {
    flex: 1,
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
    lineHeight: 18,
  },

  disclaimer: {
    fontSize: FontSize.xs,
    color: Colors.textLight,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: Spacing.xs,
  },
});
