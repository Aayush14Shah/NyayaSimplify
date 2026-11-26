// ---------------------------------------------------------------------------
// R5 — Processing / Loading Screen
// "Loading state shown while the backend runs OCR → classification → risk →
//  simplification." — Module Priority Guide §R5
//
// Drives a staged pipeline timeline while fetching results in parallel, then
// hands off to R6 (Results). Motion is transform/opacity only (GPU) and is
// skipped when the user has reduced-motion enabled.
// ---------------------------------------------------------------------------
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { PressableScale } from '@/components/PressableScale';
import {
  BorderRadius,
  Colors,
  Duration,
  FontSize,
  Shadows,
  Spacing,
} from '@/constants/theme';
import { useAppContext } from '@/contexts/AppContext';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { api } from '@/services/api';
import type { Document, ProcessingResult } from '@/types';

const STEPS = [
  { id: 'ocr', label: 'Reading text from your document' },
  { id: 'split', label: 'Splitting into individual clauses' },
  { id: 'classify', label: 'Classifying each clause type' },
  { id: 'risk', label: 'Assessing risk against rental norms' },
  { id: 'simplify', label: 'Rewriting in plain language' },
];
const TOTAL = STEPS.length;
const TICK_MS = 680;

type StepStatus = 'pending' | 'active' | 'done';

// ---------------------------------------------------------------------------
// A single row in the pipeline checklist.
// ---------------------------------------------------------------------------
function StepRow({
  label,
  status,
  index,
  reduceMotion,
}: {
  label: string;
  status: StepStatus;
  index: number;
  reduceMotion: boolean;
}) {
  const enter = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  const check = useRef(new Animated.Value(status === 'done' ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(enter, {
      toValue: 1,
      duration: reduceMotion ? 0 : Duration.base,
      delay: reduceMotion ? 0 : index * Duration.stagger,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [enter, index, reduceMotion]);

  useEffect(() => {
    if (status === 'done') {
      check.setValue(0.3);
      Animated.spring(check, {
        toValue: 1,
        friction: 6,
        useNativeDriver: true,
      }).start();
    }
  }, [check, status]);

  const active = status === 'active';
  const done = status === 'done';

  return (
    <Animated.View
      style={{
        opacity: enter,
        transform: [
          { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [reduceMotion ? 0 : 10, 0] }) },
        ],
      }}
    >
      <View style={styles.stepRow}>
        <View style={styles.stepIndicator}>
          {done ? (
            <Animated.View style={{ transform: [{ scale: check }], opacity: check }}>
              <Ionicons name="checkmark-circle" size={22} color={Colors.primary} />
            </Animated.View>
          ) : active ? (
            <ActivityIndicator size="small" color={Colors.primary} />
          ) : (
            <View style={styles.pendingDot} />
          )}
        </View>
        <Text
          style={[
            styles.stepLabel,
            active && styles.stepLabelActive,
            done && styles.stepLabelDone,
            !active && !done && styles.stepLabelPending,
          ]}
        >
          {label}
        </Text>
      </View>
    </Animated.View>
  );
}

// ---------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------
export default function ProcessingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { documentId } = useLocalSearchParams<{ documentId?: string }>();
  const { setCurrentDocument, saveToHistory, beginJourneyFor } = useAppContext();

  const [progress, setProgress] = useState(0); // completed steps (0..TOTAL)
  const [result, setResult] = useState<ProcessingResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const ring = useRef(new Animated.Value(0)).current;
  const breathe = useRef(new Animated.Value(0)).current;
  const bar = useRef(new Animated.Value(0)).current;
  const navigated = useRef(false);
  const reduceMotion = useReducedMotion();

  // ---- Fetch results once per attempt ----------------------------------
  useEffect(() => {
    let mounted = true;
    setResult(null);
    setError(null);
    setProgress(0);
    navigated.current = false;
    bar.setValue(0);

    api
      .getResults(documentId ?? 'doc-1')
      .then((data) => mounted && setResult(data))
      // Show the backend's own reason (e.g. "No readable text was found...",
      // "Tesseract is not installed") instead of a generic line, so an OCR or
      // segmentation failure is diagnosable straight from the phone.
      .catch((err: unknown) => {
        if (!mounted) return;
        setError(err instanceof Error ? err.message : 'We could not finish analyzing this document.');
      });

    return () => {
      mounted = false;
    };
  }, [documentId, attempt, bar]);

  // ---- Staged pipeline timeline ----------------------------------------
  useEffect(() => {
    if (error) return;
    const timer = setInterval(() => {
      setProgress((p) => (p >= TOTAL ? p : p + 1));
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [attempt, error]);

  // ---- Hand off to Results once both timeline and data are done ---------
  useEffect(() => {
    if (navigated.current) return;
    if (!result || progress < TOTAL) return;
    navigated.current = true;

    const doc: Document = {
      id: result.documentId,
      title: result.extractedInfo?.state
        ? `Rental Agreement — ${result.extractedInfo.state}`
        : 'Rental Agreement',
      scanDate: new Date().toISOString().slice(0, 10),
      clauses: result.clauses,
      checklist: result.checklist,
      extractedInfo: result.extractedInfo,
      ocrInfo: result.ocrInfo,
    };
    setCurrentDocument(doc);
    // R10 — keep the finished analysis on this phone only (History tab).
    saveToHistory(doc);
    // R8 — the scan/upload has genuinely finished: the checklist now tracks THIS
    // agreement (a different agreement starts fresh) and "Scan & Capture" is ticked.
    beginJourneyFor(doc);
    router.replace('/results');
  }, [result, progress, router, setCurrentDocument, saveToHistory, beginJourneyFor]);

  // ---- Animate progress bar + hero -------------------------------------
  useEffect(() => {
    Animated.timing(bar, {
      toValue: progress / TOTAL,
      duration: reduceMotion ? 0 : 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [bar, progress, reduceMotion]);

  useEffect(() => {
    const spin = Animated.loop(
      Animated.timing(ring, {
        toValue: 1,
        duration: 1100,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    const breath = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(breathe, { toValue: 0, duration: 1300, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    if (!reduceMotion) {
      spin.start();
      breath.start();
    }
    return () => {
      spin.stop();
      breath.stop();
    };
  }, [ring, breathe, reduceMotion]);

  const retry = useCallback(() => setAttempt((a) => a + 1), []);

  const rotate = ring.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const scale = breathe.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.08] });
  const glowOpacity = breathe.interpolate({ inputRange: [0, 1], outputRange: [0.15, 0.4] });
  const allDone = progress >= TOTAL;
  const finalizing = allDone && !result && !error;

  // ---- Error state ------------------------------------------------------
  if (error) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.errorBox}>
          <View style={styles.errorIcon}>
            <Ionicons name="cloud-offline-outline" size={44} color={Colors.risky} />
          </View>
          <Text style={styles.errorTitle}>Something went wrong</Text>
          <Text style={styles.errorText}>{error}</Text>
          <PressableScale style={styles.primaryBtn} onPress={retry}>
            <Text style={styles.primaryBtnText}>Try again</Text>
          </PressableScale>
          <Pressable style={styles.textBtn} onPress={() => router.back()} hitSlop={12}>
            <Text style={styles.textBtnText}>Cancel</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // ---- Loading state ----------------------------------------------------
  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          accessibilityRole="button"
          accessibilityLabel="Cancel processing"
          style={styles.closeButton}
        >
          <Ionicons name="close" size={24} color={Colors.text} />
        </Pressable>
        <Text style={styles.topTitle}>Processing</Text>
        <View style={styles.closeButton} />
      </View>

      {/* Hero */}
      <View style={styles.hero}>
        <Animated.View style={[styles.glow, { opacity: glowOpacity }]} />
        <View style={styles.ringOuter}>
          <Animated.View
            style={[styles.spinnerRing, { transform: [{ rotate }] }]}
          />
          <Animated.View style={[styles.docCircle, { transform: [{ scale }] }]}>
            <Ionicons name="document-text" size={44} color={Colors.primary} />
          </Animated.View>
        </View>
      </View>

      {/* Current status */}
      <Text style={styles.statusLabel}>
        {finalizing ? 'Finalizing your results…' : allDone ? 'Done' : STEPS[progress]?.label}
      </Text>
      <Text style={styles.statusCount}>
        Step {Math.min(progress + (allDone ? 0 : 1), TOTAL)} of {TOTAL}
      </Text>

      {/* Progress bar (scaleX = transform only, GPU-friendly) */}
      <View
        style={styles.progressTrack}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: TOTAL, now: progress }}
      >
        <Animated.View
          style={[styles.progressFill, { transform: [{ scaleX: bar }] }]}
        />
      </View>

      {/* Pipeline checklist */}
      <ScrollView
        style={styles.stepsScroll}
        contentContainerStyle={styles.stepsContent}
        showsVerticalScrollIndicator={false}
      >
        {STEPS.map((step, i) => {
          const status: StepStatus =
            i < progress ? 'done' : i === progress ? 'active' : 'pending';
          return (
            <StepRow
              key={step.id}
              label={step.label}
              status={status}
              index={i}
              reduceMotion={reduceMotion}
            />
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  closeButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.text,
  },

  // Hero
  hero: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 190,
    marginTop: Spacing.lg,
  },
  glow: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: Colors.primary,
  },
  ringOuter: {
    width: 150,
    height: 150,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spinnerRing: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 3,
    borderColor: Colors.primarySoft,
    borderTopColor: Colors.primary,
  },
  docCircle: {
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.raised,
  },

  // Status
  statusLabel: {
    fontSize: FontSize.lg,
    fontWeight: '700',
    color: Colors.text,
    textAlign: 'center',
    paddingHorizontal: Spacing.xl,
    marginTop: Spacing.lg,
  },
  statusCount: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: Spacing.lg,
  },

  // Progress bar
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.border,
    marginHorizontal: Spacing.xl,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    width: '100%',
    borderRadius: 3,
    backgroundColor: Colors.primary,
    transformOrigin: 'left center',
  },

  // Steps
  stepsScroll: {
    flex: 1,
  },
  stepsContent: {
    padding: Spacing.xl,
    paddingBottom: Spacing.xxl,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.sm + 2,
  },
  stepIndicator: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.border,
  },
  stepLabel: {
    fontSize: FontSize.md,
    flex: 1,
  },
  stepLabelActive: {
    color: Colors.text,
    fontWeight: '600',
  },
  stepLabelDone: {
    color: Colors.textSecondary,
  },
  stepLabelPending: {
    color: Colors.textLight,
  },

  // Error
  errorBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  errorIcon: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: Colors.riskyBackground,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  errorTitle: {
    fontSize: FontSize.xl,
    fontWeight: '700',
    color: Colors.text,
  },
  errorText: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: Spacing.sm,
    lineHeight: 20,
  },
  primaryBtn: {
    marginTop: Spacing.lg,
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm + 4,
    borderRadius: BorderRadius.sm,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: FontSize.md,
    fontWeight: '600',
  },
  textBtn: {
    marginTop: Spacing.md,
    padding: Spacing.sm,
  },
  textBtnText: {
    color: Colors.textSecondary,
    fontSize: FontSize.md,
    fontWeight: '500',
  },
});
