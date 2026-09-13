// ---------------------------------------------------------------------------
// PressableScale — touch primitive with a subtle scale-on-press.
// better-ui §Scale on Press: 0.96 on click, always <= 0.96, instant-ish.
// ui-ux-pro-max RN stack: prefer Pressable over TouchableOpacity; feedback
// within 80–150ms via non-layout-shifting transforms.
// ---------------------------------------------------------------------------
import { useRef } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Duration } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/useReducedMotion';

interface PressableScaleProps
  extends Omit<PressableProps, 'style'> {
  /** Layout / visual style applied to the inner Pressable. */
  style?: StyleProp<ViewStyle>;
  /** Style applied to the animated wrapper. */
  wrapperStyle?: StyleProp<ViewStyle>;
  /** Pressed scale target (better-ui: 0.96). */
  scaleTo?: number;
  disabled?: boolean;
}

export function PressableScale({
  children,
  style,
  wrapperStyle,
  scaleTo = 0.96,
  disabled = false,
  onPressIn,
  onPressOut,
  ...rest
}: PressableScaleProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const reduceMotion = useReducedMotion();

  const handlePressIn = (event: GestureResponderEvent) => {
    if (!reduceMotion && !disabled) {
      Animated.timing(scale, {
        toValue: scaleTo,
        duration: Duration.press,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }).start();
    }
    onPressIn?.(event);
  };

  const handlePressOut = (event: GestureResponderEvent) => {
    if (!reduceMotion) {
      Animated.timing(scale, {
        toValue: 1,
        duration: Duration.press,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }).start();
    }
    onPressOut?.(event);
  };

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[{ transform: [{ scale }] }, wrapperStyle]}
    >
      <Pressable
        accessibilityRole="button"
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={disabled}
        style={style}
        {...rest}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}
