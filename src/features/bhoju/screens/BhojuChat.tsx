import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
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
  Easing,
} from 'react-native-reanimated';
import { ChevronLeft, RotateCcw, Trash2 } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { PrivateNavigation } from '@app/navigation/navigation.types';
import { useTheme } from '@app/theme/useTheme';
import BhojuAvatar from '../components/BhojuAvatar';
import BhojuMessageText from '../components/BhojuMessageText';
import BhojuMealCards from '../components/BhojuMealCards';
import BhojuComposer from '../components/BhojuComposer';
import { QuickReplyRow, StarterGrid } from '../components/BhojuQuickReplies';
import { useBhojuChat } from '../hooks/useBhojuChat';
import type { BhojuMessage } from '../store/bhojuStore';

const BHOJU_IMG = require('../../../../assets/images/bhoju.png');

const BhojuChat = () => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<PrivateNavigation>();
  const insets = useSafeAreaInsets();
  const { messages, suggestions, error, isSending, send, retry, clear } = useBhojuChat();
  const [draft, setDraft] = useState('');
  const listRef = useRef<FlatList<BhojuMessage>>(null);

  const scrollToEnd = useCallback(() => {
    requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
  }, []);

  useEffect(() => {
    scrollToEnd();
  }, [messages.length, isSending, error, scrollToEnd]);

  const submit = (text: string) => {
    if (!text.trim() || isSending) return;
    send(text);
    setDraft('');
  };

  const showSuggestions = messages.length > 0 && !isSending && !error && suggestions.length > 0;

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + theme.spacing.xs }]}>
        <Pressable
          onPress={navigation.goBack}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={({ pressed }) => [styles.headerIcon, pressed ? styles.pressed : null]}
        >
          <ChevronLeft size={26} color={theme.colors.text.primary} strokeWidth={2.2} />
        </Pressable>
        <View style={styles.avatarWrap}>
          <BhojuAvatar size={40} />
          <View style={styles.onlineDot} />
        </View>
        <View style={styles.headerText}>
          <Text style={styles.title}>Bhoju</Text>
          <Text style={styles.subtitle}>Your food buddy</Text>
        </View>
        {messages.length > 0 ? (
          <Pressable
            onPress={clear}
            disabled={isSending}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Clear chat"
            style={({ pressed }) => [styles.headerIcon, isSending ? styles.dim : null, pressed ? styles.pressed : null]}
          >
            <Trash2 size={19} color={theme.colors.text.secondary} strokeWidth={2} />
          </Pressable>
        ) : null}
      </View>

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
              <FloatingBhoju styles={styles} />
              <Text style={styles.emptyTitle}>Hi, I am Bhoju</Text>
              <Text style={styles.emptyBody}>
                Ask me about meals, nutrition, delivery or Bhoj Fit.
              </Text>
              <StarterGrid onPick={submit} />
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
            </View>
          }
        />

        {showSuggestions ? <QuickReplyRow items={suggestions.slice(0, 3)} onPick={submit} /> : null}

        <BhojuComposer value={draft} onChange={setDraft} onSubmit={submit} disabled={isSending} />
      </KeyboardAvoidingView>
    </View>
  );
};

type Styles = ReturnType<typeof createStyles>;

function FloatingBhoju({ styles }: { styles: Styles }) {
  const y = useSharedValue(0);
  useEffect(() => {
    y.value = withRepeat(
      withSequence(
        withTiming(-8, { duration: 1400, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: 1400, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
    );
    return () => cancelAnimation(y);
  }, [y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <Animated.View style={style}>
      <Image source={BHOJU_IMG} style={styles.hero} resizeMode="contain" />
    </Animated.View>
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
    <View>
      <View style={[styles.row, styles.rowBhoju]}>
        <View style={styles.avatarSlot}>
          <BhojuAvatar size={30} />
        </View>
        <View style={styles.botCol}>
          <View style={[styles.bubble, styles.bubbleBhoju]}>
            <BhojuMessageText text={message.text} />
          </View>
        </View>
      </View>
      {message.meals?.length ? (
        <View style={styles.cards}>
          <BhojuMealCards meals={message.meals} />
        </View>
      ) : null}
    </View>
  );
}

function Dot({ delay, styles }: { delay: number; styles: Styles }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(
      delay,
      withRepeat(withSequence(withTiming(1, { duration: 350 }), withTiming(0, { duration: 350 })), -1),
    );
    return () => cancelAnimation(v);
  }, [delay, v]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.35 + v.value * 0.65,
    transform: [{ translateY: -3 * v.value }],
  }));
  return <Animated.View style={[styles.dot, style]} />;
}

function TypingIndicator({ styles }: { styles: Styles }) {
  return (
    <View style={[styles.row, styles.rowBhoju]} accessibilityLabel="Bhoju is typing">
      <View style={styles.avatarSlot}>
        <BhojuAvatar size={30} />
      </View>
      <View style={[styles.bubble, styles.bubbleBhoju, styles.typing]}>
        <Dot delay={0} styles={styles} />
        <Dot delay={140} styles={styles} />
        <Dot delay={280} styles={styles} />
      </View>
    </View>
  );
}

export default BhojuChat;

const createStyles = (theme: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    flex: { flex: 1 },
    screen: { flex: 1, backgroundColor: theme.colors.surface.page },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: theme.spacing.sm,
      paddingBottom: theme.spacing.sm,
      backgroundColor: theme.colors.surface.base,
      ...theme.elevation.xs,
    },
    headerIcon: { width: 36, height: 40, alignItems: 'center', justifyContent: 'center' },
    avatarWrap: { marginLeft: 2 },
    onlineDot: {
      position: 'absolute',
      right: 0,
      bottom: 2,
      width: 11,
      height: 11,
      borderRadius: 6,
      backgroundColor: theme.colors.brand.primary,
      borderWidth: 2,
      borderColor: theme.colors.surface.base,
    },
    headerText: { flex: 1, marginLeft: theme.spacing.sm },
    title: { ...theme.text.h4, color: theme.colors.text.primary },
    subtitle: { ...theme.text.caption, color: theme.colors.text.secondary },
    list: { flexGrow: 1, padding: theme.layout.screenPadding, paddingBottom: theme.spacing.md },
    empty: { alignItems: 'center', paddingTop: theme.spacing.lg },
    hero: { width: 170, height: 170 },
    emptyTitle: { ...theme.text.h3, color: theme.colors.text.primary, marginTop: theme.spacing.sm },
    emptyBody: {
      ...theme.text.bodySmall,
      color: theme.colors.text.secondary,
      textAlign: 'center',
      marginTop: theme.spacing.xs,
      maxWidth: 280,
    },
    row: { flexDirection: 'row', marginBottom: theme.spacing.md, alignItems: 'flex-end' },
    rowUser: { justifyContent: 'flex-end' },
    rowBhoju: { justifyContent: 'flex-start', alignItems: 'flex-start' },
    avatarSlot: { marginRight: theme.spacing.xs, marginTop: 2 },
    botCol: { flexShrink: 1, maxWidth: '88%' },
    // Full-bleed: cancels the list padding so the rail runs edge to edge.
    cards: {
      marginHorizontal: -theme.layout.screenPadding,
      marginTop: -theme.spacing.xs,
      marginBottom: theme.spacing.md,
    },
    bubble: {
      maxWidth: '100%',
      borderRadius: 20,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm + 2,
    },
    bubbleUser: {
      maxWidth: '82%',
      backgroundColor: theme.colors.brand.primary,
      borderBottomRightRadius: 6,
    },
    bubbleFailed: { opacity: 0.6 },
    bubbleBhoju: {
      alignSelf: 'flex-start',
      backgroundColor: theme.colors.surface.base,
      borderTopLeftRadius: 6,
      ...theme.elevation.xs,
    },
    textUser: { ...theme.text.body, color: theme.colors.palette.white },
    typing: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 40 },
    dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: theme.colors.brand.primary },
    errorBox: {
      alignSelf: 'flex-start',
      marginLeft: 38,
      maxWidth: '80%',
      borderRadius: 16,
      padding: theme.spacing.md,
      backgroundColor: theme.colors.surface.base,
      ...theme.elevation.xs,
    },
    errorText: { ...theme.text.bodySmall, color: theme.colors.text.secondary },
    retryBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: theme.spacing.sm },
    retryText: { ...theme.text.label, color: theme.colors.brand.primary },
    dim: { opacity: 0.4 },
    pressed: { opacity: 0.75 },
  });
