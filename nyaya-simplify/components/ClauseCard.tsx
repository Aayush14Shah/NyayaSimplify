// ---------------------------------------------------------------------------
// ClauseCard — one simplified clause with its risk badge and expandable detail.
// better-ui: staggered one-time entrance (opacity + translateY, ~80ms offsets),
// scale-on-press, color never the only signal, borders used for state accent.
// ---------------------------------------------------------------------------
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { AiGeneratedTag } from '@/components/AiGeneratedTag';
import { PressableScale } from '@/components/PressableScale';
import { RiskBadge } from '@/components/RiskBadge';
import {
  BorderRadius,
  CLAUSE_TYPE_LABELS,
  Colors,
  Duration,
  FontSize,
  RISK_META,
  Shadows,
  Spacing,
} from '@/constants/theme';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import type { Clause, ComprehensionLevel } from '@/types';

interface ClauseCardProps {
  clause: Clause;
  level: ComprehensionLevel;
  /** Position in the list — drives the staggered entrance offset. */
  index: number;
}

export function ClauseCard({ clause, level, index }: ClauseCardProps) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const reduceMotion = useReducedMotion();

  const enter = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  const chevron = useRef(new Animated.Value(0)).current;

  const openDetail = () => {
    router.push({
      pathname: '/clause-detail' as any,
      params: { clauseId: String(clause.id) },
    });
  };

  // Staggered entrance — plays once per card on mount.
  useEffect(() => {
    if (reduceMotion) {
      enter.setValue(1);
      return;
    }
    Animated.timing(enter, {
      toValue: 1,
      duration: Duration.slow,
      delay: index * Duration.stagger,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [enter, index, reduceMotion]);

  // Chevron rotation on expand / collapse.
  useEffect(() => {
    Animated.timing(chevron, {
      toValue: expanded ? 1 : 0,
      duration: reduceMotion ? 0 : Duration.fast,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: true,
    }).start();
  }, [chevron, expanded, reduceMotion]);

  const meta = RISK_META[clause.riskLevel];
  const rotate = chevron.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  return (
    <Animated.View
      style={{
        opacity: enter,
        transform: [
          {
            translateY: enter.interpolate({
              inputRange: [0, 1],
              outputRange: [reduceMotion ? 0 : 18, 0],
            }),
          },
        ],
      }}
    >
      <PressableScale
        scaleTo={0.985}
        onPress={() => setExpanded((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${meta.label} ${CLAUSE_TYPE_LABELS[clause.clauseType]} clause. Tap to ${expanded ? 'collapse' : 'expand'} details.`}
        style={[styles.card, { borderLeftColor: meta.color }]}
      >
        <View style={styles.headerRow}>
          <Text style={styles.typeLabel} numberOfLines={1}>
            {CLAUSE_TYPE_LABELS[clause.clauseType]}
          </Text>
          <RiskBadge level={clause.riskLevel} size="sm" />
        </View>

        <Text style={styles.simplified} selectable>
          {clause.simplified[level]}
        </Text>

        <View style={styles.footerRow}>
          <Animated.View style={{ transform: [{ rotate }] }}>
            <Ionicons
              name="chevron-forward"
              size={14}
              color={Colors.textLight}
              accessibilityElementsHidden
            />
          </Animated.View>
          <Text style={styles.detailsHint}>
            {expanded ? 'Hide details' : 'Why this matters'}
          </Text>
        </View>

        {expanded && (
          <View style={styles.detail}>
            <View style={styles.divider} />

            <AiGeneratedTag />

            <Text style={styles.detailTitle}>Why we flagged it</Text>
            <Text style={styles.detailBody}>{clause.riskReason}</Text>

            <Text style={styles.detailTitle}>If you don&apos;t comply</Text>
            <Text style={styles.detailBody}>{clause.consequence}</Text>

            <Text style={styles.detailTitle}>Original clause</Text>
            <Text style={[styles.detailBody, styles.original]}>
              {clause.original}
            </Text>

            {/* R7 entry point — full clause detail screen */}
            <PressableScale
              onPress={openDetail}
              style={styles.detailCta}
              accessibilityRole="button"
              accessibilityLabel="Open full clause details"
            >
              <Text style={styles.detailCtaText}>View full details</Text>
              <Ionicons
                name="arrow-forward"
                size={14}
                color={Colors.primary}
                accessibilityElementsHidden
              />
            </PressableScale>
          </View>
        )}
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    borderLeftWidth: 4,
    padding: Spacing.md,
    marginBottom: Spacing.sm + 4,
    ...Shadows.card,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  typeLabel: {
    flex: 1,
    fontSize: FontSize.xs,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: Colors.textSecondary,
  },
  simplified: {
    fontSize: FontSize.lg,
    lineHeight: 26,
    color: Colors.text,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: Spacing.sm + 2,
  },
  detailsHint: {
    fontSize: FontSize.sm,
    fontWeight: '600',
    color: Colors.primary,
  },
  detail: {
    marginTop: Spacing.md,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.divider,
    marginBottom: Spacing.md,
  },
  detailTitle: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: Colors.textSecondary,
    marginBottom: 4,
    marginTop: Spacing.sm,
  },
  detailBody: {
    fontSize: FontSize.sm,
    lineHeight: 21,
    color: Colors.text,
  },
  original: {
    color: Colors.textSecondary,
    fontStyle: 'italic',
  },
  detailCta: {
    marginTop: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingVertical: Spacing.sm - 2,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.primarySoft,
  },
  detailCtaText: {
    fontSize: FontSize.sm,
    fontWeight: '600',
    color: Colors.primary,
  },
});
