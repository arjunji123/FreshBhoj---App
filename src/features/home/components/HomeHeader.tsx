import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Bell, ChevronDown, Gift, MapPin, Search } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Extrapolation,
  FadeIn,
  FadeOut,
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
} from 'react-native-reanimated';
import FocusAwareStatusBar from '@components/FocusAwareStatusBar';
import AppGradient from '@components/AppGradient';
import GradientBorder from '@components/ui/GradientBorder';
import Logo from '@components/Logo';
import PressableScale from '@animations/PressableScale';
import { theme as staticTheme } from '@app/theme/index';
import { useAuthStore } from '@features/authentication/store/authStore';
import {
  HOME_COPY,
  SCROLL_THRESHOLD,
  SEARCH_HINTS,
  SEARCH_HINT_INTERVAL_MS,
  TOP_ROW_HEIGHT,
} from '../home.constants';
import type { HomeHeaderProps } from '../home.types';
import { useTheme } from '@app/theme/useTheme';
import { useThemeStore } from '@app/theme/themeStore';

/** The header is brand-teal in both themes, so its foreground is always white. */
const ON_BRAND = staticTheme.colors.palette.white;

/**
 * Brand-gradient header that collapses as the feed scrolls: the greeting and
 * location block fade and fold away, the curved bottom tightens, and the
 * search pill stays pinned — so search is always one tap away.
 */
const HomeHeader = ({
  scrollY,
  notificationCount = 0,
  onPressLocation,
  onPressSearch,
  onPressNotifications,
  onPressReferral,
  onExpandedHeight,
}: HomeHeaderProps) => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const isDark = useThemeStore((s) => s.resolvedScheme === 'dark');
  const insets = useSafeAreaInsets();
  const location = useAuthStore((s) => s.location);
  const searchRef = useRef<View>(null);
  const [hintIndex, setHintIndex] = useState(0);
  // Status-bar icons are white over the green wash; once it fades they follow the page colour.
  const [collapsed, setCollapsed] = useState(false);
  useAnimatedReaction(
    () => scrollY.value > SCROLL_THRESHOLD * 0.6,
    (isCollapsed, prev) => {
      if (isCollapsed !== prev) runOnJS(setCollapsed)(isCollapsed);
    },
  );

  useEffect(() => {
    const id = setInterval(
      () => setHintIndex((i) => (i + 1) % SEARCH_HINTS.length),
      SEARCH_HINT_INTERVAL_MS,
    );
    return () => clearInterval(id);
  }, []);

  const locationLabel = location.locality || location.address || 'Set your area';

  const handlePressSearch = useCallback(() => {
    const node = searchRef.current;
    if (!node) {
      onPressSearch?.({ x: 0, y: 0, width: 0, height: 0 });
      return;
    }
    node.measureInWindow((x, y, width, height) => onPressSearch?.({ x, y, width, height }));
  }, [onPressSearch]);

  const topRowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, SCROLL_THRESHOLD * 0.7], [1, 0], Extrapolation.CLAMP),
    height: interpolate(
      scrollY.value,
      [0, SCROLL_THRESHOLD],
      [TOP_ROW_HEIGHT, 0],
      Extrapolation.CLAMP,
    ),
    marginBottom: interpolate(scrollY.value, [0, SCROLL_THRESHOLD], [0, -theme.spacing.md], Extrapolation.CLAMP),
    transform: [
      { translateY: interpolate(scrollY.value, [0, SCROLL_THRESHOLD], [0, -8], Extrapolation.CLAMP) },
    ],
    overflow: 'hidden' as const,
  }));

  const containerStyle = useAnimatedStyle(() => {
    // Fades the lower, light part of the gradient into a hairline once the page scrolls.
    const lift = interpolate(scrollY.value, [0, SCROLL_THRESHOLD], [0, 1], Extrapolation.CLAMP);
    return { opacity: 1 - lift * 0 };
  });

  // The green wash only belongs to the expanded header; once scrolled, just the search bar stays.
  const washStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, SCROLL_THRESHOLD], [1, 0], Extrapolation.CLAMP),
  }));

  // Without the wash the feed would scroll straight under the clock and battery icons.
  const statusScrimStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, SCROLL_THRESHOLD], [0, 1], Extrapolation.CLAMP),
  }));

  return (
    <Animated.View
      style={[styles.shadow, containerStyle]}
      onLayout={(e) => {
        if (scrollY.value < 1) onExpandedHeight?.(e.nativeEvent.layout.height);
      }}
    >
      <FocusAwareStatusBar
        barStyle={collapsed && !isDark ? 'dark-content' : 'light-content'}
        backgroundColor="transparent"
        translucent
      />
      <View style={[styles.container, { paddingTop: insets.top + theme.spacing.md }]}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, washStyle]}>
          <AppGradient
            colors={[
              theme.colors.primary[900],
              theme.colors.primary[600],
              theme.colors.primary[400],
              `${theme.colors.surface.pageSolid}00`,
            ]}
            locations={[0, 0.38, 0.72, 1]}
            glow
            direction="vertical"
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
        <Animated.View pointerEvents="none" style={[styles.statusScrim, { height: insets.top }, statusScrimStyle]} />

        <Animated.View style={[styles.topRow, topRowStyle]}>
          <PressableScale
            style={styles.locationContainer}
            onPress={onPressLocation}
            scaleTo={0.98}
            haptic={false}
            accessibilityRole="button"
            accessibilityLabel="Change delivery area"
          >
            <Logo size="md" variant="inverse" style={styles.logo} />
            <View style={styles.addressRow}>
              <MapPin size={14} color={ON_BRAND} strokeWidth={2.4} />
              <Text style={[theme.text.label, styles.address]} numberOfLines={1}>
                {locationLabel}
              </Text>
              <ChevronDown size={14} color={ON_BRAND} strokeWidth={2.6} />
            </View>
          </PressableScale>

          <View style={styles.actions}>
            <PressableScale
              onPress={onPressReferral}
              style={styles.iconButton}
              hitSlop={theme.layout.hitSlop}
              accessibilityRole="button"
              accessibilityLabel="Refer and earn"
            >
              <Gift size={18} color={ON_BRAND} strokeWidth={2.2} />
              <View style={styles.accentDot} />
            </PressableScale>

            <PressableScale
              style={styles.iconButton}
              hitSlop={theme.layout.hitSlop}
              onPress={onPressNotifications}
              accessibilityRole="button"
              accessibilityLabel={
                notificationCount > 0 ? `Notifications, ${notificationCount} unread` : 'Notifications'
              }
            >
              <Bell size={18} color={ON_BRAND} strokeWidth={2.2} />
              {notificationCount > 0 ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{notificationCount > 9 ? '9+' : notificationCount}</Text>
                </View>
              ) : null}
            </PressableScale>
          </View>
        </Animated.View>

        <View ref={searchRef} collapsable={false} style={styles.searchWrap}>
        <GradientBorder radius={theme.radius.pill} glow innerStyle={{ overflow: 'visible' }}>
        <PressableScale
          onPress={handlePressSearch}
          scaleTo={0.985}
          haptic={false}
          accessibilityRole="search"
          accessibilityLabel={`Search. ${SEARCH_HINTS[hintIndex]}`}
          style={styles.searchBar}
        >
          <View style={styles.searchInner}>
            <View style={styles.hintWrap}>
              <Animated.Text
                key={hintIndex}
                entering={FadeIn.duration(380)}
                exiting={FadeOut.duration(260)}
                style={[theme.text.body, styles.searchPlaceholder]}
                numberOfLines={1}
              >
                {SEARCH_HINTS[hintIndex] ?? HOME_COPY.searchPlaceholder}
              </Animated.Text>
            </View>
            <View style={styles.searchIconWrap}>
              <Search size={16} color={theme.colors.text.brand} strokeWidth={2.4} />
            </View>
          </View>
        </PressableScale>
        </GradientBorder>
        </View>
      </View>
    </Animated.View>
  );
};

export default HomeHeader;

const createStyles = (theme: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    shadow: {
      // Floats over the feed: no band of its own, the page scrolls underneath.
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      zIndex: 10,
    },
    statusScrim: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      backgroundColor: theme.colors.surface.pageSolid,
    },
    container: {
      paddingHorizontal: theme.layout.screenPadding,
      paddingBottom: theme.spacing.md,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.md,
    },
    locationContainer: {
      flex: 1,
      gap: 2,
    },
    logo: {
      alignSelf: 'flex-start',
    },
    addressRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    address: {
      color: ON_BRAND,
      opacity: 0.9,
      flexShrink: 1,
    },
    actions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    iconButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: 'rgba(255,255,255,0.16)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    accentDot: {
      position: 'absolute',
      top: 8,
      right: 9,
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: theme.colors.amber[300],
    },
    badge: {
      position: 'absolute',
      top: 2,
      right: 1,
      minWidth: 16,
      height: 16,
      paddingHorizontal: 4,
      borderRadius: 8,
      backgroundColor: theme.colors.amber[500],
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeText: {
      ...theme.text.caption,
      fontSize: 9,
      lineHeight: 12,
      color: ON_BRAND,
    },
    searchBar: {
      height: 54,
      backgroundColor: theme.colors.surface.base,
      borderRadius: theme.radius.pill,
      paddingHorizontal: theme.spacing.sm,
      justifyContent: 'center',
    },
    searchWrap: {
      marginTop: theme.spacing.lg,
    },
    searchInner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
      // the placeholder starts the bar now that the icon sits on the right
      paddingLeft: theme.spacing.md,
    },
    searchIconWrap: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.surface.brandWash,
    },
    hintWrap: {
      flex: 1,
      height: 24,
      justifyContent: 'center',
    },
    searchPlaceholder: {
      position: 'absolute',
      left: 0,
      right: 0,
      color: theme.colors.text.tertiary,
    },
  });
