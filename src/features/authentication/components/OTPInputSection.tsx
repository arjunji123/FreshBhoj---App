import React, { useState, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { OtpInput } from 'react-native-otp-entry';
import { AlertCircle } from 'lucide-react-native';
import { Button } from '@components/ui';
import { AUTH_COPY, AUTH_VALUES } from '../auth.constants';
import { OTPInputSectionProps } from '../auth.types';
import { useResendCooldown } from '../hooks/useResendCooldown';
import { useTheme } from "@app/theme/useTheme";
import { useResponsive } from '@utils/responsive';
import GreenView from '@components/GreenView';

const OTPInputSection: React.FC<OTPInputSectionProps> = ({
  onSubmit,
  onResend,
  errorMessage,
  onEdit,
  isSubmitting = false,
}) => {
    const theme = useTheme();
    const { width } = useResponsive();
    const boxW = Math.max(36, Math.min(48, Math.floor((width - theme.layout.screenPadding * 2 - 6 * (AUTH_VALUES.otpDigits - 1)) / AUTH_VALUES.otpDigits)));
    const styles = useMemo(() => createStyles(theme, boxW), [theme, boxW]);
  const [otpValue, setOtpValue] = useState('');
  const { canResend, label, restart } = useResendCooldown();

  const handleResend = () => {
    if (!canResend) return;
    restart();
    onResend();
  };

  return (
    <View style={styles.container}>
      <OtpInput
        numberOfDigits={AUTH_VALUES.otpDigits}
        onTextChange={(v) => {
          setOtpValue(v);
          if (errorMessage) onEdit?.();
        }}
        // Auto-submitting on the last digit saves a tap; the button stays for
        // anyone who pastes a code or edits after filling.
        onFilled={(code) => !isSubmitting && onSubmit(code)}
        focusColor={errorMessage ? theme.colors.state.error : theme.colors.primary[600]}
        theme={{
          containerStyle: styles.otpContainer,
          pinCodeContainerStyle: [
            styles.pinCodeContainer,
            errorMessage ? styles.pinCodeContainerError : null,
          ] as any,
          pinCodeTextStyle: styles.pinCodeText,
          focusedPinCodeContainerStyle: styles.focusedPinCodeContainer,
        }}
      />

      {errorMessage ? (
        <View style={styles.errorRow}>
          <AlertCircle size={14} color={theme.colors.state.error} strokeWidth={2.4} />
          <Text style={[theme.text.caption, styles.errorText]}>{errorMessage}</Text>
        </View>
      ) : null}

      <View style={styles.resendContainer}>
        <Text style={[theme.text.bodySmall, styles.resendText]}>{AUTH_COPY.otpResendPrefix}</Text>
        {canResend ? (
          <Pressable onPress={handleResend} hitSlop={theme.layout.hitSlop}>
            <Text style={[theme.text.label, styles.resendLink]}>{AUTH_COPY.otpResendAction}</Text>
            <GreenView style={styles.resendLine} />
          </Pressable>
        ) : (
          <Text style={[theme.text.label, styles.resendCountdown]}>Resend in {label}</Text>
        )}
      </View>

      <Button
        title={AUTH_COPY.otpSubmit}
        onPress={() => onSubmit(otpValue)}
        loading={isSubmitting}
        disabled={otpValue.length < AUTH_VALUES.otpDigits}
      />
    </View>
  );
};

export default OTPInputSection;

const createStyles = (theme: ReturnType<typeof useTheme>, boxW: number) => StyleSheet.create({
  container: {
    paddingHorizontal: theme.layout.screenPadding,
    alignItems: 'center',
    width: '100%',
  },
  otpContainer: {
    width: '100%',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.lg,
  },
  pinCodeContainer: {
    width: boxW,
    height: Math.round(boxW * 1.2),
    borderRadius: theme.radius.control,
    borderColor: theme.colors.borders.subtle,
    borderWidth: 1.5,
    backgroundColor: theme.colors.neutral[50],
  },
  pinCodeContainerError: {
    borderColor: theme.colors.state.error,
    backgroundColor: theme.colors.state.errorBg,
  },
  focusedPinCodeContainer: {
    borderColor: theme.colors.primary[600],
    borderWidth: 2,
    backgroundColor: theme.colors.surface.base,
  },
  pinCodeText: {
    ...theme.text.h2,
    color: theme.colors.text.primary,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: theme.spacing.md,
  },
  errorText: {
    color: theme.colors.state.error,
    flexShrink: 1,
  },
  resendContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.xxl,
    gap: 4,
  },
  resendText: {
    color: theme.colors.text.secondary,
  },
  resendLink: {
    color: theme.colors.text.brand,
  },
  resendLine: {
    height: 1.5,
    backgroundColor: theme.colors.primary[600],
    width: '100%',
    marginTop: 1,
  },
  resendCountdown: {
    color: theme.colors.text.tertiary,
  },
});
