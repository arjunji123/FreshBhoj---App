import React, { useMemo } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { ArrowRight } from 'lucide-react-native';
import PressableScale from '@animations/PressableScale';
import { useTheme } from '@app/theme/useTheme';
import { FIT } from '@features/fit/fit.constants';
import BrandGlow from '@components/BrandGlow';

const FIT_PHOTO = require('../../../../assets/images/photos/bowl.jpg');

interface FitAdBannerProps {
  onPress: () => void;
}

/** Home promo for the Fit tab (Bhoj Fit). Tapping jumps straight to it. */
const FitAdBanner: React.FC<FitAdBannerProps> = ({ onPress }) => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <PressableScale onPress={onPress} scaleTo={0.97} accessibilityRole="button" accessibilityLabel="Open Bhoj Fit: healthy macro-counted meals" style={styles.wrap}>
      <LinearGradient colors={[FIT.forest, FIT.deep, FIT.emerald]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.banner}>
        <BrandGlow radius={22} strength={0.28} />
        <View pointerEvents="none" style={styles.orb} />
        <View style={styles.copy}>
          <Text style={styles.title}>
            Eat clean.{'\n'}
            <Text style={styles.accent}>Train{'\u00A0'}smart.</Text>
          </Text>
          <Text style={styles.sub}>Macro-counted meals, your daily protein target and fit kitchens.</Text>
          <View style={styles.cta}>
            <Text style={styles.ctaText}>Open Bhoj Fit</Text>
            <ArrowRight size={14} color={FIT.forest} strokeWidth={2.8} />
          </View>
        </View>
        <View style={styles.art}>
          <Image source={FIT_PHOTO} style={styles.photo} resizeMode="cover" />
        </View>
      </LinearGradient>
    </PressableScale>
  );
};

export default FitAdBanner;

const createStyles = (theme: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    wrap: { marginHorizontal: theme.layout.screenPadding, marginTop: theme.spacing.xl },
    banner: { flexDirection: 'row', alignItems: 'center', padding: theme.spacing.lg, borderRadius: theme.radius.xxl, overflow: 'hidden', gap: theme.spacing.sm, ...theme.elevation.primary },
    orb: { position: 'absolute', width: 190, height: 190, borderRadius: 95, right: -50, top: -80, backgroundColor: FIT.lime, opacity: 0.15 },
    copy: { flex: 1, gap: 6 },
    title: { color: FIT.onHero, fontSize: 22, lineHeight: 26, fontWeight: '800', letterSpacing: -0.4 },
    accent: { color: FIT.lime },
    sub: { color: FIT.heroMuted, fontSize: 12, lineHeight: 17 },
    cta: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, paddingHorizontal: 14, paddingVertical: 8, borderRadius: theme.radius.pill, backgroundColor: FIT.lime },
    ctaText: { color: FIT.forest, fontSize: 13, fontWeight: '800' },
    art: { width: 112, height: 120, alignItems: 'center', justifyContent: 'center' },
    photo: { width: 108, height: 108, borderRadius: 54, borderWidth: 3, borderColor: FIT.lime },
  });
