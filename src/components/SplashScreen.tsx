import React, { useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
// components
import AppGradient from './AppGradient';
import { scale } from '@utils/responsive';
import { useTheme } from "@app/theme/useTheme";
import { SplashPlate } from '@components/illustrations';

const { width } = Dimensions.get('window');

/** Plate images ease in a beat after the wordmark, rather than all landing at once. */
const useCornerImageAnimation = (delay: number, fromOffset: number) => {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(
      delay,
      withTiming(1, { duration: 550, easing: Easing.out(Easing.cubic) }),
    );
  }, [delay, progress]);

  return useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * fromOffset }],
  }));
};

const SplashScreen = () => {
    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
  const topImageStyle = useCornerImageAnimation(280, -40);
  const bottomImageStyle = useCornerImageAnimation(420, 40);

  return (
    <AppGradient style={styles.container}>

      {/* --- Top Left Plate --- */}
      <Animated.View style={[styles.topLeftImage, topImageStyle]} pointerEvents="none">
        <View style={styles.tiltTop}>
          <SplashPlate size={width * 0.8} />
        </View>
      </Animated.View>

      {/* --- Center Content --- */}
      <View style={styles.centerContent}>

        {/* Top Divider */}
        <View style={styles.dividerContainer}>
          <View style={styles.line} />
          <Text style={styles.symbol}>@</Text>
          <View style={styles.line} />
        </View>

        {/* Main Title */}
        <Text
          style={styles.title}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.5}
          maxFontSizeMultiplier={1}
        >
          FreshBhoj
        </Text>

        {/* Tagline */}
        <Text
          style={styles.tagline}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          maxFontSizeMultiplier={1}
        >
          Where Freshness Meets Flavor.
        </Text>

        {/* Bottom Divider */}
        <View style={styles.dividerContainer}>
          <View style={styles.line} />
          <Text style={styles.symbol}>@</Text>
          <View style={styles.line} />
        </View>

      </View>

      {/* --- Bottom Right Plate --- */}
      <Animated.View style={[styles.bottomRightImage, bottomImageStyle]} pointerEvents="none">
        <View style={styles.tiltBottom}>
          <SplashPlate size={width * 0.8} />
        </View>
      </Animated.View>

    </AppGradient>
  );
};

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // --- Corner Images ---
  topLeftImage: {
    position: 'absolute',
    top: -70,
    left: -70,
    width: width * 0.8,
    height: width * 0.8,
  },
  bottomRightImage: {
    position: 'absolute',
    bottom: -60,
    right: -60,
    width: width * 0.8,
    height: width * 0.8,
  },

  tiltTop: { transform: [{ rotate: '-14deg' }] },
  tiltBottom: { transform: [{ rotate: '166deg' }] },

  // --- Center Text Block ---
  centerContent: {
    width: '90%',
    alignItems: 'center',
    zIndex: 1,
  },
  title: {
    fontFamily: theme.typography.fontFamilies.paytoneOne,
    fontSize: scale(54),
    color: theme.colors.palette.white,
    textAlign: 'center',
    alignSelf: 'stretch',
  },
  tagline: {
    color: theme.colors.palette.white,
    fontSize: theme.typography.fontSizes.lg,
    letterSpacing: 0.5,
    fontFamily: theme.typography.fontFamilies.plusJakartaSans.medium,
    textAlign: 'center',
    alignSelf: 'stretch',
  },

  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    opacity: 0.8,
  },
  line: {
    flex: 1,
    height: 1,
    backgroundColor: theme.colors.palette.white,
  },
  symbol: {
    color: theme.colors.palette.white,
    marginHorizontal: 10,
    fontSize: theme.typography.fontSizes.xl,
    fontFamily: theme.typography.fontFamilies.plusJakartaSans.bold,
  },
});

export default SplashScreen;