import React, { useState, useRef, useEffect, useMemo } from 'react';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';
import RBSheet from 'react-native-raw-bottom-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import useAuthNavigation from '../hooks/useAuthNavigation';
import { useAuthStore } from '../store/authStore';

// Theme
// Components
import PersonalDetailsHeader from '../components/PersonalDetailsHeader';
import PersonalDetailsContent from '../components/PersonalDetailsContent';
import ReferralCodeContent from '../components/ReferralCodeContent';
import SelectLocationContent from '../components/SelectLocationContent';
import AppGradient from '@components/AppGradient';
import { useTheme } from "@app/theme/useTheme";

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const SHEET_HEIGHT = SCREEN_HEIGHT * 0.82;

const PersonalDetails = () => {
    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useAuthNavigation();
  const insets = useSafeAreaInsets();
  const sheetRef = useRef<any>(null);
  const [step, setStep] = useState(0); // 0 = Personal Details, 1 = Referral Code, 2 = Select Location

  useEffect(() => {
    // Open the bottom sheet on mount
    const timer = setTimeout(() => {
      sheetRef.current?.open();
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const handlePersonalDetailsSave = () => {
    setStep(1);
  };

  const handleReferralSave = () => {
    setStep(2);
  };

  const handleLocationSave = () => {
    // Setup is finished: sign the customer in and clear the pending flag together,
    // which swaps the app to the signed-in stack and opens Home.
    useAuthStore.setState({ isAuthenticated: true, isProfilePending: false });
  };

  const handleBack = () => {
    if (step > 0) {
      setStep(step - 1);
    } else {
      navigation.goBack();
    }
  };

  const headerTitle =
    step === 0 ? 'Personal Details' : step === 1 ? 'Referral Code' : 'Select Location';

  return (
    <AppGradient
      colors={theme.colors.defaultColor}
      locations={theme.colors.defaultLocations}
      direction="diagonal"
      style={styles.screen}>
      {/* Red Gradient Header */}
      <PersonalDetailsHeader />

      <RBSheet
        ref={sheetRef}
        height={SHEET_HEIGHT}
        openDuration={400}
        closeDuration={300}
        closeOnPressMask={false}
        closeOnPressBack={false}
        draggable={true}
        customModalProps={{ statusBarTranslucent: true }}
        customAvoidingViewProps={{ enabled: false }}
        customStyles={{
          wrapper: styles.sheetWrapper,
          container: styles.sheetContainer,
          draggableIcon: styles.draggableIcon,
        }}
      >
        <KeyboardAwareScrollView
          style={styles.flex}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: Math.max(insets.bottom, 24) + 16 }]}
          showsVerticalScrollIndicator={false}
          bounces={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Pull Handle */}
          <View style={styles.pullHandle} />

          {/* Top Header Row */}
          <View style={styles.headerRow}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={handleBack}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              activeOpacity={0.7}
            >
              <ChevronLeft size={26} color={theme.colors.text.primary} strokeWidth={2.4} />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>{headerTitle}</Text>
          </View>

          {/* Step Content */}
          {step === 0 ? (
            <PersonalDetailsContent onSaveAndContinue={handlePersonalDetailsSave} />
          ) : step === 1 ? (
            <ReferralCodeContent onSaveAndContinue={handleReferralSave} />
          ) : (
            <SelectLocationContent onSaveAndContinue={handleLocationSave} />
          )}
        </KeyboardAwareScrollView>
      </RBSheet>
    </AppGradient>
  );
};

export default PersonalDetails;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  screen: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  sheetWrapper: {
    backgroundColor: 'transparent',
  },
  sheetContainer: {
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    backgroundColor: theme.colors.surface.pageSolid,
  },
  draggableIcon: {
    display: 'none',
  },
  pullHandle: {
    width: 48,
    height: 4,
    backgroundColor: theme.colors.borders.default,
    borderRadius: 9999,
    alignSelf: 'center',
    marginTop: 24,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    marginTop: 36,
    gap: 12,
  },
  backButton: {
    width: 34,
    height: 34,
    borderRadius: 9999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: theme.typography.fontSizes.xxl,
    fontFamily: theme.typography.fontFamilies.plusJakartaSans.bold,
    color: theme.colors.text.primary,
    lineHeight: 28,
  },
});
