import React, { useEffect, useId, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { Bookmark } from 'lucide-react-native';

interface SaveBookmarkProps {
  saved: boolean;
  size?: number;
  /** Outline colour while not saved. */
  color: string;
  strokeWidth?: number;
  /** Identity of the thing being liked. When it changes (another story / reel took this slot) the new state is shown as-is, without playing the animation. */
  itemKey?: string;
}

const BOOKMARK_PATH = 'M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z';
const SPARK_PATH = 'M0 -1 Q0.12 -0.12 1 0 Q0.12 0.12 0 1 Q-0.12 0.12 -1 0 Q-0.12 -0.12 0 -1 Z';
// Sparkles fly out from the ribbon: [angle in degrees, distance, size].
const SPARKS = [
  [-60, 15, 2.6], [-15, 17, 2], [35, 16, 2.4], [-110, 14, 2], [150, 15, 1.8],
] as const;

/**
 * The save button: a gold bookmark. Saving drops the ribbon in with a little bounce, fills it with a
 * warm gold gradient and throws a few sparkles. Unsaving just lets it go. Never plays on mount.
 */
const SaveBookmark: React.FC<SaveBookmarkProps> = ({ saved, size = 24, color, strokeWidth = 2.2, itemKey }) => {
  const gid = `sb${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const mounted = useRef(false);
  const lastKey = useRef(itemKey);
  const drop = useSharedValue(0);
  const squash = useSharedValue(1);
  const spark = useSharedValue(0);

  useEffect(() => {
    if (!mounted.current || lastKey.current !== itemKey) {
      mounted.current = true;
      lastKey.current = itemKey;
      drop.value = 0;
      squash.value = 1;
      spark.value = 0;
      return;
    }
    if (saved) {
      drop.value = withSequence(
        withTiming(-0.35, { duration: 90, easing: Easing.out(Easing.quad) }),
        withSpring(0, { damping: 6, stiffness: 260 }),
      );
      squash.value = withSequence(
        withTiming(1.12, { duration: 90 }),
        withDelay(90, withSpring(1, { damping: 5, stiffness: 240 })),
      );
      spark.value = 0;
      spark.value = withDelay(150, withTiming(1, { duration: 650, easing: Easing.out(Easing.cubic) }));
    } else {
      drop.value = withSequence(withTiming(0.15, { duration: 80 }), withSpring(0, { damping: 9, stiffness: 220 }));
      squash.value = 1;
      spark.value = 0;
    }
  }, [saved, itemKey, drop, squash, spark]);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: drop.value * size }, { scaleY: squash.value }],
  }));
  const sparkStyle = useAnimatedStyle(() => ({
    opacity: spark.value > 0 ? 1 - spark.value : 0,
    transform: [{ scale: 0.4 + spark.value * 0.9 }],
  }));

  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={[styles.layer, iconStyle]}>
        {saved ? (
          <Svg width={size} height={size} viewBox="0 0 24 24">
            <Defs>
              <LinearGradient id={gid} x1="0.2" y1="0" x2="0.8" y2="1">
                <Stop offset="0" stopColor="#FFE27A" />
                <Stop offset="0.55" stopColor="#FFB81F" />
                <Stop offset="1" stopColor="#F28C0B" />
              </LinearGradient>
            </Defs>
            <Path d={BOOKMARK_PATH} fill={`url(#${gid})`} stroke="#F5A300" strokeWidth={1} strokeLinejoin="round" />
            {/* soft highlight on the ribbon */}
            <Path d="M8 5.2 H9.6" stroke="#FFF6CC" strokeWidth={1.4} strokeLinecap="round" opacity={0.9} />
          </Svg>
        ) : (
          <Bookmark size={size} color={color} fill="transparent" strokeWidth={strokeWidth} />
        )}
      </Animated.View>

      <Animated.View style={[styles.layer, sparkStyle]} pointerEvents="none">
        <Svg width={size} height={size} viewBox="0 0 24 24" style={styles.overflow}>
          {SPARKS.map(([deg, dist, sc], i) => {
            const r = (deg * Math.PI) / 180;
            return (
              <Path
                key={i}
                d={SPARK_PATH}
                fill="#FFD54A"
                transform={`translate(${12 + Math.cos(r) * dist} ${11 + Math.sin(r) * dist}) scale(${sc})`}
              />
            );
          })}
        </Svg>
      </Animated.View>
    </View>
  );
};

export default React.memo(SaveBookmark);

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  overflow: { overflow: 'visible' },
});
