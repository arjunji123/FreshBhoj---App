import type { NavigatorScreenParams } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { GoalTag, KitchenStoryGroup, PaymentMethod, StoryItem } from '@api/types';
import type { ReelFeedType } from '@api/endpoints/reels.api';

/** Screens available before sign-in. */
export type PublicStackParamList = {
  Onboarding: undefined;
  /** `intent: 'KITCHEN'` skips the account-type lookup and goes straight to a kitchen OTP. */
  Login: { intent?: 'KITCHEN' } | undefined;
  OTP: { phoneNumber: string; accountType?: 'KITCHEN' | 'CUSTOMER' };
  OTPSuccess: undefined;
  PersonalDetails: undefined;
};

/** The five bottom tabs. `BhojuTab` is a placeholder slot: pressing it opens the `BhojuChat` stack screen (Orders are reached from Profile). */
export type MainTabParamList = {
  Home: undefined;
  Fit: undefined;
  FoodFeed: undefined;
  BhojuTab: undefined;
  Profile: undefined;
};

/** Everything reachable once signed in. */
export type PrivateStackParamList = {
  MainTabs: NavigatorScreenParams<MainTabParamList>;

  /** Search overlay (transparent modal over the current tab). */
  Search:
    | {
        query?: string;
        goalTag?: GoalTag;
        category?: string;
        categoryName?: string;
        /** Window rect of the tapped search bar; the overlay grows out of it. */
        origin?: { x: number; y: number; width: number; height: number };
      }
    | undefined;
  /** One-time orders + subscriptions. */
  Orders: { tab?: 'orders' | 'subscriptions' } | undefined;

  // Discovery
  MealDetail: { mealId: string; mealName?: string; /** Set when opened from a Food Feed reel, so the order is attributed to it. */ sourceReelId?: string };
  /** Dishes of one meal category (Breakfast, Lunch…), opened from the Home tiles. */
  CategoryMeals: { slug: string; name: string };
  KitchenProfile: { kitchenId: string; kitchenName?: string };
  KitchenGallery: { kitchenId: string; initialIndex?: number };
  KitchenReviews: { kitchenId: string; kitchenName?: string };
  KitchenStoryViewer: { kitchenId: string; kitchenName: string; kitchenLogoUrl?: string | null; items: StoryItem[]; initialIndex?: number; groups?: KitchenStoryGroup[]; groupIndex?: number };
  ReelViewer: { reelId?: string; kitchenId?: string; feed?: ReelFeedType; cuisineId?: string };
  FavoritesHub: undefined;
  Favorites: undefined;
  FollowedKitchens: undefined;

  // Ordering
  Cart: undefined;
  Checkout: undefined;
  PaymentProcessing: { orderId: string; paymentMethod: PaymentMethod };
  OrderConfirmation: { orderId: string };
  OrderTracking: { orderId: string };
  OrderDetail: { orderId: string };
  /** Customer <-> kitchen chat for one order. */
  OrderChat: { orderId: string; orderNumber?: string; kitchenName?: string };
  /** "Get help with this order": ticket + conversation with FreshBhoj support. */
  OrderHelp: { orderId: string; orderNumber?: string };
  WriteReview: {
    orderId?: string;
    kitchenId: string;
    kitchenName?: string;
    mealId?: string;
    mealName?: string;
    mealImage?: string | null;
  };

  // Account
  Addresses: { selectMode?: boolean } | undefined;
  AddressForm: { addressId?: string } | undefined;
  Support: undefined;
  WhatsNew: undefined;
  /** Bhoju, the customer food buddy chat. Open to guests too. */
  BhojuChat: undefined;
  /** Notification preferences (what to be told about). */
  Notifications: undefined;
  /** The inbox itself — order updates, kitchen messages, wallet and subscription activity. */
  NotificationInbox: undefined;
  EditProfile: undefined;
  Referral: undefined;
  DeleteAccount: undefined;

  // Subscriptions
  ManageSubscription: { subscriptionId: string };

  // Bespoke Setup Plan wizard — kitchen choice → plan details → delivery →
  // review, each its own `Stack.Screen` (not one screen with internal step
  // state). Cross-step state lives in `useSetupPlanStore`, not route params.
  SetupPlanChooseKitchen: undefined;
  SetupPlanDetails: undefined;
  SetupPlanDelivery: undefined;
  SetupPlanReview: undefined;

  // Customer prepaid wallet — reachable from Profile, not a bottom tab.
  Wallet: undefined;

  // Saved cards, UPI IDs and the wallet balance in one place. Reachable from
  // Profile and from Support's Help Center.
  PaymentMethods: undefined;

  // App-wide Appearance (System/Light/Dark) + a link-through to Notifications.
  // Reachable from Profile.
  Preferences: undefined;

  // Static legal content — same copy as the signup consent sheet
  // (`legalContent.ts`), rendered as a full page instead of a bottom sheet.
  PrivacyPolicy: undefined;
  TermsOfService: undefined;
  RefundPolicy: undefined;

  // Kitchen-partner registration entry point. A signed-in customer stays
  // signed in while doing this — kitchen auth is a wholly separate session
  // (see `kitchenAuthStore`) — so this pushes the *same* Login/OTP screens
  // used pre-login onto this stack instead of swapping the app's root
  // navigator, which would sign the customer out of this stack entirely.
  Login: { intent?: 'KITCHEN' } | undefined;
  OTP: { phoneNumber: string; accountType?: 'KITCHEN' | 'CUSTOMER' };
};

export type PrivateNavigation = NativeStackNavigationProp<PrivateStackParamList>;
export type PublicNavigation = NativeStackNavigationProp<PublicStackParamList>;

/** The kitchen-partner app's six bottom tabs. */
export type KitchenTabParamList = {
  KitchenDashboard: undefined;
  KitchenOrders: undefined;
  KitchenMenu: undefined;
  KitchenStories: undefined;
  KitchenReels: undefined;
  KitchenProfile: undefined;
};

/** Everything reachable once signed in as a kitchen partner. */
export type KitchenPartnerStackParamList = {
  KitchenTabs: NavigatorScreenParams<KitchenTabParamList>;
  KitchenMealForm: { mealId?: string } | undefined;
  KitchenDeleteAccount: undefined;
  FssaiAssistance: undefined;
  BhojAiChat: undefined;
  Notifications: undefined;
  Payouts: undefined;
  KitchenTimings: undefined;
  UploadGuide: undefined;
  /** `orderNumber` is optional — purely so the chat header can show "#1234" without an extra fetch (there's no order-detail endpoint yet). */
  OrderChat: { orderId: string; orderNumber?: string };
  AdsCampaigns: undefined;
  AdsCampaignDetail: { campaignId: string };
  Subscribers: undefined;
  SubscriberDetail: { subscriptionId: string };
  ManagePlans: undefined;
  KitchenCoupons: undefined;
  Wallet: undefined;
  AdsInsights: undefined;
  SuggestionDetail: { suggestionId: string };
  SuggestionHistory: undefined;
  PremiumPlans: undefined;
  PremiumSubscriptionDetail: undefined;
  KitchenReviews: undefined;
  KitchenSupport: undefined;
};

export type KitchenPartnerNavigation = NativeStackNavigationProp<KitchenPartnerStackParamList>;
