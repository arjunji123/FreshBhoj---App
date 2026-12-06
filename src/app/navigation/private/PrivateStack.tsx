import { ThemedScreenLayout } from '@components/DarkBackdrop';
import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { PrivateStackParamList } from '../navigation.types';
import { BottomTabNavigator } from './BottomTabNavigator';
import Search from '@features/search/screens/Search';
import CategoryMeals from '@features/meals/screens/CategoryMeals';
import OrdersAndSubscriptions from '@features/orders/screens/OrdersAndSubscriptions';

// Discovery
import MealDetail from '@features/meals/screens/MealDetail';
import KitchenProfile from '@features/kitchens/screens/KitchenProfile';
import KitchenGallery from '@features/kitchens/screens/KitchenGallery';
import KitchenReviews from '@features/kitchens/screens/KitchenReviews';
import KitchenStoryViewer from '@features/home/screens/KitchenStoryViewer';
import ReelViewer from '@features/foodfeed/screens/ReelViewer';
import FavoritesHub from '@features/profile/screens/FavoritesHub';
import Favorites from '@features/profile/screens/Favorites';
import FollowedKitchens from '@features/profile/screens/FollowedKitchens';

// Ordering
import Cart from '@features/cart/screens/Cart';
import Checkout from '@features/cart/screens/Checkout';
import PaymentProcessing from '@features/orders/screens/PaymentProcessing';
import OrderConfirmation from '@features/orders/screens/OrderConfirmation';
import OrderTracking from '@features/orders/screens/OrderTracking';
import OrderDetail from '@features/orders/screens/OrderDetail';
import OrderChat from '@features/orders/screens/OrderChat';
import OrderHelp from '@features/orders/screens/OrderHelp';
import WriteReview from '@features/reviews/screens/WriteReview';

// Account
import Addresses from '@features/profile/screens/Addresses';
import AddressForm from '@features/profile/screens/AddressForm';
import BhojuChat from '@features/bhoju/screens/BhojuChat';
import Support from '@features/profile/screens/Support';
import WhatsNew from '@features/profile/screens/WhatsNew';
import Notifications from '@features/profile/screens/Notifications';
import NotificationInbox from '@features/notifications/screens/NotificationInbox';
import EditProfile from '@features/profile/screens/EditProfile';
import DeleteAccount from '@features/profile/screens/DeleteAccount';
import ReferralScreen from '@features/referral/screens/ReferralScreen';
import PaymentMethods from '@features/profile/screens/PaymentMethods';
import Preferences from '@features/profile/screens/Preferences';
import PrivacyPolicy from '@features/profile/screens/PrivacyPolicy';
import TermsOfService from '@features/profile/screens/TermsOfService';
import RefundPolicy from '@features/profile/screens/RefundPolicy';

// Subscriptions
import ManageSubscription from '@features/subscriptions/screens/ManageSubscription';
import SetupPlanChooseKitchen from '@features/subscriptions/screens/SetupPlanChooseKitchen';
import SetupPlanDetails from '@features/subscriptions/screens/SetupPlanDetails';
import SetupPlanDelivery from '@features/subscriptions/screens/SetupPlanDelivery';
import SetupPlanReview from '@features/subscriptions/screens/SetupPlanReview';

// Wallet
import Wallet from '@features/wallet/screens/Wallet';

// Kitchen-partner registration entry point (see navigation.types.ts) — the
// same screens the pre-login `PublicStack` uses, reused here so a signed-in
// customer can register a kitchen without losing their customer session.
import Login from '@features/authentication/screens/Login';
import OTPScreen from '@features/authentication/screens/OTPScreen';

const Stack = createNativeStackNavigator<PrivateStackParamList>();

export function PrivateTabs() {
  return (
    <Stack.Navigator
      screenLayout={ThemedScreenLayout}
      screenOptions={{
        headerShown: false,
        // Native slide keeps transitions at 60fps without a JS animation cost.
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="MainTabs" component={BottomTabNavigator} />
      <Stack.Screen
        name="Search"
        component={Search}
        options={{
          presentation: 'transparentModal',
          // The screen runs its own open/close animation; a native fade on top
          // of it leaves the overlay blended with the screen underneath.
          animation: 'none',
          headerShown: false,
          contentStyle: { backgroundColor: 'transparent' },
        }}
      />
      <Stack.Screen name="Orders" component={OrdersAndSubscriptions} options={{ animation: 'slide_from_right' }} />

      <Stack.Screen name="MealDetail" component={MealDetail} />
      <Stack.Screen name="CategoryMeals" component={CategoryMeals} />
      <Stack.Screen name="KitchenProfile" component={KitchenProfile} />
      <Stack.Screen
        name="KitchenGallery"
        component={KitchenGallery}
        options={{ animation: 'fade', presentation: 'fullScreenModal' }}
      />
      <Stack.Screen name="KitchenReviews" component={KitchenReviews} />
      <Stack.Screen
        name="KitchenStoryViewer"
        component={KitchenStoryViewer}
        options={{ animation: 'fade', presentation: 'fullScreenModal' }}
      />
      <Stack.Screen
        name="ReelViewer"
        component={ReelViewer}
        options={{ animation: 'fade', presentation: 'fullScreenModal' }}
      />
      <Stack.Screen name="FavoritesHub" component={FavoritesHub} />
      <Stack.Screen name="Favorites" component={Favorites} />
      <Stack.Screen name="FollowedKitchens" component={FollowedKitchens} />

      <Stack.Screen name="Cart" component={Cart} />
      <Stack.Screen name="Checkout" component={Checkout} />
      <Stack.Screen
        name="PaymentProcessing"
        component={PaymentProcessing}
        // No swipe-back mid-payment — leaving the screen would strand the order.
        options={{ gestureEnabled: false, animation: 'fade' }}
      />
      <Stack.Screen
        name="OrderConfirmation"
        component={OrderConfirmation}
        options={{ gestureEnabled: false, animation: 'fade' }}
      />
      <Stack.Screen name="OrderTracking" component={OrderTracking} />
      <Stack.Screen name="OrderDetail" component={OrderDetail} />
      <Stack.Screen name="OrderChat" component={OrderChat} />
      <Stack.Screen name="OrderHelp" component={OrderHelp} />
      <Stack.Screen
        name="WriteReview"
        component={WriteReview}
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />

      <Stack.Screen name="Addresses" component={Addresses} />
      <Stack.Screen name="AddressForm" component={AddressForm} />
      <Stack.Screen name="Support" component={Support} />
      <Stack.Screen name="WhatsNew" component={WhatsNew} />
      <Stack.Screen name="BhojuChat" component={BhojuChat} />
      <Stack.Screen name="Notifications" component={Notifications} />
      <Stack.Screen name="NotificationInbox" component={NotificationInbox} />
      <Stack.Screen name="EditProfile" component={EditProfile} />
      <Stack.Screen name="Referral" component={ReferralScreen} />
      <Stack.Screen name="DeleteAccount" component={DeleteAccount} />
      <Stack.Screen name="PaymentMethods" component={PaymentMethods} />
      <Stack.Screen name="Preferences" component={Preferences} />
      <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicy} />
      <Stack.Screen name="TermsOfService" component={TermsOfService} />
      <Stack.Screen name="RefundPolicy" component={RefundPolicy} />

      <Stack.Screen name="ManageSubscription" component={ManageSubscription} />
      <Stack.Screen name="SetupPlanChooseKitchen" component={SetupPlanChooseKitchen} />
      <Stack.Screen name="SetupPlanDetails" component={SetupPlanDetails} />
      <Stack.Screen name="SetupPlanDelivery" component={SetupPlanDelivery} />
      <Stack.Screen name="SetupPlanReview" component={SetupPlanReview} />

      <Stack.Screen name="Wallet" component={Wallet} />

      {/* Same names as the signed-out stack's screens: the separate key stops React
          Navigation from keeping an old OTP screen open after sign-in finishes. */}
      <Stack.Screen name="Login" component={Login} navigationKey="private" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="OTP" component={OTPScreen} navigationKey="private" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
    </Stack.Navigator>
  );
}
