import React, { useEffect, useId, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, Ellipse, LinearGradient, Path, Stop } from 'react-native-svg';
import { Heart } from 'lucide-react-native';

interface LikeHeartProps {
  liked: boolean;
  size?: number;
  /** Outline colour while not liked. */
  color: string;
  /** Ignored: a liked heart is always the FreshBhoj red gradient. Kept so existing call sites compile. */
  likedColor?: string;
  strokeWidth?: number;
  /** Identity of the thing being liked. When it changes (another story / reel took this slot) the new state is shown as-is, without playing the animation. */
  itemKey?: string;
}

const INK = '#0A241C';
const TONGUE = '#FF7A9C';
const TONGUE_DARK = '#E5547C';
const HEART_PATH =
  'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z';
// Tiny hearts that float up when the like lands: [x, y, scale] in the 24-unit box.
const FLOATERS = [
  [1, 1, 0.3], [19.5, -1, 0.34], [10.5, -5, 0.26],
] as const;

/**
 * The like button. Liking pops the heart (a quick overshoot that settles back to its normal size),
 * a happy face shows on it and licks its lips — tongue out, swinging side to side — while tiny
 * hearts float up. Then it is just a plain filled heart again. Never plays on mount.
 */
const LikeHeart: React.FC<LikeHeartProps> = ({ liked, size = 18, color, strokeWidth = 2.2, itemKey }) => {
  const gid = `lh${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const mounted = useRef(false);
  const lastKey = useRef(itemKey);
  const pop = useSharedValue(1);
  const face = useSharedValue(0);
  const tongue = useSharedValue(0);
  const wiggle = useSharedValue(0);
  const float = useSharedValue(0);

  useEffect(() => {
    if (!mounted.current || lastKey.current !== itemKey) {
      mounted.current = true;
      lastKey.current = itemKey;
      // Another item took this slot: drop any half-played animation and show the plain state.
      pop.value = 1;
      face.value = 0;
      tongue.value = 0;
      wiggle.value = 0;
      float.value = 0;
      return;
    }
    if (liked) {
      pop.value = withSequence(
        withTiming(0.88, { duration: 70 }),
        withSpring(1.24, { damping: 5, stiffness: 240 }),
        withTiming(1, { duration: 240, easing: Easing.out(Easing.cubic) }),
      );
      face.value = withSequence(
        withDelay(90, withTiming(1, { duration: 130 })),
        withDelay(1000, withTiming(0, { duration: 220 })),
      );
      tongue.value = withSequence(
        withDelay(200, withSpring(1, { damping: 8, stiffness: 200 })),
        withDelay(850, withTiming(0, { duration: 180 })),
      );
      wiggle.value = withDelay(
        380,
        withSequence(
          withTiming(-1, { duration: 120, easing: Easing.inOut(Easing.sin) }),
          withRepeat(
            withSequence(
              withTiming(1, { duration: 230, easing: Easing.inOut(Easing.sin) }),
              withTiming(-1, { duration: 230, easing: Easing.inOut(Easing.sin) }),
            ),
            3,
            false,
          ),
          withTiming(0, { duration: 120 }),
        ),
      );
      float.value = 0;
      float.value = withDelay(120, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }));
    } else {
      pop.value = withSequence(withTiming(0.82, { duration: 80 }), withSpring(1, { damping: 8, stiffness: 220 }));
      face.value = 0;
      tongue.value = 0;
      wiggle.value = 0;
      float.value = 0;
    }
  }, [liked, itemKey, pop, face, tongue, wiggle, float]);

  const k = size / 24;
  const tw = 3.6 * k;
  const th = 5 * k;

  const groupStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const faceStyle = useAnimatedStyle(() => ({ opacity: face.value }));
  const tongueStyle = useAnimatedStyle(() => ({
    opacity: tongue.value > 0.02 ? 1 : 0,
    transform: [
      { translateY: -th / 2 },
      { rotate: `${-24 + wiggle.value * 11}deg` },
      { translateY: th / 2 },
      { scaleY: 0.15 + tongue.value * 0.85 },
    ],
  }));
  const floatStyle = useAnimatedStyle(() => ({
    opacity: float.value > 0 ? Math.min(1, (1 - float.value) * 2.2) : 0,
    transform: [{ translateY: -float.value * size * 0.55 }],
  }));

  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={[styles.layer, groupStyle]}>
        {liked ? (
          <Svg width={size} height={size} viewBox="0 0 24 24">
            <Defs>
              <LinearGradient id={gid} x1="0.15" y1="0" x2="0.85" y2="1">
                <Stop offset="0" stopColor="#FF7A8A" />
                <Stop offset="0.5" stopColor="#FF3B54" />
                <Stop offset="1" stopColor="#D80F36" />
              </LinearGradient>
            </Defs>
            <Path d={HEART_PATH} fill={`url(#${gid})`} stroke="#E0203F" strokeWidth={1} strokeLinejoin="round" />
          </Svg>
        ) : (
          <Heart size={size} color={color} fill="transparent" strokeWidth={strokeWidth} />
        )}

        <Animated.View style={[styles.layer, faceStyle]} pointerEvents="none">
          <Svg width={size} height={size} viewBox="0 0 24 24">
            {/* blush */}
            <Ellipse cx={5.9} cy={12.9} rx={1.9} ry={1.2} fill="#FFC2D1" opacity={0.95} />
            <Ellipse cx={18.1} cy={12.9} rx={1.9} ry={1.2} fill="#FFC2D1" opacity={0.95} />
            {/* squeezed "> <" eyes */}
            <Path d="M6.6 7.4 L10.2 9.5 L6.6 11.6" stroke={INK} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <Path d="M17.4 7.4 L13.8 9.5 L17.4 11.6" stroke={INK} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            {/* small "u" smile */}
            <Path d="M9.6 12.8 Q9.9 15.4 12 15.4 Q14.1 15.4 14.4 12.8" stroke={INK} strokeWidth={1.4} strokeLinecap="round" fill="none" />
          </Svg>
          <Animated.View
            style={[{ position: 'absolute', left: 11.9 * k, top: 14.5 * k, width: tw, height: th }, tongueStyle]}
          >
            <Svg width="100%" height="100%" viewBox="0 0 3.6 5">
              <Path d="M0.3 0.2 H3.3 V3.1 Q3.3 4.8 1.8 4.8 Q0.3 4.8 0.3 3.1 Z" fill={TONGUE} stroke={INK} strokeWidth={0.4} strokeLinejoin="round" />
              <Path d="M1.8 1.1 V3" stroke={TONGUE_DARK} strokeWidth={0.4} strokeLinecap="round" />
            </Svg>
          </Animated.View>
        </Animated.View>
      </Animated.View>

      <Animated.View style={[styles.layer, floatStyle]} pointerEvents="none">
        <Svg width={size} height={size} viewBox="0 0 24 24" style={styles.overflow}>
          {FLOATERS.map(([x, y, sc], i) => (
            <Path
              key={i}
              d={HEART_PATH}
              fill={TONGUE}
              transform={`translate(${x} ${y}) scale(${sc})`}
            />
          ))}
        </Svg>
      </Animated.View>
    </View>
  );
};

export default React.memo(LikeHeart);

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  overflow: { overflow: 'visible' },
});
