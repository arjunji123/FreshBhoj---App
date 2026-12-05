import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { RotateCcw, Send } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppBar } from '@components/ui';
import type { PrivateNavigation } from '@app/navigation/navigation.types';
import { useTheme } from '@app/theme/useTheme';
import BhojuAvatar from '../components/BhojuAvatar';
import { BHOJU_MAX_CHARS, useBhojuChat } from '../hooks/useBhojuChat';
import type { BhojuMessage } from '../store/bhojuStore';

const STARTERS = [
  'Light dinner under 500 kcal',
  'High protein lunch',
  'How does delivery work?',
  'What is Bhoj Fit?',
];

const BhojuChat = () => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<PrivateNavigation>();
  const insets = useSafeAreaInsets();
  const { messages, suggestions, error, isSending, send, retry } = useBhojuChat();
  const [draft, setDraft] = useState('');
  const listRef = useRef<FlatList<BhojuMessage>>(null);

  const scrollToEnd = useCallback(() => {
    requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
  }, []);

  useEffect(() => {
    scrollToEnd();
  }, [messages.length, isSending, error, scrollToEnd]);

  const canSend = draft.trim().length > 0 && !isSending;

  const submit = (text: string) => {
    if (!text.trim() || isSending) return;
    send(text);
    setDraft('');
  };

  const showSuggestions = !isSending && !error && suggestions.length > 0;

  return (
    <View style={styles.screen}>
      <AppBar
        onBack={navigation.goBack}
        centerTitle={false}
        title="Bhoju"
        subtitle="Your food buddy"
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.id}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.list}
          onContentSizeChange={scrollToEnd}
          ListEmptyComponent={
            <View style={styles.empty}>
              <BhojuAvatar size={96} />
              <Text style={styles.emptyTitle}>Hi, I am Bhoju</Text>
              <Text style={styles.emptyBody}>
                Ask me about meals, nutrition, delivery or Bhoj Fit.
              </Text>
              <View style={styles.chipWrap}>
                {STARTERS.map((s) => (
                  <Chip key={s} label={s} onPress={() => submit(s)} styles={styles} />
                ))}
              </View>
            </View>
          }
          renderItem={({ item }) => <Bubble message={item} styles={styles} />}
          ListFooterComponent={
            <View>
              {isSending ? <TypingIndicator styles={styles} /> : null}
              {error ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{error}</Text>
                  <Pressable
                    onPress={retry}
                    accessibilityRole="button"
                    accessibilityLabel="Retry"
                    style={({ pressed }) => [styles.retryBtn, pressed ? styles.pressed : null]}
                  >
                    <RotateCcw size={14} color={theme.colors.brand.primary} strokeWidth={2.5} />
                    <Text style={styles.retryText}>Try again</Text>
                  </Pressable>
                </View>
              ) : null}
              {showSuggestions ? (
                <View style={styles.chipWrapLeft}>
                  {suggestions.map((s) => (
                    <Chip key={s} label={s} onPress={() => submit(s)} styles={styles} />
                  ))}
                </View>
              ) : null}
            </View>
          }
        />

        <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, theme.spacing.sm) }]}>
          <View style={styles.inputRow}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Ask Bhoju..."
              placeholderTextColor={theme.colors.text.tertiary}
              maxLength={BHOJU_MAX_CHARS}
              multiline
              style={styles.input}
              returnKeyType="send"
              blurOnSubmit
              onSubmitEditing={() => submit(draft)}
            />
            <Pressable
              onPress={() => submit(draft)}
              disabled={!canSend}
              accessibilityRole="button"
              accessibilityLabel="Send message"
              style={({ pressed }) => [
                styles.sendBtn,
                !canSend ? styles.sendDisabled : null,
                pressed ? styles.pressed : null,
              ]}
            >
              <Send size={18} color={theme.colors.palette.white} strokeWidth={2.5} />
            </Pressable>
          </View>
          <Text style={styles.footnote}>AI can make mistakes. Check important details.</Text>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
};

type Styles = ReturnType<typeof createStyles>;

function Chip({ label, onPress, styles }: { label: string; onPress: () => void; styles: Styles }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.chip, pressed ? styles.pressed : null]}
    >
      <Text style={styles.chipText}>{label}</Text>
    </Pressable>
  );
}

function Bubble({ message, styles }: { message: BhojuMessage; styles: Styles }) {
  const isUser = message.role === 'user';
  if (isUser) {
    return (
      <View style={[styles.row, styles.rowUser]}>
        <View style={[styles.bubble, styles.bubbleUser, message.failed ? styles.bubbleFailed : null]}>
          <Text style={styles.textUser}>{message.text}</Text>
        </View>
      </View>
    );
  }
  return (
    <View style={[styles.row, styles.rowBhoju]}>
      <View style={styles.avatarSlot}>
        <BhojuAvatar size={28} />
      </View>
      <View style={[styles.bubble, styles.bubbleBhoju]}>
        <Text style={styles.textBhoju}>{message.text}</Text>
      </View>
    </View>
  );
}

function Dot({ delay, styles }: { delay: number; styles: Styles }) {
  const v = useSharedValue(0.3);
  useEffect(() => {
    v.value = withDelay(
      delay,
      withRepeat(withSequence(withTiming(1, { duration: 400 }), withTiming(0.3, { duration: 400 })), -1),
    );
    return () => cancelAnimation(v);
  }, [delay, v]);
  const style = useAnimatedStyle(() => ({ opacity: v.value }));
  return <Animated.View style={[styles.dot, style]} />;
}

function TypingIndicator({ styles }: { styles: Styles }) {
  return (
    <View style={[styles.row, styles.rowBhoju]} accessibilityLabel="Bhoju is typing">
      <View style={styles.avatarSlot}>
        <BhojuAvatar size={28} />
      </View>
      <View style={[styles.bubble, styles.bubbleBhoju, styles.typing]}>
        <Dot delay={0} styles={styles} />
        <Dot delay={150} styles={styles} />
        <Dot delay={300} styles={styles} />
      </View>
    </View>
  );
}

export default BhojuChat;

const createStyles = (theme: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    flex: { flex: 1 },
    screen: { flex: 1, backgroundColor: theme.colors.surface.page },
    list: { flexGrow: 1, padding: theme.layout.screenPadding },
    empty: { alignItems: 'center', paddingTop: theme.spacing.xl },
    emptyTitle: { ...theme.text.h3, color: theme.colors.text.primary, marginTop: theme.spacing.md },
    emptyBody: {
      ...theme.text.bodySmall,
      color: theme.colors.text.secondary,
      textAlign: 'center',
      marginTop: theme.spacing.xs,
      maxWidth: 280,
    },
    chipWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.lg,
    },
    chipWrapLeft: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.xs,
      paddingLeft: 36,
    },
    chip: {
      borderWidth: 1.5,
      borderColor: theme.colors.brand.primary,
      borderRadius: 999,
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.md,
      backgroundColor: theme.colors.surface.base,
    },
    chipText: { ...theme.text.label, color: theme.colors.brand.primary },
    row: { flexDirection: 'row', marginBottom: theme.spacing.sm, alignItems: 'flex-end' },
    rowUser: { justifyContent: 'flex-end' },
    rowBhoju: { justifyContent: 'flex-start' },
    avatarSlot: { marginRight: theme.spacing.xs },
    bubble: {
      maxWidth: '80%',
      borderRadius: 18,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
    },
    bubbleUser: { backgroundColor: theme.colors.brand.primary, borderBottomRightRadius: 4 },
    bubbleFailed: { opacity: 0.6 },
    bubbleBhoju: { backgroundColor: theme.colors.surface.base, borderBottomLeftRadius: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.borders.subtle },
    textUser: { ...theme.text.body, color: theme.colors.palette.white },
    textBhoju: { ...theme.text.body, color: theme.colors.text.primary },
    typing: { flexDirection: 'row', gap: 5, paddingVertical: theme.spacing.md },
    dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: theme.colors.text.secondary },
    errorBox: {
      alignSelf: 'flex-start',
      marginLeft: 36,
      maxWidth: '80%',
      borderRadius: 14,
      padding: theme.spacing.md,
      backgroundColor: theme.colors.surface.base,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.borders.subtle,
    },
    errorText: { ...theme.text.bodySmall, color: theme.colors.text.secondary },
    retryBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: theme.spacing.sm },
    retryText: { ...theme.text.label, color: theme.colors.brand.primary },
    composer: {
      paddingHorizontal: theme.layout.screenPadding,
      paddingTop: theme.spacing.sm,
      backgroundColor: theme.colors.surface.base,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.borders.subtle,
    },
    inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: theme.spacing.sm },
    input: {
      ...theme.text.body,
      flex: 1,
      maxHeight: 110,
      minHeight: 44,
      borderRadius: 22,
      paddingHorizontal: theme.spacing.md,
      paddingTop: 11,
      paddingBottom: 11,
      color: theme.colors.text.primary,
      backgroundColor: theme.colors.surface.page,
    },
    sendBtn: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: theme.colors.brand.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sendDisabled: { opacity: 0.4 },
    footnote: {
      ...theme.text.caption,
      color: theme.colors.text.tertiary,
      textAlign: 'center',
      marginTop: theme.spacing.xs,
    },
    pressed: { opacity: 0.75 },
  });
