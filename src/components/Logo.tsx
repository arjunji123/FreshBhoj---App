import React, { useEffect } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SvgXml } from 'react-native-svg';
import { useThemeStore } from '@app/theme/themeStore';
import { useResponsive } from '@utils/responsive';
import { LEAF_PIVOT, LOGO_RATIO, logoParts, type LogoSvgKey } from './logoSvgs';

export type LogoSize = 'sm' | 'md' | 'lg';
export type LogoVariant = 'gradient' | 'solid' | 'inverse';

interface LogoProps {
  size?: LogoSize;
  /** `gradient` = the two-tone brand logo (swaps to the white+lime version in dark mode),
   * `solid` = single brand green, `inverse` = all white for the green header / photos. */
  variant?: LogoVariant;
  /** Explicit width in dp; overrides `size`. */
  width?: number;
  /** Play the entrance (wordmark fades in, leaf grows in) — for splash / loading screens. */
  intro?: boolean;
  /** Let the leaf sway gently. On by default; turn off for static spots. */
  animated?: boolean;
  style?: StyleProp<ViewStyle>;
}

// Roughly the width the old Paytone wordmark took at these font sizes (5.05em per char run).
const WIDTHS: Record<LogoSize, number> = { sm: 22 * 5.05, md: 28 * 5.05, lg: 38 * 5.05 };

// Damped sine, ~2 s: angle(t) = -4 * sin(2.2 pi t) * e^(-1.6 t) degrees, sampled every 100 ms.
const swaySteps = () =>
  Array.from({ length: 23 }, (_, i) => {
    const t = i * 0.1;
    const deg = -4 * Math.sin(2.2 * Math.PI * t) * Math.exp(-1.6 * t);
    return withTiming(deg, { duration: 100, easing: Easing.linear });
  });

/** The FreshBhoj logo (Paytone wordmark with the leaf). Vector, so it stays sharp at any size.
 * The leaf sways gently on its own; `intro` adds the grow-in for splash screens. */
const Logo: React.FC<LogoProps> = ({
  size = 'md',
  variant = 'gradient',
  width,
  intro = false,
  animated = true,
  style,
}) => {
  const { scale } = useResponsive();
  const isDark = useThemeStore((s) => s.resolvedScheme) === 'dark';
  const w = width ?? scale(WIDTHS[size]);
  const h = w / LOGO_RATIO;
  const key: LogoSvgKey =
    variant === 'inverse' ? 'white' : isDark ? 'onDark' : variant === 'solid' ? 'green' : 'color';
  const parts = logoParts[key];

  const word = useSharedValue(intro ? 0 : 1);
  const grow = useSharedValue(intro ? 0 : 1);
  const sway = useSharedValue(0);

  useEffect(() => {
    const t0 = intro ? 900 : 600;
    if (intro) {
      word.value = withDelay(100, withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) }));
      grow.value = withDelay(900, withSpring(1, { damping: 7, stiffness: 120, mass: 0.7 }));
    }
    if (animated) {
      // Same motion as the logo GIF: a small damped wiggle, then a long rest, forever.
      sway.value = withDelay(
        t0 + (intro ? 900 : 0),
        withRepeat(withSequence(...swaySteps(), withTiming(0, { duration: 3000 })), -1),
      );
    }
    return () => {
      cancelAnimation(sway);
    };
  }, [intro, animated, word, grow, sway]);

  const wordStyle = useAnimatedStyle(() => ({ opacity: word.value }));
  // Rotate/scale about the leaf's base, not the logo's centre: shift the pivot to the view centre
  // (where RN transforms happen), transform, shift back. (transformOrigin was not honoured here.)
  const ox = (LEAF_PIVOT.x - 0.5) * w;
  const oy = (LEAF_PIVOT.y - 0.5) * h;
  const leafStyle = useAnimatedStyle(() => ({
    opacity: Math.min(grow.value * 3, 1),
    transform: [
      { translateX: ox },
      { translateY: oy },
      { rotate: `${sway.value + (1 - grow.value) * 30}deg` },
      { scale: Math.max(grow.value, 0.001) },
      { translateX: -ox },
      { translateY: -oy },
    ],
  }));

  return (
    <View style={[{ width: w, height: h }, style]} accessible accessibilityLabel="FreshBhoj">
      <Animated.View style={[StyleSheet.absoluteFill, wordStyle]}>
        <SvgXml xml={parts.word} width={w} height={h} />
      </Animated.View>
      <Animated.View
        style={[StyleSheet.absoluteFill, leafStyle]}
        pointerEvents="none"
      >
        <SvgXml xml={parts.leaf} width={w} height={h} />
      </Animated.View>
    </View>
  );
};

export default Logo;
