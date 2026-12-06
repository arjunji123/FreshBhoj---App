import { apiClient } from '../client';
import type { Cart, Coupon, PriceBreakdown } from '../types';

export interface AddCartItemInput {
  mealId: string;
  quantity?: number;
  customizationIds?: string[];
  specialInstructions?: string;
  /** Set after the user confirms the "clear cart?" prompt on a kitchen conflict. */
  replaceCart?: boolean;
  /** Set when this add-to-cart came from tapping a shoppable Kitchen Story. */
  sourceStoryId?: string;
  /** Set when this add-to-cart came from a shoppable Food Feed reel, so the order is attributed to it. */
  sourceReelId?: string;
}

export const cartApi = {
  get: () => apiClient.get<Cart>('/customer/cart'),

  count: () => apiClient.get<{ itemCount: number; lineCount: number }>('/customer/cart/count'),

  addItem: (input: AddCartItemInput) => apiClient.post<Cart>('/customer/cart/items', input),

  updateItem: (itemId: string, input: { quantity: number; specialInstructions?: string }) =>
    apiClient.patch<Cart>(`/customer/cart/items/${itemId}`, input),

  removeItem: (itemId: string) => apiClient.delete<Cart>(`/customer/cart/items/${itemId}`),

  clear: () => apiClient.delete<Cart>('/customer/cart'),

  applyCoupon: (code: string) => apiClient.post<Cart>('/customer/cart/coupon', { code }),

  removeCoupon: () => apiClient.delete<Cart>('/customer/cart/coupon'),

  /** No body — redeems the most the cart currently qualifies for. */
  applyCoins: () => apiClient.post<Cart>('/customer/cart/coins'),

  removeCoins: () => apiClient.delete<Cart>('/customer/cart/coins'),
};

/**
 * Public price quote (`POST /cart/quote`, no auth, nothing saved). Uses the
 * same pricing helpers the server charges with, so a guest sees the real
 * delivery fee and tax.
 */
export interface CartQuoteInput {
  kitchenId?: string;
  items: Array<{ mealId: string; quantity?: number; customizationIds?: string[] }>;
  couponCode?: string;
}

export interface CartQuote {
  kitchen: {
    id: string;
    name: string;
    slug: string;
    logoUrl: string | null;
    isVerified: boolean;
    rating: number | null;
    prepTimeMins: number | null;
    isOpenNow: boolean;
  } | null;
  items: Array<{
    mealId: string;
    name: string;
    image: string | null;
    foodType: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    isAvailable: boolean;
  }>;
  itemCount: number;
  coupon: { code: string | null; title: string | null; discount: number; invalidReason: string | null };
  pricing: PriceBreakdown;
  checkout: { canCheckout: boolean; blockers: string[] };
  paymentsEnabled: boolean;
}

export const cartQuoteApi = {
  quote: (input: CartQuoteInput) => apiClient.post<CartQuote>('/cart/quote', input, { skipAuth: true }),
};

export const couponsApi = {
  list: (itemsTotal = 0) => apiClient.get<Coupon[]>('/coupons', { query: { itemsTotal } }),
};
