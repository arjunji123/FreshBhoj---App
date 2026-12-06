/**
 * Central registry of react-query cache keys.
 *
 * Keeping them here (rather than inline strings at each call site) is what
 * makes invalidation reliable — `invalidateQueries({ queryKey: qk.cart.all })`
 * cannot silently miss a key that a screen spelled differently.
 */
export const qk = {
  config: ['config'] as const,
  pricingConfig: ['config', 'pricing'] as const,
  scheduleSlots: (kitchenId: string) => ['orders', 'schedule-slots', kitchenId] as const,
  home: {
    feed: ['home', 'feed'] as const,
    suggestions: ['home', 'suggestions'] as const,
    banners: (placement: string, city?: string) => ['home', 'banners', placement, city ?? ''] as const,
  },
  catalog: {
    categories: ['catalog', 'categories'] as const,
    cuisines: ['catalog', 'cuisines'] as const,
    goalTags: ['catalog', 'goalTags'] as const,
    areas: (search?: string) => ['catalog', 'areas', search ?? ''] as const,
    serviceability: (locality?: string, pincode?: string) =>
      ['catalog', 'serviceability', locality ?? '', pincode ?? ''] as const,
  },
  meals: {
    all: ['meals'] as const,
    list: (filters: Record<string, unknown>) => ['meals', 'list', filters] as const,
    trendingNearby: (filters: Record<string, unknown>) =>
      ['meals', 'trendingNearby', filters] as const,
    fit: ['meals', 'fit'] as const,
    detail: (id: string) => ['meals', 'detail', id] as const,
    similar: (id: string) => ['meals', 'similar', id] as const,
    favorites: ['meals', 'favorites'] as const,
    reviews: (id: string) => ['meals', id, 'reviews'] as const,
  },
  kitchens: {
    all: ['kitchens'] as const,
    list: (filters: Record<string, unknown>) => ['kitchens', 'list', filters] as const,
    detail: (idOrSlug: string) => ['kitchens', 'detail', idOrSlug] as const,
    media: (id: string) => ['kitchens', id, 'media'] as const,
    menu: (id: string) => ['kitchens', id, 'menu'] as const,
    reviews: (id: string) => ['kitchens', id, 'reviews'] as const,
    reviewSummary: (id: string) => ['kitchens', id, 'reviewSummary'] as const,
    following: ['kitchens', 'following'] as const,
    subscriptionPlans: (id: string) => ['kitchens', id, 'subscriptionPlans'] as const,
  },
  cart: {
    all: ['cart'] as const,
    detail: ['cart', 'detail'] as const,
    count: ['cart', 'count'] as const,
  },
  coupons: (itemsTotal?: number) => ['coupons', itemsTotal ?? 0] as const,
  addresses: {
    all: ['addresses'] as const,
    list: ['addresses', 'list'] as const,
    default: ['addresses', 'default'] as const,
  },
  orders: {
    all: ['orders'] as const,
    history: (status?: string[]) => ['orders', 'history', status ?? []] as const,
    active: ['orders', 'active'] as const,
    fitStreak: ['orders', 'fitStreak'] as const,
    detail: (id: string) => ['orders', 'detail', id] as const,
    tracking: (id: string) => ['orders', 'tracking', id] as const,
    support: (id: string) => ['orders', 'support', id] as const,
  },
  reels: {
    all: ['reels'] as const,
    feed: (feed: string, kitchenId?: string, cuisineId?: string, q?: string) =>
      ['reels', 'feed', feed, kitchenId ?? '', cuisineId ?? '', q ?? ''] as const,
    detail: (id: string) => ['reels', 'detail', id] as const,
    saved: ['reels', 'saved'] as const,
  },
  reviews: {
    pending: ['reviews', 'pending'] as const,
  },
  stories: {
    feed: (city?: string, limit?: number) => ['stories', 'feed', city ?? '', limit ?? 0] as const,
    forKitchen: (kitchenId: string) => ['stories', 'kitchen', kitchenId] as const,
  },
  support: {
    contact: ['support', 'contact'] as const,
    faqs: (category?: string) => ['support', 'faqs', category ?? ''] as const,
    notificationPreferences: ['support', 'notificationPreferences'] as const,
    profileStats: ['support', 'profileStats'] as const,
  },
  user: {
    me: ['user', 'me'] as const,
  },
  referral: {
    me: ['referral', 'me'] as const,
    history: ['referral', 'history'] as const,
  },
  subscriptions: {
    all: ['subscriptions'] as const,
    list: ['subscriptions', 'list'] as const,
    detail: (id: string) => ['subscriptions', 'detail', id] as const,
    /** Setup Plan wizard's price preview. Params include kitchenId/mealsPerDay/deliveryDays/billingCycle/paymentMethod/requestedCoins. */
    quote: (params: Record<string, unknown>) => ['subscriptions', 'quote', params] as const,
  },
  wallet: {
    /** Prefix for every wallet query — invalidate this after anything that moves money. */
    all: ['wallet'] as const,
    summary: ['wallet', 'summary'] as const,
    transactions: ['wallet', 'transactions'] as const,
    withdrawals: ['wallet', 'withdrawals'] as const,
  },
  notifications: {
    all: ['notifications'] as const,
    inbox: (category?: string) => ['notifications', 'inbox', category ?? 'all'] as const,
    unreadCount: ['notifications', 'unreadCount'] as const,
  },
  orderChat: {
    messages: (orderId: string) => ['orderChat', orderId, 'messages'] as const,
  },
  legal: {
    all: ['legal'] as const,
    doc: (key: string) => ['legal', key] as const,
  },
  paymentMethods: {
    cards: ['paymentMethods', 'cards'] as const,
    upi: ['paymentMethods', 'upi'] as const,
  },
} as const;
