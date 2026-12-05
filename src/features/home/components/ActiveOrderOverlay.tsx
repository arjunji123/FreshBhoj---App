import React from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { OrderDetail } from '@api/types';
import { useCart } from '@features/cart/hooks/useCart';
import {
  TAB_BAR_HEIGHT,
  TAB_BAR_TOGGLE,
  useTabBarBottomGap,
  useTabBarVisibility,
} from '@app/navigation/private/tabBarVisibility';
import { BAR_HEIGHT, GAP_ABOVE_BAR, TAB_BAR_ABOVE_GAP } from '@components/MiniCartBar';
import { useTheme } from '@app/theme/useTheme';
import ActiveOrderStrip from './ActiveOrderStrip';

/** Height the overlay occupies, so a scroll view can leave room for it. */
export const ACTIVE_ORDER_CLEARANCE = 72;

/**
 * The "Order placed / Arriving in…" bar. Floats above the bottom tabs exactly
 * like the cart bar (and stacks above it when the cart has items), instead of
 * sitting inside the Home feed.
 */
const ActiveOrderOverlay: React.FC<{ order: OrderDetail; onPress: () => void }> = ({ order, onPress }) => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const tabBarGap = useTabBarBottomGap();
  const tabBarHidden = useTabBarVisibility((s) => s.hidden);
  const { data: cart } = useCart();
  const follow = useSharedValue(0);

  useEffect(() => {
    follow.value = withTiming(tabBarHidden ? 1 : 0, TAB_BAR_TOGGLE);
  }, [tabBarHidden, follow]);

  const floorBottom = Math.max(insets.bottom, 24) + GAP_ABOVE_BAR;
  const dropDistance = tabBarGap + TAB_BAR_HEIGHT + TAB_BAR_ABOVE_GAP - floorBottom;
  const followStyle = useAnimatedStyle(() => ({ transform: [{ translateY: follow.value * dropDistance }] }));

  const cartHasItems = Boolean(cart && !cart.isEmpty);
  const bottom =
    tabBarGap + TAB_BAR_HEIGHT + TAB_BAR_ABOVE_GAP + (cartHasItems ? BAR_HEIGHT + GAP_ABOVE_BAR : 0);

  return (
    <Animated.View
      style={[styles.wrap, { bottom, left: theme.layout.screenPadding, right: theme.layout.screenPadding }, followStyle]}
      pointerEvents="box-none"
    >
      <ActiveOrderStrip order={order} onPress={onPress} />
    </Animated.View>
  );
};

const styles = StyleSheet.create({ wrap: { position: 'absolute' } });

export default ActiveOrderOverlay;
