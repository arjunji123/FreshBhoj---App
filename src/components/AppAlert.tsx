import React, { useCallback, useMemo } from 'react';
import { BackHandler, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated';
import { create } from 'zustand';
import { useTheme } from '@app/theme/useTheme';

/**
 * FreshBhoj's own dialog — a drop-in for React Native's `Alert.alert`, so the app never shows the
 * plain system (Android) popup. Same call shape:
 *
 *   AppAlert.alert('Log out?', 'You can sign back in anytime.', [
 *     { text: 'Cancel', style: 'cancel' },
 *     { text: 'Log out', style: 'destructive', onPress: logout },
 *   ]);
 */
export interface AppAlertButton {
  text?: string;
  onPress?: (value?: string) => void;
  style?: 'default' | 'cancel' | 'destructive';
}

export interface AppAlertOptions {
  /** Tap outside / back button closes it. Defaults to true. */
  cancelable?: boolean;
  onDismiss?: () => void;
}

interface AlertRequest {
  id: number;
  title: string;
  message?: string;
  buttons: AppAlertButton[];
  options?: AppAlertOptions;
}

interface AlertStore {
  queue: AlertRequest[];
  push: (request: AlertRequest) => void;
  shift: () => void;
}

const useAlertStore = create<AlertStore>((set) => ({
  queue: [],
  push: (request) => set((s) => ({ queue: [...s.queue, request] })),
  shift: () => set((s) => ({ queue: s.queue.slice(1) })),
}));

let nextId = 1;

export const AppAlert = {
  alert(title: string, message?: string, buttons?: AppAlertButton[], options?: AppAlertOptions) {
    useAlertStore.getState().push({
      id: nextId++,
      title,
      message: message || undefined,
      buttons: buttons && buttons.length ? buttons : [{ text: 'OK' }],
      options,
    });
  },
};

/** Mount once near the root: renders whichever alert is first in the queue. */
export const AppAlertHost: React.FC = () => {
  const current = useAlertStore((s) => s.queue[0]);
  const shift = useAlertStore((s) => s.shift);
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const close = useCallback(
    (button?: AppAlertButton) => {
      const request = current;
      shift();
      // Run the action once the modal window is gone: navigating (e.g. popToTop) while the Android
      // dialog is still being torn down crashed Fabric ("EdgeToEdgeReactViewGroup contains null child").
      if (button) {
        if (button.onPress) setTimeout(() => button.onPress?.(), 250);
      } else request?.options?.onDismiss?.();
    },
    [current, shift],
  );

  const dismiss = useCallback(() => {
    if (!current || current.options?.cancelable === false) return;
    const cancel = current.buttons.find((b) => b.style === 'cancel');
    shift();
    cancel?.onPress?.();
    current.options?.onDismiss?.();
  }, [current, shift]);

  React.useEffect(() => {
    if (!current) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      dismiss();
      return true;
    });
    return () => sub.remove();
  }, [current, dismiss]);

  if (!current) return null;
  const { buttons } = current;
  // Cancel first, then the rest — the same order Android uses; three buttons stack, two sit side by side.
  const stacked = buttons.length > 2;

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent onRequestClose={dismiss}>
      <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)} style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={dismiss} accessibilityLabel="Dismiss" />
        <Animated.View entering={ZoomIn.duration(180)} style={styles.card} accessibilityViewIsModal>
          <Text style={styles.title}>{current.title}</Text>
          {current.message ? <Text style={styles.message}>{current.message}</Text> : null}

          <View style={[styles.buttons, stacked ? styles.buttonsStacked : null]}>
            {buttons.map((button, index) => {
              const kind = button.style ?? 'default';
              // The last non-cancel button is the main action.
              const primary = kind !== 'cancel' && index === buttons.length - 1;
              return (
                <Pressable
                  key={`${button.text}-${index}`}
                  onPress={() => close(button)}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.button,
                    stacked ? null : styles.buttonFlex,
                    kind === 'destructive'
                      ? styles.buttonDestructive
                      : primary
                      ? styles.buttonPrimary
                      : styles.buttonQuiet,
                    pressed ? styles.pressed : null,
                  ]}
                >
                  <Text
                    style={[
                      styles.buttonText,
                      kind === 'destructive' || primary ? styles.buttonTextOnColor : styles.buttonTextQuiet,
                    ]}
                    numberOfLines={1}
                  >
                    {button.text ?? 'OK'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
};

const createStyles = (theme: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: theme.spacing.xl,
      backgroundColor: 'rgba(6, 18, 14, 0.55)',
    },
    card: {
      width: '100%',
      maxWidth: 380,
      padding: theme.spacing.xl,
      borderRadius: theme.radius.xl,
      backgroundColor: theme.colors.surface.raised,
      borderWidth: 1,
      borderColor: theme.colors.borders.subtle,
      ...theme.elevation.lg,
    },
    title: { ...theme.text.h3, color: theme.colors.text.primary },
    message: { ...theme.text.body, color: theme.colors.text.secondary, marginTop: theme.spacing.sm },
    buttons: { flexDirection: 'row', gap: theme.spacing.sm, marginTop: theme.spacing.xl },
    buttonsStacked: { flexDirection: 'column' },
    button: {
      minHeight: 46,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.lg,
      borderRadius: theme.radius.pill,
    },
    buttonFlex: { flex: 1 },
    buttonPrimary: { backgroundColor: theme.colors.primary[600] },
    buttonDestructive: { backgroundColor: theme.colors.state.error },
    buttonQuiet: { backgroundColor: theme.colors.surface.brandWash },
    buttonText: { ...theme.text.button },
    buttonTextOnColor: { color: '#FFFFFF' },
    buttonTextQuiet: { color: theme.colors.text.brand },
    pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  });
