import React, { useCallback, useMemo, useState } from 'react';
import OptimizedImage from '@components/OptimizedImage';
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { ArrowRight } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import PressableScale from '@animations/PressableScale';
import { theme as staticTheme } from '@app/theme/index';
import { useTheme } from '@app/theme/useTheme';
import type { HomeBanner, HomeBannerPlacement } from '@api/types';
import type { PrivateNavigation } from '@app/navigation/navigation.types';
import { useAuthStore } from '@features/authentication/store/authStore';
import { useHomeBanners } from '../hooks/useHomeBanners';
import { openBanner } from '../utils/openBanner';

const GAP = 12;
const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

interface HomeBannersProps {
  placement: HomeBannerPlacement;
}

/**
 * Server-driven promo banners for one Home slot. A single banner is shown full
 * width, several become a snap carousel. Renders nothing while loading, when
 * the request fails or when there are none, so no gap is left on Home.
 */
const HomeBanners: React.FC<HomeBannersProps> = ({ placement }) => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<PrivateNavigation>();
  const city = useAuthStore((s) => s.location.city);
  const { width } = useWindowDimensions();
  const { data } = useHomeBanners(placement, city || undefined);
  const [active, setActive] = useState(0);

  const banners = useMemo(
    () => (data ?? []).slice().sort((a, b) => a.sortOrder - b.sortOrder),
    [data],
  );

  const cardWidth = width - theme.layout.screenPadding * 2;
  const snap = cardWidth + GAP;

  const onScrollEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      setActive(Math.round(e.nativeEvent.contentOffset.x / snap));
    },
    [snap],
  );

  if (banners.length === 0) return null;

  const gradientFor = (banner: HomeBanner): string[] => {
    const from = banner.gradientFrom && HEX.test(banner.gradientFrom) ? banner.gradientFrom : null;
    const to = banner.gradientTo && HEX.test(banner.gradientTo) ? banner.gradientTo : null;
    if (from && to) return [from, to];
    if (from || to) return [from ?? to!, from ?? to!];
    return [...theme.colors.gradients.brand];
  };

  const renderCard = (banner: HomeBanner) => {
    const content = (
      <>
        <View style={styles.copy}>
          <Text style={styles.title} numberOfLines={2}>
            {banner.title}
          </Text>
          {banner.subtitle ? (
            <Text style={styles.subtitle} numberOfLines={2}>
              {banner.subtitle}
            </Text>
          ) : null}
          {banner.ctaLabel ? (
            <View style={styles.cta}>
              <Text style={styles.ctaText}>{banner.ctaLabel}</Text>
              <ArrowRight size={14} color={ON_LIGHT} strokeWidth={2.8} />
            </View>
          ) : null}
        </View>
      </>
    );

    return (
      <PressableScale
        key={banner.id}
        onPress={() => openBanner(banner, navigation)}
        scaleTo={0.97}
        accessibilityRole="button"
        accessibilityLabel={[banner.title, banner.subtitle].filter(Boolean).join('. ')}
        style={{ width: cardWidth }}
      >
        <LinearGradient
          colors={gradientFor(banner)}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.card}
        >
          {banner.imageUrl ? (
            <>
              {/* If the photo can't load the gradient above stays: the banner text is never on a blank box. */}
              <OptimizedImage
                uri={banner.imageUrl}
                style={StyleSheet.absoluteFill}
                width={cardWidth}
                height={124}
                resizeMode="cover"
                fallback={<View />}
              />
              <LinearGradient
                colors={['rgba(0,0,0,0.62)', 'rgba(0,0,0,0.05)']}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={StyleSheet.absoluteFill}
              />
            </>
          ) : (
            <View pointerEvents="none" style={styles.orb} />
          )}
          {content}
        </LinearGradient>
      </PressableScale>
    );
  };

  if (banners.length === 1) {
    return <View style={styles.single}>{renderCard(banners[0])}</View>;
  }

  return (
    <View style={styles.wrap}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={snap}
        snapToAlignment="start"
        onMomentumScrollEnd={onScrollEnd}
        contentContainerStyle={styles.carousel}
      >
        {banners.map(renderCard)}
      </ScrollView>
      <View style={styles.dots} accessible={false}>
        {banners.map((banner, index) => (
          <View key={banner.id} style={[styles.dot, index === active ? styles.dotActive : null]} />
        ))}
      </View>
    </View>
  );
};

export default HomeBanners;

/** Banners are always dark or coloured in both themes, so their text is white. */
const ON_BRAND = staticTheme.colors.palette.white;
const ON_LIGHT = '#0B3D2A';

const createStyles = (theme: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    wrap: { marginTop: theme.spacing.xl },
    single: { marginTop: theme.spacing.xl, paddingHorizontal: theme.layout.screenPadding },
    carousel: { paddingHorizontal: theme.layout.screenPadding, gap: GAP },
    card: {
      minHeight: 124,
      justifyContent: 'center',
      padding: theme.spacing.lg,
      borderRadius: theme.radius.xxl,
      overflow: 'hidden',
      ...theme.elevation.primary,
    },
    orb: {
      position: 'absolute',
      width: 190,
      height: 190,
      borderRadius: 95,
      right: -50,
      top: -80,
      backgroundColor: theme.colors.overlay.glass,
      opacity: 0.3,
    },
    copy: { gap: 6, maxWidth: '85%' },
    title: { ...theme.text.h3, color: ON_BRAND },
    subtitle: { ...theme.text.bodySmall, color: ON_BRAND, opacity: 0.92 },
    cta: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 4,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: theme.radius.pill,
      backgroundColor: ON_BRAND,
    },
    ctaText: { color: ON_LIGHT, fontSize: 13, fontWeight: '800' },
    dots: {
      flexDirection: 'row',
      justifyContent: 'center',
      gap: 6,
      marginTop: theme.spacing.sm,
    },
    dot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: theme.colors.borders.subtle,
    },
    dotActive: { width: 16, backgroundColor: theme.colors.primary[600] },
  });
