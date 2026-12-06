import React, { useEffect, useState, useMemo } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronRight, ShoppingBag } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme as staticTheme } from '@app/theme/index';
import { formatCurrency } from '@utils/format';
import { useCart } from '@features/cart/hooks/useCart';
import { useAuthStore } from '@features/authentication/store/authStore';
import { getActiveRouteNames, navigationRef } from '@app/navigation/navigationRef';
import {
  TAB_BAR_HEIGHT,
  TAB_BAR_TOGGLE,
  useTabBarBottomGap,
  useTabBarVisibility,
} from '@app/navigation/private/tabBarVisibility';
import AppGradient from './AppGradient';
import { useTheme } from "@app/theme/useTheme";

export const GAP_ABOVE_BAR = staticTheme.spacing.md;
export const BAR_HEIGHT = 52;
/** Height of the My Orders / Meal Plans tab bar pinned to the bottom of the Orders screen. */
const ORDERS_TAB_HEIGHT = 64;
// Clears the raised Feed button that overhangs the top of the tab pill.
export const TAB_BAR_ABOVE_GAP = 40;

/** Extra bottom padding a scrollable screen should add so its own content
 * never sits behind the floating cart bar when the cart has items. */
export const MINI_CART_BAR_CLEARANCE = BAR_HEIGHT + GAP_ABOVE_BAR + staticTheme.spacing.lg;

// Screens that already own their own cart / checkout action at the bottom —
// a second floating bar there would just duplicate the primary CTA.
const HIDDEN_ROUTES = new Set([
  'Cart',
  'Checkout',
  'PaymentProcessing',
  'OrderConfirmation',
  'MealDetail',
  'ReelViewer',
  // Browse-and-discover tabs and the account tab: nothing should float over them.
  'Fit',
  'FoodFeed',
  'BhojuTab',
  'Profile',
  'Orders',
  'OrderDetail',
  'OrderTracking',
  'Favorites',
  'FavoritesHub',
  'FollowedKitchens',
  'WhatsNew',
  // Full-screen media: nothing should float over the picture.
  'KitchenStoryViewer',
  'KitchenGallery',
  'WriteReview',
  'Notifications',
  'NotificationInbox',
  // Forms and account screens: the bar would sit on top of their Save button.
  'Addresses',
  'AddressForm',
  'EditProfile',
  'Referral',
  'DeleteAccount',
  'PaymentMethods',
  'Preferences',
  'PrivacyPolicy',
  'TermsOfService',
  'RefundPolicy',
  'Support',
  'BhojuChat',
  'Wallet',
  'ManageSubscription',
  'SetupPlanChooseKitchen',
  'SetupPlanDetails',
  'SetupPlanDelivery',
  'SetupPlanReview',
  'Login',
  'OTP',
]);

/**
 * The persistent "N items · View Cart" row every screen in the app shares —
 * so adding a dish from Home, Search or a kitchen menu always has a visible,
 * one-tap way back to the cart, instead of a bare CTA link that looked like
 * plain text and was easy to miss.
 */
const MiniCartBar = () => {
    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isGuest = useAuthStore((s) => s.isGuest);
  const { data: cart } = useCart();
  const [routeNames, setRouteNames] = useState<string[]>([]);
  const tabBarGap = useTabBarBottomGap();
  const tabBarHidden = useTabBarVisibility((s) => s.hidden);
  const follow = useSharedValue(0);

  // Bottom tabs are only on screen when the focused route sits inside them.
  const isOnTabScreen = routeNames[0] === 'MainTabs';
  const collapsed = isOnTabScreen && tabBarHidden;

  useEffect(() => {
    follow.value = withTiming(collapsed ? 1 : 0, TAB_BAR_TOGGLE);
  }, [collapsed, follow]);

  // Resting place when there is no tab bar underneath: clear of the screen edge
  // and the system gesture area.
  const floorBottom = Math.max(insets.bottom, 24) + GAP_ABOVE_BAR;
  // How far the cart bar glides down when the tab bar slides away.
  const dropDistance = tabBarGap + TAB_BAR_HEIGHT + TAB_BAR_ABOVE_GAP - floorBottom;

  const followStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: follow.value * dropDistance }],
  }));

  useEffect(() => {
    const sync = () => {
      if (navigationRef.isReady()) setRouteNames(getActiveRouteNames(navigationRef.getRootState()));
    };
    sync();
    const unsubscribe = navigationRef.addListener('state', sync);
    return unsubscribe;
  }, []);

  if ((!isAuthenticated && !isGuest) || !cart || cart.isEmpty) return null;
  if (routeNames.some((name) => HIDDEN_ROUTES.has(name))) return null;

  // On tab screens the floating pill sits at `tabBarGap` from the bottom; the
  // cart bar rests above it and glides down to the pill's slot when it hides.
  // The Orders screen has its own bottom tabs, so the cart bar sits just above them.
  const isOnOrders = routeNames[routeNames.length - 1] === 'Orders';
  const bottom = isOnTabScreen
    ? tabBarGap + TAB_BAR_HEIGHT + TAB_BAR_ABOVE_GAP
    : isOnOrders
    ? insets.bottom + ORDERS_TAB_HEIGHT + GAP_ABOVE_BAR
    : floorBottom;

  return (
    <Animated.View style={[styles.wrap, { bottom }, isOnTabScreen ? followStyle : null]}>
    <Pressable
      onPress={() => navigationRef.isReady() && navigationRef.navigate('Cart')}
      accessibilityRole="button"
      accessibilityLabel={`View cart, ${cart.itemCount} items`}
    >
      <AppGradient
        colors={theme.colors.gradients.brand}
        locations={theme.colors.gradients.brandLocations}
        direction="diagonal"
        style={styles.bar}
      >
        <View style={styles.iconWrap}>
          <ShoppingBag size={16} color={theme.colors.text.inverse} strokeWidth={2.2} />
        </View>
        <Text style={[theme.text.label, styles.text]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
          {cart.itemCount} {cart.itemCount === 1 ? 'item' : 'items'} · {formatCurrency(cart.pricing.totalAmount)}
        </Text>
        <View style={styles.viewCartRow}>
          <Text style={[theme.text.buttonSmall, styles.viewCartText]} numberOfLines={1} maxFontSizeMultiplier={1.2}>View Cart</Text>
          <ChevronRight size={16} color={theme.colors.text.inverse} strokeWidth={2.6} />
        </View>
      </AppGradient>
    </Pressable>
    </Animated.View>
  );
};

export default MiniCartBar;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: theme.layout.screenPadding,
    right: theme.layout.screenPadding,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    height: BAR_HEIGHT,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radius.pill,
    ...theme.elevation.primary,
  },
  iconWrap: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    color: theme.colors.text.inverse,
  },
  viewCartRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  viewCartText: {
    color: theme.colors.text.inverse,
  },
});
