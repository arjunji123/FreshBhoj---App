import React, { useMemo } from 'react';
import { Dimensions, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import AppGradient from '@components/AppGradient';
import Logo from '@components/Logo';
import { useTheme } from '@app/theme/useTheme';
import { scale } from '@utils/responsive';
import { AUTH_VALUES } from '../auth.constants';
import HandwrittenRotator from './HandwrittenRotator';

const { height } = Dimensions.get('window');

/** Faint hand-drawn kitchen doodles (bowl, leaf, chilli, roti, spoon) scattered around the edges. */
const Doodles = () => (
  <Svg
    width="100%"
    height="100%"
    viewBox="0 0 360 320"
    preserveAspectRatio="xMidYMid slice"
    style={StyleSheet.absoluteFill}
    pointerEvents="none"
  >
    <G stroke="#FFFFFF" strokeOpacity={0.16} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none">
      {/* bowl with steam */}
      <Path d="M24 86 H92 C90 108 76 120 58 120 C40 120 26 108 24 86 Z M46 126 H70" />
      <Path d="M44 74 C36 64 52 60 44 48 M60 74 C52 62 68 58 60 44 M76 74 C70 66 82 62 76 54" />
      {/* leaf */}
      <Path d="M288 106 C292 78 316 66 340 68 C340 94 322 112 288 106 Z M288 106 C302 94 314 86 328 78" />
      {/* chilli */}
      <Path d="M30 214 C42 242 70 252 94 238 C74 238 54 228 46 206 C42 200 28 204 30 214 Z M38 204 C36 196 40 192 46 190" />
      {/* roti */}
      <Circle cx={318} cy={226} r={30} />
      <Path d="M306 216 q4 4 8 0 M324 232 q4 4 8 0 M308 238 q3 3 6 0" />
      {/* spoon */}
      <Path d="M262 28 c10 -8 22 2 14 12 c-6 8 -18 6 -18 -2 c0 -4 1 -7 4 -10 Z M262 42 L240 66" />
      {/* sparkles */}
      <Path d="M120 42 v14 M113 49 h14 M262 160 v10 M257 165 h10 M92 168 v10 M87 173 h10" />
    </G>
  </Svg>
);

/** Brand header of the login screen: green gradient, doodles, the logo and a handwritten line that keeps changing. */
const LoginTopSection = () => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <View style={styles.topSection}>
      <AppGradient
        colors={theme.colors.gradients.brand}
        locations={theme.colors.gradients.brandLocations}
        direction="diagonal"
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <Doodles />
      {/* Fixed distance from the bottom so it always clears the sheet's overlap. */}
      <View style={styles.brandBlock}>
        <Logo variant="inverse" width={scale(46) * 5.05} />
        <HandwrittenRotator />
      </View>
    </View>
  );
};

const createStyles = (theme: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    topSection: {
      height: height * AUTH_VALUES.loginTopSectionHeightRatio,
      width: '100%',
      overflow: 'hidden',
      backgroundColor: theme.colors.primary[900],
    },
    brandBlock: {
      position: 'absolute',
      left: theme.spacing.lg,
      right: theme.spacing.lg,
      bottom: 40,
      alignItems: 'center',
      gap: scale(10),
    },
  });

export default LoginTopSection;
