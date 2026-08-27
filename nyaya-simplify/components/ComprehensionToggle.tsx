// ---------------------------------------------------------------------------
// ComprehensionToggle — Teen / Adult / Senior segmented control.
// better-ui: animate transform (translateX) for the sliding pill, never
// width/height. Active state is also carried by color + weight, so motion is
// never the only signal.
// ---------------------------------------------------------------------------
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { BorderRadius, Colors, Duration, FontSize } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import type { ComprehensionLevel } from '@/types';

const ORDER: ComprehensionLevel[] = ['teen', 'adult', 'senior'];
const LABELS: Record<ComprehensionLevel, string> = {
  teen: 'Teen',
  adult: 'Adult',
  senior: 'Senior',
};

interface ComprehensionToggleProps {
  value: ComprehensionLevel;
  onChange: (level: ComprehensionLevel) => void;
}

export function ComprehensionToggle({ value, onChange }: ComprehensionToggleProps) {
  const [trackWidth, setTrackWidth] = useState(0);
  const index = Math.max(0, ORDER.indexOf(value));
  const anim = useRef(new Animated.Value(index)).current;
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    Animated.timing(anim, {
      toValue: index,
      duration: reduceMotion ? 0 : Duration.base,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: false, // translateX in px derived from measured width
    }).start();
  }, [index, anim, reduceMotion]);

  const segment = trackWidth / ORDER.length;
  const translateX = anim.interpolate({
    inputRange: [0, 1, 2],
    outputRange: [0, segment, segment * 2],
  });

  return (
    <View style={styles.track}>
      <View
        style={styles.row}
        onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
      >
        {segment > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[styles.indicator, { width: segment, transform: [{ translateX }] }]}
          />
        )}
        {ORDER.map((level) => {
          const active = level === value;
          return (
            <Pressable
              key={level}
              onPress={() => onChange(level)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${LABELS[level]} reading level`}
              style={styles.segment}
            >
              <Text style={[styles.label, active && styles.labelActive]}>
                {LABELS[level]}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 4,
  },
  row: {
    flexDirection: 'row',
    position: 'relative',
  },
  indicator: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    backgroundColor: Colors.primarySoft,
    borderRadius: BorderRadius.sm,
  },
  segment: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: FontSize.sm,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  labelActive: {
    color: Colors.primary,
  },
});
