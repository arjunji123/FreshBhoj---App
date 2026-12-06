import { AppAlert } from '@components/AppAlert';
import React, { useEffect, useState, useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@app/theme/useTheme';
import { Badge, Button, Input, Screen } from '@components/ui';
import { KitchenApiError } from '../api/kitchenClient';
import { useKitchenLogout } from '../hooks/useKitchenAuth';
import { useKitchenOnboardingStatus, useSaveBankDetails } from '../hooks/useKitchenPortal';
import RegistrationProgressBar from '../components/RegistrationProgressBar';

const IFSC_PATTERN = /^[A-Z]{4}0[A-Z0-9]{6}$/;

/** Step 5 of registration — payout details. Verification always lands `false` right after save. */
const KitchenRegisterBankDetails = ({ onDone }: { onDone?: () => void } = {}) => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const onboarding = useKitchenOnboardingStatus();
  const saveBankDetails = useSaveBankDetails();
  const logout = useKitchenLogout();

  const existing = onboarding.data?.bankAccount ?? null;
  const [accountHolderName, setAccountHolderName] = useState(existing?.accountHolderName ?? '');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifsc, setIfsc] = useState(existing?.ifsc ?? '');
  const [bankName, setBankName] = useState(existing?.bankName ?? '');
  const [upiId, setUpiId] = useState(existing?.upiId ?? '');
  const [justSaved, setJustSaved] = useState(false);

  // The onboarding status can arrive after first render — fill the saved (non-secret) fields once it does,
  // without clobbering anything the owner has already started typing.
  useEffect(() => {
    if (!existing) return;
    setAccountHolderName((v) => v || existing.accountHolderName);
    setIfsc((v) => v || existing.ifsc);
    setBankName((v) => v || existing.bankName || '');
    setUpiId((v) => v || existing.upiId || '');
  }, [existing]);

  const showVerificationPending = justSaved || existing?.isVerified === false;

  const handleLogout = () => {
    AppAlert.alert('Log out?', 'You will need your phone number to sign back in.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: () => logout.mutate() },
    ]);
  };

  const handleContinue = () => {
    if (accountHolderName.trim().length < 2) {
      AppAlert.alert('Add the account holder name', 'This should match the bank account exactly.');
      return;
    }
    const digitsOnly = accountNumber.replace(/\D/g, '');
    if (digitsOnly.length < 9 || digitsOnly.length > 18) {
      AppAlert.alert('Check your account number', 'Account number must be 9-18 digits.');
      return;
    }
    if (!IFSC_PATTERN.test(ifsc.trim().toUpperCase())) {
      AppAlert.alert('Check your IFSC code', 'e.g. HDFC0001234 — 4 letters, a 0, then 6 letters/digits.');
      return;
    }
    if (saveBankDetails.isPending) return;
    saveBankDetails.mutate(
      {
        accountHolderName: accountHolderName.trim(),
        accountNumber: digitsOnly,
        ifsc: ifsc.trim().toUpperCase(),
        bankName: bankName.trim() || undefined,
        upiId: upiId.trim() || undefined,
      },
      {
        onSuccess: () => {
          setJustSaved(true);
          onDone?.();
        },
        onError: (error) =>
          AppAlert.alert('Could not save', error instanceof KitchenApiError ? error.message : 'Please try again.'),
      },
    );
  };

  return (
    <Screen background="page">
      <View style={styles.header}>
        <Text style={[{ color: theme.colors.text.primary }, theme.text.h2]}>Bank details</Text>
        <Button title="Log out" variant="ghost" size="sm" fullWidth={false} onPress={handleLogout} />
      </View>

      {onboarding.data ? (
        <RegistrationProgressBar steps={onboarding.data.steps} progressPercent={onboarding.data.progressPercent} />
      ) : null}

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: theme.spacing.paddings.xxl + Math.max(insets.bottom, 24) }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.intro}>This is where we'll send your payouts. Double-check it — payouts can't be redirected once sent.</Text>

        {showVerificationPending ? (
          <Badge label="Verification pending" tone="warning" size="md" style={styles.badge} />
        ) : null}

        <Input
          label="Account holder name"
          value={accountHolderName}
          onChangeText={setAccountHolderName}
          placeholder="As printed on your passbook"
          autoCapitalize="words"
          containerStyle={styles.field}
        />
        <Input
          label="Account number"
          value={accountNumber}
          onChangeText={(v) => setAccountNumber(v.replace(/\D/g, '').slice(0, 18))}
          placeholder={existing ? 'Re-enter to change the saved number' : '9-18 digit account number'}
          keyboardType="numeric"
          containerStyle={styles.field}
        />
        <Input
          label="IFSC code"
          value={ifsc}
          onChangeText={(v) => setIfsc(v.toUpperCase().slice(0, 11))}
          placeholder="HDFC0001234"
          autoCapitalize="characters"
          containerStyle={styles.field}
        />
        <Input
          label="Bank name (optional)"
          value={bankName}
          onChangeText={setBankName}
          placeholder="e.g. HDFC Bank"
          containerStyle={styles.field}
        />
        <Input
          label="UPI ID (optional)"
          value={upiId}
          onChangeText={setUpiId}
          placeholder="yourname@upi"
          autoCapitalize="none"
          containerStyle={styles.field}
        />

        <Button
          title={saveBankDetails.isPending ? 'Saving…' : 'Continue'}
          onPress={handleContinue}
          loading={saveBankDetails.isPending}
          disabled={saveBankDetails.isPending}
          style={styles.field}
        />
        {onDone ? <Button title="Back to review" variant="ghost" onPress={onDone} style={styles.field} /> : null}
      </ScrollView>
    </Screen>
  );
};

export default KitchenRegisterBankDetails;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.layout.screenPadding,
    paddingTop: theme.spacing.paddings.sm,
  },
  scroll: { paddingHorizontal: theme.layout.screenPadding, paddingTop: theme.spacing.paddings.sm },
  intro: { ...theme.text.bodySmall, color: theme.colors.text.secondary, marginBottom: theme.spacing.paddings.md },
  badge: { marginBottom: theme.spacing.paddings.md },
  field: { marginBottom: theme.spacing.paddings.md },
});
