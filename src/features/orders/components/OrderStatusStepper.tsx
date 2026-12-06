import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { Text } from '@components/ui';
import { Check } from 'lucide-react-native';
import { formatTime } from '@utils/format';
import type { TrackingStep } from '@api/types';
import { useTheme } from '@app/theme/useTheme';
import { getOrderStatusCopy } from '../orderStatusCopy';
import GreenView from '@components/GreenView';

interface OrderStatusStepperProps {
  steps: TrackingStep[];
  isCancelled?: boolean;
  kitchenName?: string | null;
}

/** Soft expanding halo behind the current step. */
const Pulse: React.FC<{ color: string }> = ({ color }) => {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withRepeat(withTiming(1, { duration: 1500, easing: Easing.out(Easing.quad) }), -1, false);
  }, [p]);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + p.value * 0.9 }],
    opacity: (1 - p.value) * 0.45,
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { borderRadius: 14, backgroundColor: color }, style]}
    />
  );
};

/**
 * Vertical timeline. Finished stages are solid green dots joined by a green
 * line, the current stage pulses, and upcoming stages stay quiet. Copy comes
 * from the shared status copy so wording matches the rest of the app.
 */
const OrderStatusStepper: React.FC<OrderStatusStepperProps> = ({
  steps,
  isCancelled,
  kitchenName,
}) => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View>
      {steps.map((step, index) => {
        const isLast = index === steps.length - 1;
        const active = step.isCurrent && !isCancelled;
        const copy = getOrderStatusCopy(step.status, kitchenName);
        const description = step.description || copy.subtitle;
        const muted = !step.isDone && !step.isCurrent;
        // Only completed steps get the brand fill; upcoming/current ones keep their neutral/wash colour.
        const DotFill = step.isDone ? GreenView : View;
        const LineFill = step.isDone ? GreenView : View;

        return (
          <View key={step.status} style={styles.step}>
            <View style={styles.rail}>
              <View style={styles.dotBox}>
                {active ? <Pulse color={theme.colors.primary[400]} /> : null}
                <DotFill
                  style={[
                    styles.dot,
                    step.isDone ? styles.dotDone : null,
                    step.isCurrent ? styles.dotCurrent : null,
                    isCancelled && step.isCurrent ? styles.dotCancelled : null,
                  ]}
                >
                  {step.isDone ? (
                    <Check size={14} color={theme.colors.text.inverse} strokeWidth={3.4} />
                  ) : step.isCurrent ? (
                    <GreenView style={styles.dotInner} />
                  ) : null}
                </DotFill>
              </View>
              {!isLast ? (
                <LineFill style={[styles.line, step.isDone ? styles.lineDone : null]} />
              ) : null}
            </View>

            <View style={styles.content}>
              <View style={styles.titleRow}>
                <Text
                  style={[
                    theme.text.h4,
                    styles.flex,
                    muted || isCancelled ? styles.textMuted : null,
                    active ? styles.textActive : null,
                  ]}
                >
                  {step.label}
                </Text>
                {step.at ? (
                  <Text style={[theme.text.caption, styles.time]}>{formatTime(step.at)}</Text>
                ) : null}
              </View>
              {!muted ? (
                <Text style={[theme.text.bodySmall, styles.description]}>{description}</Text>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
};

export default OrderStatusStepper;

const createStyles = (theme: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    step: { flexDirection: 'row', gap: theme.spacing.md },
    rail: { alignItems: 'center', width: 28 },
    dotBox: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
    dot: {
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.neutral[200], // [100] is invisible on a dark card
    },
    dotDone: { backgroundColor: theme.colors.primary[600] },
    dotCurrent: { backgroundColor: theme.colors.surface.brandWash },
    dotCancelled: { backgroundColor: theme.colors.state.errorBg },
    dotInner: {
      width: 12,
      height: 12,
      borderRadius: 6,
      backgroundColor: theme.colors.primary[600],
    },
    line: {
      flex: 1,
      width: 2,
      borderRadius: 1,
      minHeight: 24,
      marginVertical: 4,
      backgroundColor: theme.colors.neutral[200],
    },
    lineDone: { backgroundColor: theme.colors.primary[600] },
    content: { flex: 1, paddingBottom: theme.spacing.xl },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, minHeight: 28 },
    flex: { flex: 1 },
    textMuted: { color: theme.colors.text.tertiary },
    textActive: { color: theme.colors.text.brand },
    time: { color: theme.colors.text.tertiary },
    description: { color: theme.colors.text.secondary, marginTop: 2 },
  });
