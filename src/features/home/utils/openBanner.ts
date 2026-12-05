import { Linking } from 'react-native';
import type { HomeBanner } from '@api/types';
import type { PrivateNavigation, PrivateStackParamList } from '@app/navigation/navigation.types';

/**
 * Route names a server banner may open, keyed by the (lower-cased) name the
 * backend may send. Anything not listed is ignored, so a bad banner can never
 * crash the navigator. `Referral` is the real Refer & Earn screen.
 */
const ROUTES: Record<string, keyof PrivateStackParamList> = {
  referral: 'Referral',
  refer: 'Referral',
  wallet: 'Wallet',
  orders: 'Orders',
  addresses: 'Addresses',
  cart: 'Cart',
  support: 'Support',
  whatsnew: 'WhatsNew',
  favorites: 'FavoritesHub',
  favoriteshub: 'FavoritesHub',
  notificationinbox: 'NotificationInbox',
  paymentmethods: 'PaymentMethods',
  preferences: 'Preferences',
};

const TABS: Record<string, 'Home' | 'Fit' | 'FoodFeed' | 'Profile'> = {
  home: 'Home',
  fit: 'Fit',
  foodfeed: 'FoodFeed',
  profile: 'Profile',
};

/** Runs a banner's tap action. Silently does nothing when the target is missing or unknown. */
export function openBanner(banner: HomeBanner, navigation: PrivateNavigation) {
  const target = banner.ctaTarget?.trim();

  switch (banner.ctaType) {
    case 'BHOJ_FIT':
      navigation.navigate('MainTabs', { screen: 'Fit' });
      return;
    case 'SUBSCRIPTIONS':
      navigation.navigate('Orders', { tab: 'subscriptions' });
      return;
    case 'MEAL':
      if (target) navigation.navigate('MealDetail', { mealId: target });
      return;
    case 'KITCHEN':
      if (target) navigation.navigate('KitchenProfile', { kitchenId: target });
      return;
    case 'CATEGORY':
      // The target is the category slug; the page falls back to it for a title.
      if (target) navigation.navigate('CategoryMeals', { slug: target, name: target.replace(/-/g, ' ') });
      return;
    case 'URL':
      if (target && /^https?:\/\//i.test(target)) Linking.openURL(target).catch(() => undefined);
      return;
    case 'ROUTE': {
      if (!target) return;
      const key = target.toLowerCase().replace(/[\s_-]/g, '');
      const tab = TABS[key];
      if (tab) {
        navigation.navigate('MainTabs', { screen: tab });
        return;
      }
      const route = ROUTES[key];
      // Only parameter-less screens are reachable this way.
      if (route) (navigation.navigate as (name: string) => void)(route);
      return;
    }
    default:
      return;
  }
}
