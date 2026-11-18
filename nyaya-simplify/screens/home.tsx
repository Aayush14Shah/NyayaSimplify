// ---------------------------------------------------------------------------
// R3 — Home Screen
// "App intro, disclaimer, entry points into Scan / Upload / History"
// — Module Priority Guide §R3
// ---------------------------------------------------------------------------
import { useRouter } from 'expo-router';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { JourneyProgressBar } from '@/components/JourneyProgressBar';
import { Colors, FontSize, Spacing, BorderRadius } from '@/constants/theme';
import { useStartNewAgreement } from '@/hooks/useStartNewAgreement';
import { useTranslation } from '@/i18n';

export default function HomeScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  // Warns first if the checklist is still tracking another agreement.
  const startNewAgreement = useStartNewAgreement();

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* ---- Header ---- */}
      <View style={styles.header}>
        <Text style={styles.appName}>NyayaSimplify</Text>
        <Text style={styles.tagline}>{t('home.tagline')}</Text>
      </View>

      {/* ---- R8 journey checklist progress (top of screen) ---- */}
      <JourneyProgressBar variant="hero" style={styles.journeySpacing} />

      {/* ---- Disclaimer Banner ---- */}
      <View style={styles.disclaimerBanner}>
        <Ionicons
          name="information-circle"
          size={20}
          color={Colors.primary}
        />
        <Text style={styles.disclaimerBannerText}>
          {t('home.disclaimerBanner')}
        </Text>
      </View>

      {/* ---- Action Cards ---- */}
      <View style={styles.cardsSection}>
        <Text style={styles.sectionTitle}>{t('home.getStarted')}</Text>

        <TouchableOpacity
          style={[styles.card, styles.scanCard]}
          activeOpacity={0.7}
          onPress={() => startNewAgreement('camera')}
        >
          <View style={[styles.iconCircle, { backgroundColor: '#E3F2FD' }]}>
            <Ionicons name="camera" size={28} color={Colors.primary} />
          </View>
          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>{t('home.scanTitle')}</Text>
            <Text style={styles.cardDescription}>{t('home.scanDesc')}</Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={20}
            color={Colors.textLight}
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.card, styles.uploadCard]}
          activeOpacity={0.7}
          onPress={() => startNewAgreement('document')}
        >
          <View style={[styles.iconCircle, { backgroundColor: '#FFF3E0' }]}>
            <Ionicons
              name="document-text"
              size={28}
              color="#E65100"
            />
          </View>
          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>{t('home.uploadTitle')}</Text>
            <Text style={styles.cardDescription}>{t('home.uploadDesc')}</Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={20}
            color={Colors.textLight}
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.card, styles.datesCard]}
          activeOpacity={0.7}
          onPress={() => router.push('/timeline' as any)}
        >
          <View style={[styles.iconCircle, { backgroundColor: '#EDE7F6' }]}>
            <Ionicons name="calendar" size={28} color="#4527A0" />
          </View>
          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>{t('home.datesTitle')}</Text>
            <Text style={styles.cardDescription}>{t('home.datesDesc')}</Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={20}
            color={Colors.textLight}
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.card, styles.historyCard]}
          activeOpacity={0.7}
          onPress={() => router.push('/history')}
        >
          <View style={[styles.iconCircle, { backgroundColor: '#E8F5E9' }]}>
            <Ionicons name="time" size={28} color="#2E7D32" />
          </View>
          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>{t('home.historyTitle')}</Text>
            <Text style={styles.cardDescription}>{t('home.historyDesc')}</Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={20}
            color={Colors.textLight}
          />
        </TouchableOpacity>
      </View>

      {/* ---- Bottom Disclaimer ---- */}
      <View style={styles.bottomDisclaimer}>
        <Text style={styles.bottomDisclaimerText}>
          {t('home.bottomDisclaimer')}
        </Text>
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
    paddingTop: Spacing.xxl,
  },

  // Header
  header: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  appName: {
    fontSize: FontSize.hero,
    fontWeight: '700',
    color: Colors.primaryDark,
    letterSpacing: -0.5,
  },
  tagline: {
    fontSize: FontSize.md,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
    textAlign: 'center',
  },

  // R8 journey progress card
  journeySpacing: {
    marginBottom: Spacing.lg,
  },

  // Disclaimer banner
  disclaimerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E3F2FD',
    padding: Spacing.md,
    borderRadius: BorderRadius.sm,
    marginBottom: Spacing.lg,
    gap: Spacing.sm,
  },
  disclaimerBannerText: {
    flex: 1,
    fontSize: FontSize.sm,
    color: Colors.primaryDark,
    lineHeight: 20,
  },

  // Cards section
  cardsSection: {
    marginBottom: Spacing.lg,
  },
  sectionTitle: {
    fontSize: FontSize.lg,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: Spacing.md,
  },

  // Card (shared)
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  cardContent: {
    flex: 1,
  },
  cardTitle: {
    fontSize: FontSize.md,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: 2,
  },
  cardDescription: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    lineHeight: 18,
  },

  scanCard: {
    borderLeftWidth: 3,
    borderLeftColor: Colors.primary,
  },
  uploadCard: {
    borderLeftWidth: 3,
    borderLeftColor: '#E65100',
  },
  datesCard: {
    borderLeftWidth: 3,
    borderLeftColor: '#4527A0',
  },
  historyCard: {
    borderLeftWidth: 3,
    borderLeftColor: '#2E7D32',
  },

  // Bottom disclaimer
  bottomDisclaimer: {
    marginTop: Spacing.lg,
    padding: Spacing.md,
    alignItems: 'center',
  },
  bottomDisclaimerText: {
    fontSize: FontSize.xs,
    color: Colors.textLight,
    textAlign: 'center',
    lineHeight: 18,
  },
});
