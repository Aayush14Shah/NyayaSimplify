// ---------------------------------------------------------------------------
// MockDataBadge — always-on overlay shown whenever the app is running against
// mock data (services/api.ts's USE_MOCKS) instead of the real backend. This is
// the *only* visible signal of that mode besides a console.log, so it must
// stay impossible to miss: fixed to the top of every screen, drawn above the
// navigation stack in app/_layout.tsx.
// ---------------------------------------------------------------------------
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { USE_MOCKS } from '@/services/api';
import { BorderRadius, Colors, FontSize, Spacing } from '@/constants/theme';

export function MockDataBadge() {
  const insets = useSafeAreaInsets();

  if (!USE_MOCKS) return null;

  return (
    <View
      style={[styles.badge, { top: insets.top + Spacing.xs }]}
      pointerEvents="none"
      accessibilityLabel="Running on mock data, not the real backend"
    >
      <Ionicons name="flask" size={12} color={Colors.caution} />
      <Text style={styles.label}>MOCK DATA</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    alignSelf: 'center',
    zIndex: 9999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 3,
    paddingHorizontal: 10,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.cautionBackground,
    borderWidth: 1,
    borderColor: Colors.caution,
  },
  label: {
    fontSize: FontSize.xs - 1,
    fontWeight: '700',
    letterSpacing: 0.4,
    color: Colors.caution,
  },
});
