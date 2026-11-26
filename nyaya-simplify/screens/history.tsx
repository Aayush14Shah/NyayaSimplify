// ---------------------------------------------------------------------------
// R10 — History Screen
// "List of previously scanned documents with quick access back into Results"
// — Module Priority Guide §R10
//
// Privacy by design: the server forgets every agreement after analysis, so the
// history lives ONLY on this phone (services/historyStore.ts). The user can
// delete one entry or everything, or turn saving off in Settings.
// ---------------------------------------------------------------------------
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { JourneyProgressBar } from '@/components/JourneyProgressBar';
import { PressableScale } from '@/components/PressableScale';
import { Colors, FontSize, Spacing, BorderRadius } from '@/constants/theme';
import { useAppContext } from '@/contexts/AppContext';
import { useTranslation } from '@/i18n';
import { formatDate, type HistoryEntry } from '@/services/historyStore';

export default function HistoryScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const {
    history,
    historyLoaded,
    historyEnabled,
    openFromHistory,
    deleteFromHistory,
    clearHistory,
    journeyAgreement,
  } = useAppContext();
  const [openingId, setOpeningId] = useState<string | null>(null);

  const handleOpen = async (entry: HistoryEntry) => {
    if (openingId) return;
    setOpeningId(entry.id);
    const doc = await openFromHistory(entry.id);
    setOpeningId(null);
    if (doc) {
      router.push('/results');
    } else {
      // The saved copy is missing or unreadable — drop the stale row.
      deleteFromHistory(entry.id);
      Alert.alert(t('history.openErrorTitle'), t('history.openError'));
    }
  };

  const confirmDelete = (entry: HistoryEntry) => {
    Alert.alert(t('history.deleteTitle'), t('history.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('history.delete'),
        style: 'destructive',
        onPress: () => deleteFromHistory(entry.id),
      },
    ]);
  };

  const confirmDeleteAll = () => {
    Alert.alert(t('history.deleteAllTitle'), t('history.deleteAllBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('history.deleteAll'), style: 'destructive', onPress: clearHistory },
    ]);
  };

  const renderEntry = ({ item }: { item: HistoryEntry }) => (
    <PressableScale
      style={styles.card}
      onPress={() => handleOpen(item)}
      onLongPress={() => confirmDelete(item)}
      accessibilityRole="button"
      accessibilityLabel={item.title}
      accessibilityHint={t('history.openHint')}
    >
      <View style={styles.iconCircle}>
        {openingId === item.id ? (
          <ActivityIndicator size="small" color={Colors.primary} />
        ) : (
          <Ionicons name="document-text" size={24} color={Colors.primary} />
        )}
      </View>
      <View style={styles.cardContent}>
        <Text style={styles.title} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={styles.subtitle}>
          {t('history.meta', { date: formatDate(item.scanDate), count: item.clauseCount })}
        </Text>
        {(item.risky > 0 || item.caution > 0 || journeyAgreement?.id === item.id) && (
          <View style={styles.riskRow}>
            {journeyAgreement?.id === item.id && (
              <View style={[styles.riskPill, styles.trackingPill]}>
                <Text style={[styles.riskPillText, { color: Colors.primary }]}>
                  {t('history.trackingBadge')}
                </Text>
              </View>
            )}
            {item.risky > 0 && (
              <View style={[styles.riskPill, styles.riskPillRisky]}>
                <Text style={[styles.riskPillText, { color: Colors.risky }]}>
                  {t('history.risky', { count: item.risky })}
                </Text>
              </View>
            )}
            {item.caution > 0 && (
              <View style={[styles.riskPill, styles.riskPillCaution]}>
                <Text style={[styles.riskPillText, { color: Colors.caution }]}>
                  {t('history.caution', { count: item.caution })}
                </Text>
              </View>
            )}
          </View>
        )}
      </View>
      <PressableScale
        scaleTo={0.85}
        onPress={() => confirmDelete(item)}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        accessibilityRole="button"
        accessibilityLabel={t('history.delete')}
        style={styles.deleteButton}
      >
        <Ionicons name="trash-outline" size={20} color={Colors.textLight} />
      </PressableScale>
    </PressableScale>
  );

  const privacyNote = (
    <View style={styles.privacyNote}>
      <Ionicons name="lock-closed-outline" size={16} color={Colors.primary} />
      <Text style={styles.privacyText}>
        {historyEnabled ? t('history.privacyNote') : t('history.savingOff')}
      </Text>
    </View>
  );

  if (!historyLoaded) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator color={Colors.primary} />
      </View>
    );
  }

  if (history.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.journeyWrap}>
          <JourneyProgressBar />
        </View>
        <View style={styles.emptyContainer}>
          <Ionicons name="time-outline" size={64} color={Colors.border} />
          <Text style={styles.emptyTitle}>{t('history.emptyTitle')}</Text>
          <Text style={styles.emptyText}>
            {historyEnabled ? t('history.emptyText') : t('history.savingOff')}
          </Text>
          <PressableScale
            style={styles.emptyButton}
            onPress={() => router.push({ pathname: '/scan', params: { mode: 'document' } })}
          >
            <Ionicons name="scan-outline" size={18} color="#FFFFFF" />
            <Text style={styles.emptyButtonText}>{t('history.scanButton')}</Text>
          </PressableScale>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.journeyWrap}>
        <JourneyProgressBar />
      </View>
      <FlatList
        data={history}
        keyExtractor={(item) => item.id}
        renderItem={renderEntry}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View>
            {privacyNote}
            <View style={styles.listHeader}>
              <Text style={styles.countText}>
                {t('history.count', { count: history.length })}
              </Text>
              <PressableScale
                onPress={confirmDeleteAll}
                accessibilityRole="button"
                style={styles.deleteAllButton}
              >
                <Ionicons name="trash-outline" size={14} color={Colors.risky} />
                <Text style={styles.deleteAllText}>{t('history.deleteAll')}</Text>
              </PressableScale>
            </View>
          </View>
        }
      />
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
  center: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  list: {
    padding: Spacing.md,
    paddingTop: Spacing.sm,
  },
  journeyWrap: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
  },

  // Privacy note + list header
  privacyNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.sm + 2,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.primarySoft,
    marginBottom: Spacing.sm,
  },
  privacyText: {
    flex: 1,
    fontSize: FontSize.xs,
    lineHeight: 17,
    color: Colors.text,
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  countText: {
    fontSize: FontSize.sm,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  deleteAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: Spacing.sm,
  },
  deleteAllText: {
    fontSize: FontSize.sm,
    fontWeight: '600',
    color: Colors.risky,
  },

  // Document card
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
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  cardContent: {
    flex: 1,
  },
  title: {
    fontSize: FontSize.md,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: 2,
  },
  subtitle: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
  },
  riskRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  riskPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
  },
  riskPillRisky: {
    backgroundColor: Colors.riskyBackground,
  },
  riskPillCaution: {
    backgroundColor: Colors.cautionBackground,
  },
  trackingPill: {
    backgroundColor: Colors.primarySoft,
  },
  riskPillText: {
    fontSize: FontSize.xs,
    fontWeight: '600',
  },
  deleteButton: {
    padding: Spacing.xs,
    marginLeft: Spacing.sm,
  },

  // Empty state
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  emptyTitle: {
    fontSize: FontSize.lg,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginTop: Spacing.md,
  },
  emptyText: {
    fontSize: FontSize.sm,
    color: Colors.textLight,
    textAlign: 'center',
    marginTop: Spacing.sm,
    lineHeight: 20,
  },
  emptyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm + 4,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.primary,
  },
  emptyButtonText: {
    color: '#FFFFFF',
    fontSize: FontSize.md,
    fontWeight: '700',
  },
});
