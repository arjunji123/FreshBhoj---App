import Loader from '@components/ui/Loader';
import { AppAlert } from '@components/AppAlert';
import React, { useRef, useState, useMemo } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Phone, Send, ShieldAlert } from 'lucide-react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@app/theme/useTheme';
import { AppBar, Badge, EmptyState, Input, Screen, Text } from '@components/ui';
import type { KitchenPartnerNavigation, KitchenPartnerStackParamList } from '@app/navigation/navigation.types';
import { KitchenApiError } from '../api/kitchenClient';
import { useKitchenOrderDetail, useOrderMessages, useSendOrderMessage } from '../hooks/useKitchenPortal';
import { callPhone } from '../utils/contact';
import type { OrderMessage, OrderStatus } from '../kitchenPartner.types';
import GreenView from '@components/GreenView';

type OrderChatRoute = RouteProp<KitchenPartnerStackParamList, 'OrderChat'>;

/**
 * Same quick replies (label + message body) as the website's chat page. Only
 * "Out for delivery" has a 1:1 status mapping — the other two send plain text.
 */
const QUICK_REPLIES: { label: string; body: string; advanceToStatus?: OrderStatus }[] = [
  { label: 'Order is ready', body: 'Your order is ready!' },
  { label: '5 more minutes', body: 'Just need 5 more minutes, thanks for your patience!' },
  { label: 'Out for delivery', body: 'Your order is out for delivery!', advanceToStatus: 'OUT_FOR_DELIVERY' },
];

const TRIGGERED_STATUS_LABEL: Partial<Record<string, string>> = {
  ACCEPTED: 'Order accepted',
  PREPARING: 'Started preparing',
  OUT_FOR_DELIVERY: 'Marked out for delivery',
  CANCELLED: 'Order cancelled',
};

let localMessageSeq = 0;
function localId() {
  localMessageSeq += 1;
  return `local-${Date.now()}-${localMessageSeq}`;
}

const OrderChat = () => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<KitchenPartnerNavigation>();
  const route = useRoute<OrderChatRoute>();
  const { orderId, orderNumber } = route.params;
  const insets = useSafeAreaInsets();

  const messagesQuery = useOrderMessages(orderId);
  const sendMessage = useSendOrderMessage(orderId);
  const orderQuery = useKitchenOrderDetail(orderId);
  const order = orderQuery.data;

  const [draft, setDraft] = useState('');
  // Optimistic messages not yet confirmed by the send mutation — spliced out
  // in `handleSend`'s onSuccess/onError, never left to rely on the next poll.
  const [pending, setPending] = useState<OrderMessage[]>([]);
  const listRef = useRef<FlatList<OrderMessage>>(null);

  const serverMessages = messagesQuery.data ?? [];
  const messages = [...serverMessages, ...pending];

  const scrollToEnd = () => {
    requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
  };

  const handleSend = (text: string, advanceToStatus?: OrderStatus) => {
    const trimmed = text.trim();
    if (!trimmed || sendMessage.isPending) return;

    const optimistic: OrderMessage = {
      id: localId(),
      sender: 'KITCHEN',
      body: trimmed,
      triggeredStatus: advanceToStatus ?? null,
      isRead: true,
      createdAt: new Date().toISOString(),
    };
    setPending((prev) => [...prev, optimistic]);
    setDraft('');
    scrollToEnd();

    sendMessage.mutate(
      { body: trimmed, advanceToStatus },
      {
        onSuccess: () => {
          setPending((prev) => prev.filter((m) => m.id !== optimistic.id));
          scrollToEnd();
        },
        onError: (error) => {
          setPending((prev) => prev.filter((m) => m.id !== optimistic.id));
          setDraft((current) => current || trimmed);
          AppAlert.alert(
            'Message not sent',
            error instanceof KitchenApiError ? error.message : 'Please try again.',
          );
        },
      },
    );
  };

  return (
    <Screen background="page" edges={[]}>
      <AppBar title={orderNumber ?? order?.orderNumber ? `Order #${orderNumber ?? order?.orderNumber}` : 'Order Chat'} onBack={() => navigation.goBack()} />

      {order ? (
        <View style={styles.customerBar}>
          <Text variant="bodyMedium" numberOfLines={1} style={styles.customerName}>
            {order.customer.name}
          </Text>
          <Pressable
            onPress={() => callPhone(order.customer.phone)}
            accessibilityRole="button"
            accessibilityLabel={`Call ${order.customer.name}`}
            hitSlop={theme.layout.hitSlop}
            style={styles.callButton}
          >
            <Phone size={13} color={theme.colors.brand.primary} />
            <Text variant="label" color="brand">
              {order.customer.phone}
            </Text>
          </Pressable>
        </View>
      ) : null}

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        {messagesQuery.isError ? (
          <EmptyState
            icon={<ShieldAlert size={28} color={theme.colors.text.tertiary} />}
            title="Couldn't load this chat"
            description="Check your connection and try again."
            actionLabel="Retry"
            onAction={() => messagesQuery.refetch()}
          />
        ) : messagesQuery.isLoading ? (
          <View style={styles.center}>
            <Loader color={theme.colors.brand.primary} />
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={scrollToEnd}
            ListEmptyComponent={
              <View style={styles.emptyWrap}>
                <Text variant="h3" align="center">
                  No messages yet
                </Text>
                <Text variant="bodySmall" color="secondary" align="center" style={styles.emptyBody}>
                  Send an update and the customer will see it right away.
                </Text>
              </View>
            }
            renderItem={({ item }) => <ChatBubble message={item} />}
          />
        )}

        <View style={styles.suggestionRow}>
          {QUICK_REPLIES.filter(
            // A status-moving reply is only offered while the server would accept that transition.
            (reply) => !reply.advanceToStatus || !order || order.allowedNextStatuses.includes(reply.advanceToStatus),
          ).map((reply) => (
            <Pressable
              key={reply.label}
              onPress={() => handleSend(reply.body, reply.advanceToStatus)}
              disabled={sendMessage.isPending}
              accessibilityRole="button"
              style={({ pressed }) => [styles.suggestionChip, pressed ? styles.pressed : null]}
            >
              <Text variant="label" color="brand">
                {reply.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={[styles.inputRow, { paddingBottom: Math.max(insets.bottom, theme.spacing.paddings.md) }]}>
          <Input
            value={draft}
            onChangeText={setDraft}
            placeholder="Message the customer…"
            maxLength={500}
            containerStyle={styles.inputField}
            size="md"
            returnKeyType="send"
            onSubmitEditing={() => handleSend(draft)}
            editable={!sendMessage.isPending}
          />
          <Pressable
            onPress={() => handleSend(draft)}
            disabled={!draft.trim() || sendMessage.isPending}
            accessibilityRole="button"
            accessibilityLabel="Send message"
            style={({ pressed }) => [
              styles.sendButton,
              !draft.trim() || sendMessage.isPending ? styles.sendButtonDisabled : null,
              pressed ? styles.pressed : null,
            ]}
          >
            <Send size={18} color={theme.colors.palette.white} strokeWidth={2.5} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
};

function ChatBubble({ message }: { message: OrderMessage }) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const isKitchen = message.sender === 'KITCHEN';

  return (
    <View style={[styles.bubbleRow, isKitchen ? styles.bubbleRowKitchen : styles.bubbleRowCustomer]}>
      <GreenView style={[styles.bubble, isKitchen ? styles.bubbleKitchen : styles.bubbleCustomer]}>
        <Text variant="bodyMedium" style={isKitchen ? styles.bubbleTextKitchen : styles.bubbleTextCustomer}>
          {message.body}
        </Text>
      </GreenView>
      {message.triggeredStatus ? (
        <Badge
          label={TRIGGERED_STATUS_LABEL[message.triggeredStatus] ?? `Status → ${message.triggeredStatus.replace(/_/g, ' ')}`}
          tone="info"
          size="sm"
          style={isKitchen ? styles.statusBadgeRight : styles.statusBadgeLeft}
        />
      ) : null}
    </View>
  );
}

export default OrderChat;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  customerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.paddings.sm,
    paddingHorizontal: theme.layout.screenPadding,
    paddingBottom: theme.spacing.paddings.sm,
  },
  customerName: { flex: 1 },
  callButton: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, paddingHorizontal: theme.spacing.paddings.xs },
  listContent: { paddingHorizontal: theme.layout.screenPadding, paddingVertical: theme.spacing.paddings.md, flexGrow: 1 },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: theme.spacing.paddings.xxl },
  emptyBody: { marginTop: theme.spacing.paddings.xs, maxWidth: 280 },
  bubbleRow: { marginBottom: theme.spacing.paddings.sm, maxWidth: '86%' },
  bubbleRowKitchen: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  bubbleRowCustomer: { alignSelf: 'flex-start', alignItems: 'flex-start' },
  bubble: { borderRadius: theme.radius.lg, paddingHorizontal: theme.spacing.paddings.md, paddingVertical: theme.spacing.paddings.sm },
  bubbleKitchen: { backgroundColor: theme.colors.brand.primary, borderBottomRightRadius: 4 },
  bubbleCustomer: { backgroundColor: theme.colors.neutral[100], borderBottomLeftRadius: 4 },
  bubbleTextKitchen: { color: theme.colors.text.inverse },
  bubbleTextCustomer: { color: theme.colors.text.primary },
  statusBadgeRight: { marginTop: 4 },
  statusBadgeLeft: { marginTop: 4 },
  suggestionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.paddings.xs,
    paddingHorizontal: theme.layout.screenPadding,
    paddingBottom: theme.spacing.paddings.sm,
  },
  suggestionChip: {
    borderWidth: 1.5,
    borderColor: theme.colors.borders.subtle,
    borderRadius: theme.radius.pill,
    paddingVertical: theme.spacing.paddings.xs,
    paddingHorizontal: theme.spacing.paddings.md,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.paddings.sm,
    paddingHorizontal: theme.layout.screenPadding,
    paddingTop: theme.spacing.paddings.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.colors.borders.subtle,
    backgroundColor: theme.colors.surface.base,
  },
  inputField: { flex: 1 },
  sendButton: {
    width: 48,
    height: 48,
    borderRadius: theme.radius.round,
    backgroundColor: theme.colors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: { opacity: 0.45 },
  pressed: { opacity: 0.8 },
});
