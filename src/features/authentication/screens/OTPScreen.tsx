import React, { useCallback, useState, useMemo } from 'react';
import { friendlyApiError } from '@utils/apiErrors';
import { Dimensions, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import OTPHeader from '../components/OTPHeader';
import OTPInputSection from '../components/OTPInputSection';
import { AUTH_VALUES } from '../auth.constants';
import { OTPScreenRouteProp } from '../auth.types';
import { useSendOtp, useVerifyOtp } from '../hooks/useAuth';
import { useSendKitchenOtp, useVerifyKitchenOtp } from '@features/kitchenPartner/hooks/useKitchenAuth';
import { useAuthStore } from '../store/authStore';
import type { PublicNavigation } from '@app/navigation/navigation.types';
import { useTheme } from "@app/theme/useTheme";
import { LoginHero } from '@components/illustrations';
import { useThemeStore } from '@app/theme/themeStore';
import { navigationRef } from '@app/navigation/navigationRef';

const { width, height } = Dimensions.get('window');

const OTPScreen = () => {
    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
  const route = useRoute<OTPScreenRouteProp>();
  const navigation = useNavigation<PublicNavigation>();
  const phoneNumber = route.params?.phoneNumber ?? '';
  const isKitchen = route.params?.accountType === 'KITCHEN';

  const isDark = useThemeStore((s) => s.resolvedScheme === 'dark');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const verifyOtp = useVerifyOtp();
  const verifyKitchenOtp = useVerifyKitchenOtp();
  const sendOtp = useSendOtp();
  const sendKitchenOtp = useSendKitchenOtp();
  const isProfilePending = useAuthStore((s) => s.isProfilePending);

  useFocusEffect(
    useCallback(() => {
      StatusBar.setBarStyle(isDark ? 'light-content' : 'dark-content', true);
      return () => StatusBar.setBarStyle('light-content', true);
    }, [isDark]),
  );

  const handleSubmitOTP = (otp: string) => {
    if (otp.length < AUTH_VALUES.otpDigits) return;
    setErrorMessage(null);

    if (isKitchen) {
      // A kitchen sign-in either lands on the partner dashboard (verified) or
      // the pending-approval screen (still onboarding) — both are handled by
      // the navigation gate the moment `isAuthenticated` flips, no extra step
      // needed here the way a new customer needs the profile screens.
      verifyKitchenOtp.mutate(
        { phone: phoneNumber, otp },
        {
          onError: (error) =>
            setErrorMessage(
              friendlyApiError(error, 'We could not verify that code. Please try again.'),
            ),
        },
      );
      return;
    }

    verifyOtp.mutate(
      { phone: phoneNumber, otp },
      {
        onSuccess: () => {
          // A returning user is already `isAuthenticated`, so the navigation
          // gate swaps to the private stack and this screen unmounts. A new
          // user still needs the profile + location steps.
          if (useAuthStore.getState().isProfilePending || isProfilePending) {
            navigation.navigate('OTPSuccess');
            return;
          }
          // The navigator tree swaps (public -> private) under the *same*
          // NavigationContainer, so the Login/OTP routes would otherwise carry
          // over into the private stack and strand the user on them. Once the
          // swap has rendered, start the signed-in app from Home.
          setTimeout(() => {
            if (navigationRef.isReady()) {
              navigationRef.resetRoot({ index: 0, routes: [{ name: 'MainTabs' }] });
            }
          }, 0);
        },
        onError: (error) => {
          setErrorMessage(
            friendlyApiError(error, 'We could not verify that code. Please try again.'),
          );
        },
      },
    );
  };

  const handleResendOTP = () => {
    setErrorMessage(null);
    if (isKitchen) {
      sendKitchenOtp.mutate(phoneNumber);
    } else {
      sendOtp.mutate(phoneNumber);
    }
  };

  return (
    <View style={styles.container}>
      <KeyboardAwareScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1 }}
      >
      <OTPHeader phoneNumber={phoneNumber} />

      <OTPInputSection
        onSubmit={handleSubmitOTP}
        onResend={handleResendOTP}
        errorMessage={errorMessage}
        onEdit={() => setErrorMessage(null)}
        isSubmitting={isKitchen ? verifyKitchenOtp.isPending : verifyOtp.isPending}
      />
      </KeyboardAwareScrollView>

      <View style={styles.imageContainer} pointerEvents="none">
        <View style={styles.image}>
          <LoginHero size={Math.min(width * AUTH_VALUES.otpImageWidthRatio, height * AUTH_VALUES.otpImageHeightRatio)} />
        </View>
      </View>
    </View>
  );
};

export default OTPScreen;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.surface.base,
  },
  imageContainer: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: width * AUTH_VALUES.otpImageWidthRatio,
    height: height * AUTH_VALUES.otpImageHeightRatio,
    overflow: 'hidden',
    zIndex: -1,
  },
  image: {
    width: '100%',
    height: '100%',
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
  },
});
