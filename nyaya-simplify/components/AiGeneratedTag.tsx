// ---------------------------------------------------------------------------
// AiGeneratedTag — small neutral pill marking model-generated explanation text
// (risk reason / consequence). Distinct from the app-wide "AI-assisted, not
// legal advice" disclaimer shown per screen: this marks the specific fields
// that come straight out of the A7b generator, not the whole analysis.
// ---------------------------------------------------------------------------
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { BorderRadius, Colors, FontSize, Spacing } from '@/constants/theme';

interface AiGeneratedTagProps {
  style?: StyleProp<ViewStyle>;
}

export function AiGeneratedTag({ style }: AiGeneratedTagProps) {
  return (
    <View
      style={[styles.tag, style]}
      accessibilityLabel="AI generated explanation"
    >
      <Ionicons
        name="sparkles"
        size={11}
        color={Colors.textSecondary}
        accessibilityElementsHidden
      />
      <Text style={styles.label}>AI Generated</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.sm - 2,
  },
  label: {
    fontSize: FontSize.xs - 1,
    fontWeight: '600',
    letterSpacing: 0.3,
    color: Colors.textSecondary,
  },
});
