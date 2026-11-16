// ---------------------------------------------------------------------------
// ReadingLevelBadge — read-only display of the user's current comprehension
// level. The level is changed only in Settings; everywhere else it is shown,
// never toggled.
// ---------------------------------------------------------------------------
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Colors, COMPREHENSION_META, FontSize, Spacing, BorderRadius } from '@/constants/theme';
import { useAppContext } from '@/contexts/AppContext';

interface ReadingLevelBadgeProps {
  style?: StyleProp<ViewStyle>;
}

export function ReadingLevelBadge({ style }: ReadingLevelBadgeProps) {
  const { comprehensionLevel } = useAppContext();
  const meta = COMPREHENSION_META[comprehensionLevel];

  return (
    <View
      style={[styles.wrap, style]}
      accessibilityRole="text"
      accessibilityLabel={`Reading level: ${meta.label}. ${meta.description}. Change it in Settings.`}
    >
      <Ionicons name="reader-outline" size={16} color={Colors.textSecondary} />
      <View style={styles.textWrap}>
        <Text style={styles.label}>Reading level</Text>
        <Text style={styles.description} numberOfLines={1}>
          {meta.description}
        </Text>
      </View>
      <View style={styles.pill}>
        <Text style={styles.pillText}>{meta.label}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  textWrap: {
    flex: 1,
  },
  label: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: Colors.textSecondary,
  },
  description: {
    fontSize: FontSize.sm,
    color: Colors.text,
    marginTop: 1,
  },
  pill: {
    backgroundColor: Colors.primarySoft,
    borderRadius: BorderRadius.full,
    paddingVertical: 3,
    paddingHorizontal: Spacing.sm + 2,
  },
  pillText: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    color: Colors.primaryDark,
  },
});
