// ---------------------------------------------------------------------------
// R13 — Settings Screen (placeholder, needed for tab navigation)
// "Default comprehension level, disclaimer/about, feedback"
// — Module Priority Guide §R13
// ---------------------------------------------------------------------------
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { JourneyProgressBar } from '@/components/JourneyProgressBar';
import {
  Colors,
  COMPREHENSION_META,
  FontSize,
  Spacing,
  BorderRadius,
} from '@/constants/theme';
import { useAppContext } from '@/contexts/AppContext';
import type { ComprehensionLevel } from '@/types';

const LEVEL_ORDER: ComprehensionLevel[] = ['teen', 'adult', 'senior'];

export default function SettingsScreen() {
  const { comprehensionLevel, setComprehensionLevel } = useAppContext();

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* ---- R8 live journey bar ---- */}
      <JourneyProgressBar style={styles.journeySpacing} />

      {/* ---- Reading level ---- */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Reading level</Text>
        <Text style={styles.sectionSubtitle}>
          Choose how simplified the explanations are across the app
        </Text>

        {LEVEL_ORDER.map((value) => {
          const option = COMPREHENSION_META[value];
          const active = comprehensionLevel === value;
          return (
            <TouchableOpacity
              key={value}
              style={[styles.optionRow, active && styles.optionRowActive]}
              activeOpacity={0.7}
              onPress={() => setComprehensionLevel(value)}
            >
              <View style={[styles.radio, active && styles.radioActive]}>
                {active && <View style={styles.radioDot} />}
              </View>
              <View style={styles.optionContent}>
                <Text style={styles.optionLabel}>{option.label}</Text>
                <Text style={styles.optionDesc}>{option.description}</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* ---- About ---- */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>About NyayaSimplify</Text>
        <View style={styles.infoCard}>
          <Text style={styles.infoText}>
            NyayaSimplify helps tenants understand rental agreements by
            simplifying legal language, flagging risky clauses, and answering
            questions about your specific document.
          </Text>
          <Text style={styles.infoVersion}>Version 1.0.0</Text>
        </View>
      </View>

      {/* ---- Disclaimer ---- */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Disclaimer</Text>
        <View style={styles.infoCard}>
          <Text style={styles.infoText}>
            This application is developed as part of an MSc IT academic project.
            The analysis provided is AI-assisted and should not be considered
            professional legal advice. Always consult a qualified legal
            professional for important decisions.
          </Text>
        </View>
      </View>

      {/* ---- Feedback ---- */}
      <View style={styles.section}>
        <TouchableOpacity style={styles.feedbackButton} activeOpacity={0.7}>
          <Ionicons name="mail-outline" size={20} color={Colors.primary} />
          <Text style={styles.feedbackText}>Send Feedback</Text>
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
});
