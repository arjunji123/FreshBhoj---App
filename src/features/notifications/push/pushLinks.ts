import { kitchensApi } from '@api';
import type { PushAudience } from './pushProvider';

/** A navigation instruction: which route to open and with what params. */
export interface PushTarget {
  name: string;
  params?: Record<string, unknown>;
}

const SAFE_PATH = /^\/(?!\/)[A-Za-z0-9/_\-?=&.%]{0,200}$/;

/**
 * Maps the in-app path carried by a broadcast / push (the same whitelisted paths the admin can pick, see the backend's
 * broadcasts service) to a customer-app route. Unknown or malformed links return null so a bad payload can never crash
 * the navigator or open an external URL.
 */
export function resolveCustomerTarget(link: string | null | undefined): PushTarget | null {
  if (!link || !SAFE_PATH.test(link)) return null;
  const path = link.split('?')[0].replace(/\/+$/, '') || '/';
  const parts = path.split('/').filter(Boolean);
  const [head, id] = parts;
  if (parts.length > 2) return null;
  switch (head) {
    case 'orders':
      return id ? { name: 'OrderTracking', params: { orderId: id } } : { name: 'Orders', params: { tab: 'orders' } };
    case 'subscriptions':
      return id ? { name: 'ManageSubscription', params: { subscriptionId: id } } : { name: 'Orders', params: { tab: 'subscriptions' } };
    case 'wallet':
      return id ? null : { name: 'Wallet' };
    case 'cart':
      return id ? null : { name: 'Cart' };
    case 'referral':
      return id ? null : { name: 'Referral' };
    case 'notifications':
      return id ? null : { name: 'NotificationInbox' };
    case 'meal':
      return id ? { name: 'MealDetail', params: { mealId: id } } : null;
    case 'k':
      // The profile screen needs the kitchen id; the slug is resolved asynchronously by `resolveCustomerTargetAsync`.
      return id ? { name: 'KitchenProfile', params: { kitchenId: id } } : null;
    case 'explore':
      return id ? null : { name: 'MainTabs', params: { screen: 'Home' } };
    case 'feed':
      return id ? null : { name: 'MainTabs', params: { screen: 'FoodFeed' } };
    case 'profile':
      return id ? null : { name: 'MainTabs', params: { screen: 'Profile' } };
    default:
      return null;
  }
}

/** Like `resolveCustomerTarget`, but turns a `/k/<slug>` link into the real kitchen id first (the API accepts either). */
export async function resolveCustomerTargetAsync(link: string | null | undefined): Promise<PushTarget | null> {
  const target = resolveCustomerTarget(link);
  if (target?.name !== 'KitchenProfile') return target;
  try {
    const kitchen = await kitchensApi.detail(String((target.params as { kitchenId: string }).kitchenId));
    return { name: 'KitchenProfile', params: { kitchenId: kitchen.id, kitchenName: kitchen.name } };
  } catch {
    return null; // kitchen gone or not live: stay where we are
  }
}

/** Kitchen-partner app routes for the whitelisted `/partner/...` links. */
export function resolveKitchenTarget(link: string | null | undefined): PushTarget | null {
  if (!link || !SAFE_PATH.test(link)) return null;
  switch (link.split('?')[0].replace(/\/+$/, '')) {
    case '/partner/dashboard':
      return { name: 'KitchenTabs', params: { screen: 'KitchenDashboard' } };
    case '/partner/orders':
      return { name: 'KitchenTabs', params: { screen: 'KitchenOrders' } };
    case '/partner/menu':
      return { name: 'KitchenTabs', params: { screen: 'KitchenMenu' } };
    case '/partner/notifications':
      return { name: 'Notifications' };
    case '/partner/reviews':
      return { name: 'KitchenReviews' };
    case '/partner/payouts':
      return { name: 'Payouts' };
    case '/partner/subscriptions':
      return { name: 'Subscribers' };
    default:
      return null;
  }
}

/** The target for a push payload, by app audience. */
export async function resolvePushTarget(audience: PushAudience, link: string | null | undefined): Promise<PushTarget | null> {
  return audience === 'kitchen' ? resolveKitchenTarget(link) : resolveCustomerTargetAsync(link);
}
