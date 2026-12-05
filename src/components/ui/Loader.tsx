import React, { useEffect, useId } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { useTheme } from '@app/theme/useTheme';

interface LoaderProps {
  /** `sm` for inside buttons / inline, `md` (default) for lists and cards, `lg` for whole screens. */
  size?: 'sm' | 'md' | 'lg';
  /** Solid colour for the spinning arc. Leave out for the FreshBhoj green gradient. */
  color?: string;
  style?: StyleProp<ViewStyle>;
}

const DIAMETER = { sm: 22, md: 34, lg: 54 } as const;
const R = 20;
const CIRCUMFERENCE = 2 * Math.PI * R;
const LEAF = 'M12 20.5c0-6.2 2.6-11.6 8-14.2-.3 6.6-3.2 12-8 14.2z';

/**
 * FreshBhoj's loader, used instead of the plain system spinner: a green arc that spins around
 * a little leaf (the leaf breathes). Small sizes are just the arc.
 */
const Loader: React.FC<LoaderProps> = ({ size = 'md', color, style }) => {
  const theme = useTheme();
  const gid = `ld${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const spin = useSharedValue(0);
  const breathe = useSharedValue(0);

  useEffect(() => {
    spin.value = withRepeat(withTiming(1, { duration: 950, easing: Easing.linear }), -1, false);
    breathe.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 650, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 650, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
  }, [spin, breathe]);

  const spinStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value * 360}deg` }] }));
  const leafStyle = useAnimatedStyle(() => ({
    opacity: 0.7 + breathe.value * 0.3,
    transform: [{ scale: 0.86 + breathe.value * 0.16 }],
  }));

  const d = DIAMETER[size];
  const arc = color ?? `url(#${gid})`;
  const track = color ? `${color}33` : theme.colors.brand.primarySubtle;
  const showLeaf = size !== 'sm';

  return (
    <View style={[{ width: d, height: d }, styles.center, style]} accessibilityRole="progressbar" accessibilityLabel="Loading">
      <Animated.View style={[StyleSheet.absoluteFill, spinStyle]}>
        <Svg width={d} height={d} viewBox="0 0 50 50">
          <Defs>
            <LinearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={theme.colors.primary[400]} />
              <Stop offset="1" stopColor={theme.colors.primary[600]} />
            </LinearGradient>
          </Defs>
          <Circle cx={25} cy={25} r={R} stroke={track} strokeWidth={5} fill="none" />
          <Circle
            cx={25}
            cy={25}
            r={R}
            stroke={arc}
            strokeWidth={5}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${CIRCUMFERENCE * 0.3} ${CIRCUMFERENCE}`}
            transform="rotate(-90 25 25)"
          />
        </Svg>
      </Animated.View>
      {showLeaf ? (
        <Animated.View style={leafStyle}>
          <Svg width={d * 0.46} height={d * 0.46} viewBox="0 0 24 24">
            <Path d={LEAF} fill={color ?? theme.colors.primary[500]} />
          </Svg>
        </Animated.View>
      ) : null}
    </View>
  );
};

export default React.memo(Loader);

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
});
