import { AppAlert } from '@components/AppAlert';
import React, { useMemo } from 'react';
import OptimizedImage from '@components/OptimizedImage';
import { Linking, ScrollView, Share, StyleSheet, View } from 'react-native';
import PressableScale from '@animations/PressableScale';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import {
  AlertCircle,
  HelpCircle,
  MessageSquare,
  Phone,
  Share2,
  Bike,
  Store,
  XCircle,
} from 'lucide-react-native';
import { ApiError } from '@api';
import AppGradient from '@components/AppGradient';
import { AppBar, AppBarAction, Button, EmptyState, Skeleton, SummaryRow, Text } from '@components/ui';
import type { PrivateNavigation, PrivateStackParamList } from '@app/navigation/navigation.types';
import OrderStatusStepper from '../components/OrderStatusStepper';
import { formatDateTime } from '@utils/format';
import { useCancelOrder, useOrder, useOrderTracking } from '../hooks/useOrders';
import { useTheme } from "@app/theme/useTheme";
import { colors as lightColors } from '@app/theme/colors';

type Route = RouteProp<PrivateStackParamList, 'OrderTracking'>;

/**
 * Live tracking. The stepper comes from `/orders/:id/tracking`, which polls on
 * its own and stops once the order is delivered or cancelled; the fuller order
 * detail is a separate cached query so the two don't refetch in lockstep.
 */
const OrderTracking = () => {
    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<PrivateNavigation>();
  const { params } = useRoute<Route>();

  const { data: tracking, isLoading, isError, refetch } = useOrderTracking(params.orderId);
  const { data: order, isLoading: isOrderLoading } = useOrder(params.orderId);
  const cancelOrder = useCancelOrder();

  const handleShareTracking = () => {
    if (!tracking) return;
    Share.share({
      message:
        `My FreshBhoj order from ${tracking.kitchen.name}. ` +
        `Status: ${tracking.statusLabel ?? tracking.status.replace(/_/g, ' ')}\n` +
        `https://freshbhoj.com/track/${tracking.orderNumber}`,
    }).catch(() => undefined);
  };

  const openWhatsApp = () => {
    const number = tracking?.support?.whatsapp?.replace(/\D/g, '');
    if (!number) return;
    Linking.openURL(
      `https://wa.me/${number}?text=${encodeURIComponent(
        `Hi FreshBhoj, I need help with order ${tracking?.orderNumber ?? ''}`,
      )}`,
    ).catch(() => AppAlert.alert('Could not open WhatsApp'));
  };

  const callKitchen = () => {
    const phone = tracking?.kitchen?.contactPhone ?? tracking?.deliveryPartner?.phone;
    if (!phone) {
      AppAlert.alert('No number available', 'Reach us on WhatsApp and we will connect you.');
      return;
    }
    Linking.openURL(`tel:${phone}`).catch(() => AppAlert.alert('Could not start the call'));
  };

  const handleCancel = () => {
    AppAlert.alert('Cancel this order?', tracking?.status === 'SCHEDULED' ? 'It is free to cancel until the kitchen starts on it. You will get a full refund.' : 'The kitchen has not started cooking yet.', [
      { text: 'Keep order', style: 'cancel' },
      {
        text: 'Cancel order',
        style: 'destructive',
        onPress: () =>
          cancelOrder.mutate(
            { orderId: params.orderId, reason: 'Cancelled by customer' },
            {
              onError: (error) =>
                AppAlert.alert(
                  'Could not cancel',
                  error instanceof ApiError ? error.message : 'Please contact support.',
                ),
            },
          ),
      },
    ]);
  };

  if (isError && !tracking) {
    return (
      <View style={styles.screen}>
        <AppBar title="Track Order" onBack={navigation.goBack} />
        <EmptyState
          icon={<AlertCircle size={36} color={theme.colors.state.error} strokeWidth={1.8} />}
          title="Could not load tracking"
          description="Check your connection and try again."
          actionLabel="Retry"
          onAction={() => refetch()}
        />
      </View>
    );
  }

  if (isLoading || !tracking) {
    return (
      <View style={styles.screen}>
        <AppBar title="Track Order" onBack={navigation.goBack} />
        <View style={styles.loading}>
          <Skeleton height={120} radius={theme.radius.card} />
          <Skeleton height={280} radius={theme.radius.card} />
        </View>
      </View>
    );
  }

  const isCancelled = tracking.tracking.isCancelled;
  const isScheduled = tracking.status === 'SCHEDULED';
  const etaColors = isCancelled
    ? [lightColors.neutral[600], lightColors.neutral[800]]
    : theme.colors.gradients.brand;
  const statusText = tracking.statusLabel ?? tracking.status.replace(/_/g, ' ');
  const kitchenMeta = [
    tracking.kitchen.rating && tracking.kitchen.rating > 0
      ? `★ ${tracking.kitchen.rating.toFixed(1)}`
      : null,
    tracking.kitchen.locality,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={styles.screen}>
      <AppBar
        title="Track order"
        subtitle={`Order #${tracking.orderNumber}`}
        onBack={navigation.goBack}
        right={
          <AppBarAction onPress={handleShareTracking} accessibilityLabel="Share tracking">
            <Share2 size={18} color={theme.colors.text.primary} strokeWidth={2.2} />
          </AppBarAction>
        }
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* ETA header */}
        <AppGradient colors={etaColors} direction="diagonal" style={styles.etaCard}>
          <View style={styles.etaChip}>
            <Text style={[theme.text.caption, styles.etaChipText]}>{statusText}</Text>
          </View>
          <Text style={[theme.text.caption, styles.etaLabel]}>
            {isCancelled ? 'Order status' : isScheduled ? 'Scheduled for' : 'Estimated delivery'}
          </Text>
          <Text style={[theme.text.displaySmall, styles.etaValue]}>
            {isCancelled
              ? 'Cancelled'
              : isScheduled && tracking.slot?.scheduledFor
                ? formatDateTime(tracking.slot.scheduledFor)
                : tracking.eta.rangeLabel}
          </Text>
          {!isCancelled && !isScheduled && tracking.eta.text ? (
            <Text style={[theme.text.bodySmall, styles.etaLabel]}>{tracking.eta.text}</Text>
          ) : null}
          {isCancelled && tracking.refund?.label ? (
            <Text style={[theme.text.bodySmall, styles.etaLabel]}>{tracking.refund.label}</Text>
          ) : null}
        </AppGradient>

        {/* Timeline */}
        <View style={styles.card}>
          <Text style={[theme.text.h4, styles.cardTitle]}>Delivery progress</Text>
          <OrderStatusStepper
            steps={tracking.tracking.steps}
            isCancelled={isCancelled}
            kitchenName={tracking.kitchen.name}
          />
        </View>

        {/* Kitchen */}
        <View style={styles.card}>
          <View style={styles.personRow}>
            {tracking.kitchen.logoUrl ? (
              <OptimizedImage uri={tracking.kitchen.logoUrl} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback]}>
                <Store size={20} color={theme.colors.text.brand} strokeWidth={2.2} />
              </View>
            )}
            <View style={styles.flex}>
              <Text style={theme.text.h4} numberOfLines={1}>
                {tracking.kitchen.name}
              </Text>
              {kitchenMeta ? (
                <Text style={[theme.text.caption, styles.meta]} numberOfLines={1}>
                  {kitchenMeta}
                </Text>
              ) : null}
            </View>
            <PressableScale
              onPress={callKitchen}
              style={styles.roundBtn}
              accessibilityRole="button"
              accessibilityLabel="Call kitchen"
            >
              <Phone size={18} color={theme.colors.text.brand} strokeWidth={2.4} />
            </PressableScale>
            <PressableScale
              onPress={() =>
                navigation.navigate('OrderChat', {
                  orderId: params.orderId,
                  orderNumber: tracking.orderNumber,
                  kitchenName: tracking.kitchen.name,
                })
              }
              style={styles.roundBtn}
              accessibilityRole="button"
              accessibilityLabel={
                tracking.hasUnreadKitchenMessages ? 'Chat with kitchen, new message' : 'Chat with kitchen'
              }
            >
              <MessageSquare size={18} color={theme.colors.text.brand} strokeWidth={2.4} />
              {tracking.hasUnreadKitchenMessages ? <View style={styles.unreadDot} /> : null}
            </PressableScale>
          </View>

          {tracking.deliveryPartner ? (
            <View style={[styles.personRow, styles.partnerRow]}>
              <View style={[styles.avatar, styles.avatarFallback]}>
                <Bike size={20} color={theme.colors.text.brand} strokeWidth={2.2} />
              </View>
              <View style={styles.flex}>
                <Text style={[theme.text.caption, styles.meta]}>Delivery partner</Text>
                <Text style={theme.text.h4} numberOfLines={1}>
                  {tracking.deliveryPartner.name}
                </Text>
                {tracking.deliveryPartner.vehicleNumber ? (
                  <Text style={[theme.text.caption, styles.meta]}>
                    {tracking.deliveryPartner.vehicleNumber}
                  </Text>
                ) : null}
              </View>
              <PressableScale
                onPress={() => Linking.openURL(`tel:${tracking.deliveryPartner?.phone}`)}
                style={styles.roundBtn}
                accessibilityRole="button"
                accessibilityLabel="Call delivery partner"
              >
                <Phone size={18} color={theme.colors.text.brand} strokeWidth={2.4} />
              </PressableScale>
            </View>
          ) : null}
        </View>

        {/* Items + bill */}
        {isOrderLoading ? (
          <Skeleton height={140} radius={theme.radius.card} style={styles.skeleton} />
        ) : order ? (
          <View style={styles.card}>
            <Text style={[theme.text.h4, styles.cardTitle]}>Order summary</Text>
            {order.items.map((item) => (
              <SummaryRow
                key={item.id}
                label={`${item.quantity}× ${item.name}`}
                value={item.lineTotal}
                tone="muted"
              />
            ))}
            <View style={styles.hairline} />
            {order.pricing.tipAmount ? (
              <SummaryRow label="Tip for the kitchen" value={order.pricing.tipAmount} tone="muted" />
            ) : null}
            <SummaryRow label="Total" value={order.totalAmount} tone="total" />
          </View>
        ) : null}

        <View style={styles.actions}>
          {order?.canCancel ? (
            <Button
              title="Cancel order"
              variant="outline"
              onPress={handleCancel}
              loading={cancelOrder.isPending}
              leftIcon={<XCircle size={16} color={theme.colors.state.error} strokeWidth={2.2} />}
            />
          ) : null}
        </View>

        <PressableScale
          onPress={() => navigation.navigate('OrderHelp', { orderId: params.orderId, orderNumber: tracking.orderNumber })}
          style={styles.helpLink}
          accessibilityRole="button"
          accessibilityLabel="Get help with this order"
        >
          <HelpCircle size={16} color={theme.colors.text.brand} strokeWidth={2.2} />
          <Text style={[theme.text.label, styles.helpText]}>Get help with this order</Text>
        </PressableScale>
        <PressableScale onPress={openWhatsApp} style={styles.helpLink} accessibilityRole="link">
          <MessageSquare size={16} color={theme.colors.text.brand} strokeWidth={2.2} />
          <Text style={[theme.text.label, styles.helpText]}>Chat with us on WhatsApp</Text>
        </PressableScale>
      </ScrollView>
    </View>
  );
};

export default OrderTracking;

const createStyles = (theme: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.colors.surface.page },
    loading: { padding: theme.layout.screenPadding, gap: theme.spacing.md },
    scroll: {
      paddingHorizontal: theme.layout.screenPadding,
      paddingBottom: theme.spacing.xxxl,
      gap: theme.spacing.md,
    },
    etaCard: {
      marginTop: theme.spacing.sm,
      padding: theme.spacing.xl,
      borderRadius: theme.radius.card,
      overflow: 'hidden',
      ...theme.elevation.md,
    },
    etaChip: {
      alignSelf: 'flex-start',
      paddingHorizontal: theme.spacing.md,
      paddingVertical: 4,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.overlay.glassStrong,
      marginBottom: theme.spacing.md,
    },
    etaChipText: { color: theme.colors.palette.white, textTransform: 'capitalize' },
    etaLabel: { color: theme.colors.palette.white, opacity: 0.8 },
    etaValue: { color: theme.colors.palette.white, marginTop: 2 },
    card: {
      padding: theme.spacing.lg,
      borderRadius: theme.radius.card,
      backgroundColor: theme.colors.surface.raised,
      ...theme.elevation.sm,
    },
    cardTitle: { marginBottom: theme.spacing.lg },
    skeleton: { marginTop: 0 },
    flex: { flex: 1 },
    meta: { color: theme.colors.text.tertiary, marginTop: 2 },
    personRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md },
    partnerRow: { marginTop: theme.spacing.lg },
    avatar: {
      width: 46,
      height: 46,
      borderRadius: 23,
      backgroundColor: theme.colors.neutral[100],
    },
    avatarFallback: {
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.surface.brandWash,
    },
    roundBtn: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: theme.colors.surface.brandWash,
      alignItems: 'center',
      justifyContent: 'center',
    },
    unreadDot: {
      position: 'absolute',
      top: 8,
      right: 8,
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: theme.colors.state.error,
      borderWidth: 1.5,
      borderColor: theme.colors.surface.base,
    },
    hairline: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.colors.borders.subtle,
      marginVertical: theme.spacing.sm,
    },
    actions: { gap: theme.spacing.md },
    helpLink: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.sm,
      paddingVertical: theme.spacing.md,
    },
    helpText: { color: theme.colors.text.brand },
  });
