// ---------------------------------------------------------------------------
// Accessibility hook — respects the OS "reduce motion" setting.
// ui-ux-pro-max §Pro-Rules: "Reduced motion and dynamic text size are
// supported without layout breakage."
// ---------------------------------------------------------------------------
import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Returns true when the user has enabled reduced motion at the OS level. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let mounted = true;

    AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (mounted) setReduced(value);
    });

    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (value) => {
        if (mounted) setReduced(value);
      },
    );

    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  return reduced;
}
