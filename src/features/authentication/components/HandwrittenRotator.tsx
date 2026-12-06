import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '@app/theme/useTheme';
import { scale } from '@utils/responsive';

/** Keep each line short enough to fit one row on a 360dp phone. */
export const LOGIN_PHRASES = [
  'Good food, right on time',
  'Something for every craving',
  'Your next favourite meal',
  'Eat well, every single day',
  "Hungry? We've got you",
];

const LETTER_MS = 55;
const HOLD_MS = 1900;
const FADE_MS = 300;
const STROKE_MS = 450;
const STROKE_LENGTH = 240;

const AnimatedPath = Animated.createAnimatedComponent(Path);

/**
 * A headline that "writes itself" letter by letter in a handwritten font, gets a quick pen stroke underneath,
 * fades out and moves on to the next line. Pauses when the screen is not focused; static with Reduce Motion.
 */
const HandwrittenRotator = () => {
  const theme = useTheme();
  const focused = useIsFocused();
  const [index, setIndex] = useState(0);
  const [count, setCount] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);
  const opacity = useSharedValue(1);
  const stroke = useSharedValue(0);
  const phrase = LOGIN_PHRASES[index];
  const written = reduceMotion ? phrase.length : count;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion, () => undefined);
  }, []);

  useEffect(() => {
    if (!focused || reduceMotion) return;
    if (count < phrase.length) {
      const t = setTimeout(() => setCount((c) => c + 1), LETTER_MS);
      return () => clearTimeout(t);
    }
    stroke.value = withTiming(1, { duration: STROKE_MS, easing: Easing.out(Easing.cubic) });
    let next: ReturnType<typeof setTimeout> | undefined;
    const hold = setTimeout(() => {
      opacity.value = withTiming(0, { duration: FADE_MS });
      next = setTimeout(() => {
        stroke.value = 0;
        setCount(0);
        setIndex((i) => (i + 1) % LOGIN_PHRASES.length);
        opacity.value = 1;
      }, FADE_MS);
    }, HOLD_MS);
    return () => {
      clearTimeout(hold);
      if (next) clearTimeout(next);
    };
  }, [focused, reduceMotion, count, phrase, opacity, stroke]);

  const fadeStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const strokeProps = useAnimatedProps(() => ({
    strokeDashoffset: STROKE_LENGTH * (1 - stroke.value),
  }));

  return (
    <Animated.View style={[styles.wrap, fadeStyle]} accessible accessibilityLabel={phrase}>
      {/* The unwritten part is transparent (not removed) so the line never shifts while it is written. */}
      <Text
        style={[styles.text, { fontFamily: theme.typography.fontFamilies.handwritten }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        allowFontScaling={false}
      >
        {phrase.slice(0, written)}
        <Text style={[styles.unwritten, { fontFamily: theme.typography.fontFamilies.handwritten }]}>{phrase.slice(written)}</Text>
      </Text>
      <View style={styles.strokeBox}>
        <Svg width="100%" height="100%" viewBox="0 0 220 14">
          <AnimatedPath
            d="M6 9 C 52 3, 118 2, 170 6 S 214 9, 212 5"
            stroke="#B9F27C"
            strokeWidth={3.2}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={STROKE_LENGTH}
            strokeDashoffset={reduceMotion ? 0 : undefined}
            animatedProps={reduceMotion ? undefined : strokeProps}
          />
        </Svg>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrap: { alignSelf: 'stretch', alignItems: 'center' },
  text: {
    color: '#FFFFFF',
    fontSize: scale(27),
    lineHeight: scale(44),
    textAlign: 'center',
    alignSelf: 'stretch',
    includeFontPadding: false,
  },
  unwritten: { color: 'transparent' },
  strokeBox: { width: scale(210), height: scale(13), marginTop: -scale(2) },
});

export default HandwrittenRotator;
