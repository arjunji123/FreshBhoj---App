import { setErrorReporterSource } from '../../../utils/errorReporter';
import Loader from '@components/ui/Loader';
import { ThemedScreenLayout } from '@components/DarkBackdrop';
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useTheme } from '@app/theme/useTheme';
import { Button } from '@components/ui';
import { useKitchenOnboardingStatus } from '@features/kitchenPartner/hooks/useKitchenPortal';
import KitchenOnboardingPending from '@features/kitchenPartner/screens/KitchenOnboardingPending';
import KitchenRegisterOwnerDetails from '@features/kitchenPartner/screens/KitchenRegisterOwnerDetails';
import KitchenRegisterKitchenDetails from '@features/kitchenPartner/screens/KitchenRegisterKitchenDetails';
import KitchenRegisterLocation from '@features/kitchenPartner/screens/KitchenRegisterLocation';
import KitchenRegisterDocuments from '@features/kitchenPartner/screens/KitchenRegisterDocuments';
import KitchenRegisterBankDetails from '@features/kitchenPartner/screens/KitchenRegisterBankDetails';
import KitchenRegisterReview from '@features/kitchenPartner/screens/KitchenRegisterReview';
import KitchenMealForm from '@features/kitchenPartner/screens/KitchenMealForm';
import KitchenDeleteAccount from '@features/kitchenPartner/screens/KitchenDeleteAccount';
import FssaiAssistanceGate from '@features/kitchenPartner/screens/FssaiAssistanceGate';
import BhojAiChat from '@features/kitchenPartner/screens/BhojAiChat';
import Notifications from '@features/kitchenPartner/screens/Notifications';
import Payouts from '@features/kitchenPartner/screens/Payouts';
import KitchenTimings from '@features/kitchenPartner/screens/KitchenTimings';
import UploadGuide from '@features/kitchenPartner/screens/UploadGuide';
import OrderChat from '@features/kitchenPartner/screens/OrderChat';
import KitchenCoupons from '@features/kitchenPartner/screens/KitchenCoupons';
import AdsCampaigns from '@features/kitchenPartner/screens/AdsCampaigns';
import AdsCampaignDetail from '@features/kitchenPartner/screens/AdsCampaignDetail';
import Subscribers from '@features/kitchenPartner/screens/Subscribers';
import SubscriberDetail from '@features/kitchenPartner/screens/SubscriberDetail';
import ManagePlans from '@features/kitchenPartner/screens/ManagePlans';
import Wallet from '@features/kitchenPartner/screens/Wallet';
import AdsInsights from '@features/kitchenPartner/screens/AdsInsights';
import SuggestionDetail from '@features/kitchenPartner/screens/SuggestionDetail';
import SuggestionHistory from '@features/kitchenPartner/screens/SuggestionHistory';
import PremiumPlans from '@features/kitchenPartner/screens/PremiumPlans';
import PremiumSubscriptionDetail from '@features/kitchenPartner/screens/PremiumSubscriptionDetail';
import KitchenReviews from '@features/kitchenPartner/screens/KitchenReviews';
import KitchenSupport from '@features/kitchenPartner/screens/KitchenSupport';
import type { KitchenPartnerStackParamList } from '../navigation.types';
import { KitchenTabNavigator } from './KitchenTabNavigator';

const Stack = createNativeStackNavigator<KitchenPartnerStackParamList>();

/**
 * Mirrors the website's `PartnerGuard` + its step-by-step onboarding router:
 * a kitchen mid-onboarding sees the matching registration form for
 * `currentStep`, one still under review / rejected / suspended sees the
 * status tracker, and only a verified, ACTIVE kitchen reaches the dashboard.
 *
 * The 6 registration screens are rendered directly here (not pushed as
 * separate stack routes) because the backend — not the client — decides
 * what step comes next, and steps only ever move forward. `currentStep` on
 * the status response names the last *completed* step, so each case below
 * shows the form for the step after it.
 */
function KitchenGate() {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const onboarding = useKitchenOnboardingStatus();
  // A rejected application is sent back to the review step; this lets the owner reopen the
  // documents / bank steps from there (the server only ever moves steps forward, so re-saving is safe).
  const [editingStep, setEditingStep] = useState<'DOCUMENTS' | 'BANK_DETAILS' | null>(null);

  if (onboarding.isLoading) {
    return (
      <View style={styles.center}>
        <Loader color={theme.colors.brand.primary} />
      </View>
    );
  }

  // A failed fetch tells us nothing about the account's real status — never
  // fall through to the "finish setup" screen on a network blip, since the
  // account could actually be ACTIVE.
  if (onboarding.isError) {
    return (
      <View style={[styles.center, styles.errorPadding]}>
        <Text style={styles.errorTitle}>
          Couldn't load your account
        </Text>
        <Text style={styles.errorBody}>
          Check your connection and try again.
        </Text>
        <Button title="Retry" onPress={() => onboarding.refetch()} fullWidth={false} />
      </View>
    );
  }

  const status = onboarding.data?.status;

  if (status === 'ACTIVE') {
    return <KitchenTabNavigator />;
  }

  if (status === 'ONBOARDING') {
    if (editingStep === 'DOCUMENTS') return <KitchenRegisterDocuments onDone={() => setEditingStep(null)} />;
    if (editingStep === 'BANK_DETAILS') return <KitchenRegisterBankDetails onDone={() => setEditingStep(null)} />;
    switch (onboarding.data?.currentStep) {
      case 'PHONE_VERIFIED':
        return <KitchenRegisterOwnerDetails />;
      case 'OWNER_DETAILS':
        return <KitchenRegisterKitchenDetails />;
      case 'KITCHEN_DETAILS':
        return <KitchenRegisterLocation />;
      case 'LOCATION':
        return <KitchenRegisterDocuments />;
      case 'DOCUMENTS':
        return <KitchenRegisterBankDetails />;
      case 'BANK_DETAILS':
      case 'MENU_SETUP':
      default:
        return <KitchenRegisterReview onEditStep={setEditingStep} />;
    }
  }

  // UNDER_REVIEW, REJECTED, SUSPENDED (and any unexpected status) — the
  // status tracker screen, which reads `status`/`rejectionReason` itself.
  return <KitchenOnboardingPending />;
}

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.surface.page },
  errorPadding: { padding: theme.spacing.paddings.xl },
  errorTitle: { ...theme.text.h3, color: theme.colors.text.primary, textAlign: 'center', marginBottom: theme.spacing.paddings.xs },
  errorBody: { ...theme.text.bodySmall, color: theme.colors.text.secondary, textAlign: 'center', marginBottom: theme.spacing.paddings.lg },
});

export function KitchenPartnerStack() {
  useEffect(() => {
    setErrorReporterSource('app-kitchen');
    return () => setErrorReporterSource('app-user');
  }, []);
  return (
    <Stack.Navigator screenLayout={ThemedScreenLayout} screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="KitchenTabs" component={KitchenGate} />
      <Stack.Screen name="KitchenMealForm" component={KitchenMealForm} options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="KitchenDeleteAccount" component={KitchenDeleteAccount} />
      <Stack.Screen name="FssaiAssistance" component={FssaiAssistanceGate} />
      <Stack.Screen name="BhojAiChat" component={BhojAiChat} />
      <Stack.Screen name="Notifications" component={Notifications} />
      <Stack.Screen name="Payouts" component={Payouts} />
      <Stack.Screen name="KitchenTimings" component={KitchenTimings} />
      <Stack.Screen name="UploadGuide" component={UploadGuide} />
      <Stack.Screen name="OrderChat" component={OrderChat} />
      <Stack.Screen name="KitchenCoupons" component={KitchenCoupons} />
      <Stack.Screen name="AdsCampaigns" component={AdsCampaigns} />
      <Stack.Screen name="AdsCampaignDetail" component={AdsCampaignDetail} />
      <Stack.Screen name="Subscribers" component={Subscribers} />
      <Stack.Screen name="SubscriberDetail" component={SubscriberDetail} />
      <Stack.Screen name="ManagePlans" component={ManagePlans} />
      <Stack.Screen name="Wallet" component={Wallet} />
      <Stack.Screen name="AdsInsights" component={AdsInsights} />
      <Stack.Screen name="SuggestionDetail" component={SuggestionDetail} />
      <Stack.Screen name="SuggestionHistory" component={SuggestionHistory} />
      <Stack.Screen name="PremiumPlans" component={PremiumPlans} />
      <Stack.Screen name="PremiumSubscriptionDetail" component={PremiumSubscriptionDetail} />
      <Stack.Screen name="KitchenReviews" component={KitchenReviews} />
      <Stack.Screen name="KitchenSupport" component={KitchenSupport} />
    </Stack.Navigator>
  );
}
