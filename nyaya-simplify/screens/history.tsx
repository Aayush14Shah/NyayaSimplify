// ---------------------------------------------------------------------------
// R10 — History Screen (placeholder, needed for tab navigation)
// "List of previously scanned documents with quick access back into Results"
// — Module Priority Guide §R10
// ---------------------------------------------------------------------------
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  FlatList,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { JourneyProgressBar } from '@/components/JourneyProgressBar';
import { Colors, FontSize, Spacing, BorderRadius } from '@/constants/theme';
import { useAppContext } from '@/contexts/AppContext';
import { mockDocuments } from '@/mock/mockData';
import type { Document } from '@/types';

export default function HistoryScreen() {
  const router = useRouter();
  const { setCurrentDocument } = useAppContext();

  // Use mock data until the real backend is connected
  const documents = mockDocuments;

  const handlePress = (doc: Document) => {
    setCurrentDocument(doc);
    router.push('/results');
  };

  const renderDocument = ({ item }: { item: Document }) => (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.7}
      onPress={() => handlePress(item)}
    >
      <View style={styles.iconCircle}>
        <Ionicons name="document-text" size={24} color={Colors.primary} />
      </View>
      <View style={styles.cardContent}>
        <Text style={styles.title} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={styles.subtitle}>
          Scanned on {item.scanDate} &middot; {item.clauses.length} clauses
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={Colors.textLight} />
    </TouchableOpacity>
  );

  if (documents.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.journeyWrap}>
          <JourneyProgressBar />
        </View>
        <View style={styles.emptyContainer}>
          <Ionicons name="time-outline" size={64} color={Colors.border} />
          <Text style={styles.emptyTitle}>No documents yet</Text>
          <Text style={styles.emptyText}>
            Scan or upload a rental agreement to see it here
          </Text>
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
        data={documents}
        keyExtractor={(item) => item.id}
        renderItem={renderDocument}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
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
  list: {
    padding: Spacing.md,
    paddingTop: Spacing.sm,
  },
  journeyWrap: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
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
    backgroundColor: '#E3F2FD',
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
  },
});
