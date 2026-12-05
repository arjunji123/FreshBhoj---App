import React, { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  type SharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Cloud, Moon, Sparkles, Star, Sun } from 'lucide-react-native';
import { commitThemeMode } from '@app/theme/commitThemeMode';
import { useThemeTransition } from '@app/theme/themeTransition';
import { DARK_PAGE_SOLID } from './DarkBackdrop';

// Positions are fractions of the screen so the sky fills the whole display.
type Spot = { x: number; y: number; size: number; kind?: 'star' | 'spark'; drift?: number };
const STARS: Spot[] = [
  { x: 0.08, y: 0.07, size: 10 }, { x: 0.27, y: 0.12, size: 16, kind: 'spark' }, { x: 0.52, y: 0.06, size: 8 },
  { x: 0.74, y: 0.11, size: 14 }, { x: 0.92, y: 0.05, size: 9 }, { x: 0.15, y: 0.25, size: 8 },
  { x: 0.40, y: 0.22, size: 12 }, { x: 0.86, y: 0.26, size: 18, kind: 'spark' }, { x: 0.05, y: 0.42, size: 14 },
  { x: 0.94, y: 0.44, size: 9 }, { x: 0.22, y: 0.6, size: 10 }, { x: 0.80, y: 0.62, size: 12 },
  { x: 0.10, y: 0.76, size: 16, kind: 'spark' }, { x: 0.36, y: 0.82, size: 8 }, { x: 0.62, y: 0.78, size: 14 },
  { x: 0.90, y: 0.8, size: 10 }, { x: 0.48, y: 0.92, size: 12, kind: 'spark' }, { x: 0.72, y: 0.94, size: 8 },
  { x: 0.18, y: 0.94, size: 9 }, { x: 0.62, y: 0.3, size: 7 }, { x: 0.3, y: 0.38, size: 7 }, { x: 0.7, y: 0.5, size: 7 },
];
const CLOUDS: Spot[] = [
  { x: 0.02, y: 0.1, size: 96, drift: 38 }, { x: 0.62, y: 0.18, size: 70, drift: -30 }, { x: 0.3, y: 0.3, size: 52, drift: 24 },
  { x: 0.7, y: 0.62, size: 110, drift: -42 }, { x: 0.05, y: 0.68, size: 64, drift: 30 }, { x: 0.4, y: 0.84, size: 88, drift: -26 },
  { x: 0.82, y: 0.42, size: 48, drift: 20 },
];

const Decor: React.FC<{ index: number; spot: Spot; dark: boolean; p: SharedValue<number>; w: number; h: number }> = ({
  index, spot, dark, p, w, h,
}) => {
  const tw = useSharedValue(0);
  useEffect(() => {
    const d = dark ? 600 + (index % 5) * 220 : 3200 + (index % 4) * 900;
    tw.value = withDelay(
      index * 60,
      withRepeat(withSequence(withTiming(1, { duration: d, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: d, easing: Easing.inOut(Easing.sin) })), -1),
    );
  }, [tw, index, dark]);
  const style = useAnimatedStyle(() => {
    const appear = Math.max(0, Math.min(1, p.value * 1.6 - index * 0.03));
    return {
      opacity: appear * (dark ? 0.35 + 0.65 * tw.value : 0.95),
      transform: [
        { translateX: dark ? 0 : (spot.drift ?? 0) * tw.value },
        { scale: dark ? (0.6 + 0.5 * tw.value) * appear : appear },
        { rotate: dark && spot.kind === 'spark' ? `${tw.value * 45}deg` : '0deg' },
      ],
    };
  });
  const left = spot.x * w - spot.size / 2;
  const top = spot.y * h - spot.size / 2;
  return (
    <Animated.View style={[styles.abs, { left, top }, style]} pointerEvents="none">
      {!dark ? (
        <Cloud size={spot.size} color="#CFE3F0" fill="#FFFFFF" strokeWidth={1.4} />
      ) : spot.kind === 'spark' ? (
        <Sparkles size={spot.size} color="#FFF3B0" fill="#FFF3B0" strokeWidth={1.2} />
      ) : (
        <Star size={spot.size} color="#FFF6C9" fill="#FFF6C9" strokeWidth={1} />
      )}
    </Animated.View>
  );
};

const LIGHT_PAGE = '#F3F8F8';
const COVER_MS = 560;
const HOLD_MS = 220;
const FADE_MS = 460;

/** The wave that plays when the theme changes: grows from the tapped switch, flips the theme, fades out. */
const ThemeTransitionOverlay: React.FC = () => {
  const { active, to, mode, x, y } = useThemeTransition();
  const { width, height } = useWindowDimensions();
  const grow = useSharedValue(0);
  const fade = useSharedValue(1);
  const icon = useSharedValue(0);

  // Farthest corner from the origin, so the circle is guaranteed to cover everything.
  const cx = x || width / 2;
  const cy = y || height * 0.4;
  const radius = useMemo(
    () => Math.hypot(Math.max(cx, width - cx), Math.max(cy, height - cy)) + 8,
    [cx, cy, width, height],
  );

  useEffect(() => {
    if (!active) return;
    const finish = () => useThemeTransition.setState({ active: false });
    const beginFade = () => {
      fade.value = withDelay(
        HOLD_MS,
        withTiming(0, { duration: FADE_MS, easing: Easing.out(Easing.quad) }, (done) => {
          if (done) runOnJS(finish)();
        }),
      );
    };
    const covered = () => {
      commitThemeMode(mode);
      beginFade();
    };
    grow.value = 0;
    fade.value = 1;
    icon.value = 0;
    grow.value = withTiming(1, { duration: COVER_MS, easing: Easing.in(Easing.cubic) }, (done) => {
      if (done) runOnJS(covered)();
    });
    icon.value = withDelay(COVER_MS * 0.55, withSpring(1, { damping: 8, stiffness: 140, mass: 0.8 }));
  }, [active, mode, grow, fade, icon]);

  const circleStyle = useAnimatedStyle(() => ({ transform: [{ scale: Math.max(grow.value, 0.001) }] }));
  const wrapStyle = useAnimatedStyle(() => ({ opacity: fade.value }));
  const iconStyle = useAnimatedStyle(() => ({
    opacity: icon.value,
    transform: [{ scale: 0.4 + icon.value * 0.6 }, { rotate: `${(1 - icon.value) * -90}deg` }],
  }));

  if (!active) return null;
  const dark = to === 'dark';
  const Icon = dark ? Moon : Sun;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, wrapStyle]} pointerEvents="auto">
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: cx - radius,
            top: cy - radius,
            width: radius * 2,
            height: radius * 2,
            borderRadius: radius,
            backgroundColor: dark ? DARK_PAGE_SOLID : LIGHT_PAGE,
          },
          circleStyle,
        ]}
      />
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {(dark ? STARS : CLOUDS).map((d, i) => (
          <Decor key={`${dark}${i}`} index={i} dark={dark} spot={d} p={icon} w={width} h={height} />
        ))}
      </View>
      <View style={styles.center} pointerEvents="none">
        <Animated.View style={iconStyle}>
          <Icon size={72} color={dark ? '#C6F432' : '#F5A524'} fill={dark ? '#C6F432' : '#F5A524'} strokeWidth={1.6} />
        </Animated.View>
      </View>
    </Animated.View>
  );
};

export default ThemeTransitionOverlay;

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
});
