import React, { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { ArrowUp, Mic, Square } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@app/theme/useTheme';
import GradientBorder from '@components/ui/GradientBorder';
import { BHOJU_MAX_CHARS } from '../hooks/useBhojuChat';
import { useVoiceInput } from '../hooks/useVoiceInput';

interface Props {
  value: string;
  onChange: (text: string) => void;
  onSubmit: (text: string) => void;
  disabled?: boolean;
}

const BAR_DELAYS = [0, 120, 240, 120, 0];

function Bar({ delay, color }: { delay: number; color: string }) {
  const v = useSharedValue(0.25);
  useEffect(() => {
    v.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 380, easing: Easing.inOut(Easing.quad) }),
          withTiming(0.25, { duration: 380, easing: Easing.inOut(Easing.quad) }),
        ),
        -1,
      ),
    );
    return () => cancelAnimation(v);
  }, [delay, v]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: v.value }] }));
  return <Animated.View style={[{ width: 3, height: 18, borderRadius: 2, backgroundColor: color }, style]} />;
}

function PulseRing({ color }: { color: string }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withRepeat(withTiming(1, { duration: 1100, easing: Easing.out(Easing.quad) }), -1);
    return () => cancelAnimation(p);
  }, [p]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.45 * (1 - p.value),
    transform: [{ scale: 1 + p.value * 0.7 }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        { position: 'absolute', width: 38, height: 38, borderRadius: 19, backgroundColor: color },
        style,
      ]}
    />
  );
}

const BhojuComposer = ({ value, onChange, onSubmit, disabled }: Props) => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const voice = useVoiceInput({ onTranscript: onChange });
  const { listening, stop } = voice;
  const navigation = useNavigation();

  useEffect(() => navigation.addListener('blur', () => { void stop(); }), [navigation, stop]);

  const canSend = value.trim().length > 0 && !disabled;

  const send = () => {
    if (!canSend) return;
    if (listening) stop();
    onSubmit(value);
  };

  return (
    <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, theme.spacing.sm) }]}>
      {voice.message ? (
        <Pressable onPress={voice.clearMessage} accessibilityRole="alert">
          <Text style={styles.notice}>{voice.message}</Text>
        </Pressable>
      ) : null}
      <GradientBorder
        radius={26}
        width={listening ? 2 : 0}
        glow={listening}
        style={styles.composerShadow}
        innerStyle={[styles.inputRow, { overflow: 'visible' }]}
      >
        <View style={styles.inputWrap}>
          <TextInput
            value={value}
            onChangeText={onChange}
            placeholder={listening ? 'Listening...' : 'Ask Bhoju anything...'}
            placeholderTextColor={theme.colors.text.tertiary}
            maxLength={BHOJU_MAX_CHARS}
            multiline
            style={styles.input}
            returnKeyType="send"
            blurOnSubmit
            onSubmitEditing={send}
          />
          {listening ? (
            <View style={styles.wave} accessibilityLabel="Listening">
              {BAR_DELAYS.map((d, i) => (
                <Bar key={i} delay={d} color={theme.colors.brand.primary} />
              ))}
            </View>
          ) : null}
        </View>
        <View style={styles.micWrap}>
          {listening ? <PulseRing color={theme.colors.brand.primary} /> : null}
          <Pressable
            onPress={voice.toggle}
            accessibilityRole="button"
            accessibilityLabel={listening ? 'Stop listening' : 'Speak to Bhoju'}
            style={({ pressed }) => [
              styles.micBtn,
              listening ? styles.micActive : null,
              pressed ? styles.pressed : null,
            ]}
          >
            {listening ? (
              <Square size={14} color={theme.colors.palette.white} fill={theme.colors.palette.white} />
            ) : (
              <Mic size={19} color={theme.colors.brand.primary} strokeWidth={2.2} />
            )}
          </Pressable>
        </View>
        <Pressable
          onPress={send}
          disabled={!canSend}
          accessibilityRole="button"
          accessibilityLabel="Send message"
          style={({ pressed }) => [
            styles.sendBtn,
            !canSend ? styles.sendDisabled : null,
            pressed ? styles.pressed : null,
          ]}
        >
          <ArrowUp size={20} color={theme.colors.palette.white} strokeWidth={2.8} />
        </Pressable>
      </GradientBorder>
    </View>
  );
};

export default BhojuComposer;

const createStyles = (theme: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    composer: { paddingHorizontal: theme.layout.screenPadding, paddingTop: theme.spacing.xs },
    notice: {
      ...theme.text.caption,
      color: theme.colors.text.secondary,
      textAlign: 'center',
      marginBottom: theme.spacing.xs,
    },
    inputRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: theme.spacing.xs,
      paddingLeft: theme.spacing.md,
      paddingRight: 6,
      paddingVertical: 6,
    },
    composerShadow: { ...theme.elevation.md },
    inputWrap: { flex: 1, flexDirection: 'row', alignItems: 'center' },
    input: {
      ...theme.text.body,
      flex: 1,
      maxHeight: 110,
      minHeight: 36,
      paddingTop: 8,
      paddingBottom: 8,
      color: theme.colors.text.primary,
    },
    wave: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, height: 36 },
    micWrap: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
    micBtn: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.brand.primarySubtle,
    },
    micActive: { backgroundColor: theme.colors.brand.primary },
    sendBtn: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: theme.colors.brand.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sendDisabled: { opacity: 0.35 },
    pressed: { opacity: 0.75 },
  });
