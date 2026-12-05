import React, { useMemo } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from "@app/theme/useTheme";

interface StickyBarProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * Bottom action bar that stays put while the page scrolls (Add to Cart,
 * Proceed to Checkout, Place Order). Owns the bottom safe-area inset so the
 * button never sits under the home indicator.
 *
 * The floor below is a real minimum clearance (an Android 3-button nav bar
 * is ~48dp, a gesture bar ~24-32dp) — not a design-spacing token — so it
 * still protects the button even on a device/OS combination where
 * `insets.bottom` under-reports the actual system bar height.
 */
const MIN_BOTTOM_CLEARANCE = 24;

const StickyBar: React.FC<StickyBarProps> = ({ children, style }) => {
    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.bar,
        { paddingBottom: Math.max(insets.bottom, MIN_BOTTOM_CLEARANCE) },
        style,
      ]}
    >
      {children}
    </View>
  );
};

export default StickyBar;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  bar: {
    backgroundColor: theme.colors.surface.base,
    paddingHorizontal: theme.layout.screenPadding,
    paddingTop: theme.spacing.md,
    // No hard top line: only a soft lift, so the list above flows into the bar instead of ending on an edge.
    ...theme.elevation.bar,
    elevation: 6,
  },
});
