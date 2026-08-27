// ---------------------------------------------------------------------------
// RiskBadge — color-coded risk pill for a clause.
// ui-ux-pro-max: "Badges communicate state" + "don't encode status with color
// alone" — so every badge pairs its color with an icon AND a text label.
// ---------------------------------------------------------------------------
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { BorderRadius, FontSize, RISK_META } from '@/constants/theme';
import type { RiskLevel } from '@/types';

const ICONS: Record<RiskLevel, React.ComponentProps<typeof Ionicons>['name']> = {
  safe: 'checkmark-circle',
  caution: 'alert-circle',
  risky: 'warning',
};

interface RiskBadgeProps {
  level: RiskLevel;
  size?: 'sm' | 'md';
  showLabel?: boolean;
}

export function RiskBadge({ level, size = 'md', showLabel = true }: RiskBadgeProps) {
  const meta = RISK_META[level];
  const small = size === 'sm';

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: meta.background,
          borderColor: `${meta.color}33`,
        },
        small && styles.badgeSm,
      ]}
      accessibilityLabel={`${meta.label}: ${meta.summary}`}
    >
      <Ionicons
        name={ICONS[level]}
        size={small ? 13 : 15}
        color={meta.color}
        accessibilityElementsHidden
      />
      {showLabel && (
        <Text
          style={[
            styles.label,
            { color: meta.color },
            small && styles.labelSm,
          ]}
        >
          {meta.label}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  badgeSm: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    gap: 4,
  },
  label: {
    fontSize: FontSize.sm,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  labelSm: {
    fontSize: FontSize.xs,
  },
});
