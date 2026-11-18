// ---------------------------------------------------------------------------
// R13 — Settings Screen (placeholder, needed for tab navigation)
// "Default comprehension level, disclaimer/about, feedback"
// — Module Priority Guide §R13
// ---------------------------------------------------------------------------
import {
  Alert,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { JourneyProgressBar } from '@/components/JourneyProgressBar';
import { Colors, FontSize, Spacing, BorderRadius } from '@/constants/theme';
import { useAppContext } from '@/contexts/AppContext';
import { useTranslation } from '@/i18n';
import { LOCALES, type TranslationKey } from '@/i18n/translations';
import type { ComprehensionLevel } from '@/types';

const LEVEL_ORDER: ComprehensionLevel[] = ['teen', 'adult', 'senior'];

const LEVEL_LABEL: Record<ComprehensionLevel, TranslationKey> = {
  teen: 'level.teen.label',
  adult: 'level.adult.label',
  senior: 'level.senior.label',
};

const LEVEL_DESC: Record<ComprehensionLevel, TranslationKey> = {
  teen: 'level.teen.desc',
  adult: 'level.adult.desc',
  senior: 'level.senior.desc',
};

export default function SettingsScreen() {
  const {
    comprehensionLevel,
    setComprehensionLevel,
    history,
    historyEnabled,
    setHistoryEnabled,
    clearHistory,
  } = useAppContext();

  const confirmClearHistory = () => {
    Alert.alert(t('history.deleteAllTitle'), t('history.deleteAllBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('history.deleteAll'), style: 'destructive', onPress: clearHistory },
    ]);
  };
  const { t, locale, setLocale } = useTranslation();

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* ---- R8 live journey bar ---- */}
      <JourneyProgressBar style={styles.journeySpacing} />

      {/* ---- Language ---- */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t('settings.language')}</Text>
        <Text style={styles.sectionSubtitle}>{t('settings.languageSub')}</Text>

        {LOCALES.map((option) => {
          const active = locale === option.code;
          return (
            <TouchableOpacity
              key={option.code}
              style={[styles.optionRow, active && styles.optionRowActive]}
              activeOpacity={0.7}
              onPress={() => setLocale(option.code)}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
            >
              <View style={[styles.radio, active && styles.radioActive]}>
                {active && <View style={styles.radioDot} />}
              </View>
              <View style={styles.optionContent}>
                <Text style={styles.optionLabel}>{option.native}</Text>
                <Text style={styles.optionDesc}>{option.english}</Text>
              </View>
            </TouchableOpacity>
          );
        })}

        <Text style={styles.languageNote}>{t('settings.languageNote')}</Text>
      </View>

      {/* ---- Reading level ---- */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t('settings.readingLevel')}</Text>
        <Text style={styles.sectionSubtitle}>
          {t('settings.readingLevelSub')}
        </Text>

        {LEVEL_ORDER.map((value) => {
          const active = comprehensionLevel === value;
          return (
            <TouchableOpacity
              key={value}
              style={[styles.optionRow, active && styles.optionRowActive]}
              activeOpacity={0.7}
              onPress={() => setComprehensionLevel(value)}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
            >
              <View style={[styles.radio, active && styles.radioActive]}>
                {active && <View style={styles.radioDot} />}
              </View>
              <View style={styles.optionContent}>
                <Text style={styles.optionLabel}>{t(LEVEL_LABEL[value])}</Text>
                <Text style={styles.optionDesc}>{t(LEVEL_DESC[value])}</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* ---- R10 Privacy & history (saved on this phone only) ---- */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t('settings.privacy')}</Text>
        <Text style={styles.sectionSubtitle}>{t('settings.privacySub')}</Text>

        <View style={styles.switchRow}>
          <View style={styles.optionContent}>
            <Text style={styles.optionLabel}>{t('settings.saveHistory')}</Text>
            <Text style={styles.optionDesc}>{t('settings.saveHistoryDesc')}</Text>
          </View>
          <Switch
            value={historyEnabled}
            onValueChange={setHistoryEnabled}
            trackColor={{ false: Colors.border, true: Colors.primaryLight }}
            thumbColor={historyEnabled ? Colors.primary : '#FFFFFF'}
            accessibilityLabel={t('settings.saveHistory')}
          />
        </View>

        <TouchableOpacity
          style={[styles.clearHistoryButton, history.length === 0 && styles.disabled]}
          activeOpacity={0.7}
          disabled={history.length === 0}
          onPress={confirmClearHistory}
        >
          <Ionicons name="trash-outline" size={18} color={Colors.risky} />
          <Text style={styles.clearHistoryText}>
            {t('settings.deleteHistory', { count: history.length })}
          </Text>
        </TouchableOpacity>
      </View>

      {/* ---- About ---- */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t('settings.about')}</Text>
        <View style={styles.infoCard}>
          <Text style={styles.infoText}>{t('settings.aboutBody')}</Text>
          <Text style={styles.infoVersion}>{t('settings.version')}</Text>
        </View>
      </View>

      {/* ---- Disclaimer ---- */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t('settings.disclaimer')}</Text>
        <View style={styles.infoCard}>
          <Text style={styles.infoText}>{t('settings.disclaimerBody')}</Text>
        </View>
      </View>

      {/* ---- Feedback ---- */}
      <View style={styles.section}>
        <TouchableOpacity style={styles.feedbackButton} activeOpacity={0.7}>
          <Ionicons name="mail-outline" size={20} color={Colors.primary} />
          <Text style={styles.feedbackText}>{t('settings.feedback')}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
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
  content: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },

  // R8 live journey bar
  journeySpacing: {
    marginBottom: Spacing.lg,
  },

  // Section
  section: {
    marginBottom: Spacing.lg,
  },
  sectionTitle: {
    fontSize: FontSize.lg,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  sectionSubtitle: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
  },

  // Radio options
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: BorderRadius.sm,
    marginBottom: Spacing.sm,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  optionRowActive: {
    borderColor: Colors.primary,
    backgroundColor: '#E3F2FD',
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  radioActive: {
    borderColor: Colors.primary,
  },
  radioDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.primary,
  },
  optionContent: {
    flex: 1,
  },
  optionLabel: {
    fontSize: FontSize.md,
    fontWeight: '500',
    color: Colors.text,
  },
  optionDesc: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  languageNote: {
    fontSize: FontSize.xs,
    color: Colors.textLight,
    marginTop: Spacing.xs,
    lineHeight: 16,
  },

  // Info cards
  infoCard: {
    backgroundColor: Colors.surface,
    padding: Spacing.md,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  infoText: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    lineHeight: 22,
  },
  infoVersion: {
    fontSize: FontSize.xs,
    color: Colors.textLight,
    marginTop: Spacing.sm,
  },

  // Feedback
  feedbackButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.md,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.primary,
    gap: Spacing.sm,
  },
  feedbackText: {
    fontSize: FontSize.md,
    fontWeight: '500',
    color: Colors.primary,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  clearHistoryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.riskyBackground,
  },
  clearHistoryText: {
    fontSize: FontSize.md,
    fontWeight: '600',
    color: Colors.risky,
  },
  disabled: {
    opacity: 0.5,
  },
});
