import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useThemeStore } from '@app/theme/themeStore';

/** The dark-mode page: the FreshBhoj dark profile-picture gradient (deep green, glow top-right, faint mint bottom-left). */
export const DARK_PAGE_SOLID = '#0A241C';

export const DarkBackdrop: React.FC = React.memo(() => (
  <View style={StyleSheet.absoluteFill} pointerEvents="none">
    <Svg width="100%" height="100%" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id="dbBase" x1="0.15" y1="0" x2="0.85" y2="1">
          <Stop offset="0" stopColor="#0E3A2D" />
          <Stop offset="0.5" stopColor="#0A241C" />
          <Stop offset="1" stopColor="#071812" />
        </LinearGradient>
        <RadialGradient id="dbGlow" cx="0.92" cy="0.06" rx="0.85" ry="0.5" fx="0.92" fy="0.06">
          <Stop offset="0" stopColor="#12865F" stopOpacity="0.5" />
          <Stop offset="1" stopColor="#12865F" stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id="dbMint" cx="0.05" cy="0.96" rx="0.8" ry="0.4" fx="0.05" fy="0.96">
          <Stop offset="0" stopColor="#2BBE82" stopOpacity="0.2" />
          <Stop offset="1" stopColor="#2BBE82" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#dbBase)" />
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#dbGlow)" />
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#dbMint)" />
    </Svg>
  </View>
));
DarkBackdrop.displayName = 'DarkBackdrop';

interface LayoutProps {
  children: React.ReactElement;
  route: { name: string };
  options?: { presentation?: string };
}

/**
 * `screenLayout` for the navigators: in dark mode every screen gets its own copy of the gradient
 * behind it (so push/pop transitions never show a seam), and the screens themselves paint the
 * transparent `surface.page` on top. Light mode and transparent modals are left untouched.
 */
const DarkLayer: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const isDark = useThemeStore((st) => st.resolvedScheme) === 'dark';
  // Same tree in both schemes so toggling the theme never remounts (and resets) the screen.
  return (
    <View style={isDark ? styles.flex : styles.plain}>
      {isDark ? <DarkBackdrop /> : null}
      {children}
    </View>
  );
};

// React Navigation calls `screenLayout` as a plain function inside the navigator's render, so it must
// not use hooks itself — the hook lives in the DarkLayer component instead.
export const ThemedScreenLayout = ({ children, options }: LayoutProps) => {
  if (options?.presentation === 'transparentModal') return children;
  return <DarkLayer>{children}</DarkLayer>;
};

const styles = StyleSheet.create({ plain: { flex: 1 }, flex: { flex: 1, backgroundColor: DARK_PAGE_SOLID } });
