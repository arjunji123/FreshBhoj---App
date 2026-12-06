import React, { useEffect, useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Check, Clock, CreditCard, Store, X } from 'lucide-react-native';
import { formatCurrency, formatDateTime } from '@utils/format';
import AppGradient from '@components/AppGradient';
import { Button, Skeleton, Text } from '@components/ui';
import type { PrivateNavigation, PrivateStackParamList } from '@app/navigation/navigation.types';
import { useOrder } from '../hooks/useOrders';
import { getOrderStatusCopy } from '../orderStatusCopy';
import { useTheme } from "@app/theme/useTheme";

type Route = RouteProp<PrivateStackParamList, 'OrderConfirmation'>;

/**
 * The reassurance moment straight after ordering: a check springs into a
 * gradient disc, an ETA pill and one clean summary card follow, and Track
 * order is the only primary action.
 */
const OrderConfirmation = () => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<PrivateNavigation>();
  const { params } = useRoute<Route>();
  const { data: order, isLoading } = useOrder(params.orderId);

  const statusCopy = getOrderStatusCopy(order?.status, order?.kitchen?.name);

  const tickScale = useSharedValue(0);
  const pulse = useSharedValue(0);
  const contentOpacity = useSharedValue(0);
  const contentShift = useSharedValue(14);

  useEffect(() => {
    tickScale.value = withSpring(1, { damping: 12, stiffness: 140 });
    pulse.value = withDelay(
      300,
      withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }), 3, false),
    );
    contentOpacity.value = withDelay(250, withTiming(1, { duration: 420 }));
    contentShift.value = withDelay(250, withSequence(withTiming(0, { duration: 420, easing: Easing.out(Easing.cubic) })));
  }, [tickScale, pulse, contentOpacity, contentShift]);

  const discStyle = useAnimatedStyle(() => ({ transform: [{ scale: tickScale.value }] }));
  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + pulse.value * 0.55 }],
    opacity: (1 - pulse.value) * 0.5,
  }));
  const contentStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.value,
    transform: [{ translateY: contentShift.value }],
  }));

  // Reset so back from Orders lands on Home, not on this finished checkout.
  const goHome = () => navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] });

  let paymentLine: string | null = null;
  if (order) {
    if (order.paymentMethod === 'COD') paymentLine = 'Pay on delivery';
    else if (order.paymentStatus === 'PAID') paymentLine = `Paid via ${order.paymentMethod}`;
    else paymentLine = 'Payment pending';
  }

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.headerSpacer} />
        <Pressable
          onPress={goHome}
          hitSlop={theme.layout.hitSlop}
          style={styles.closeBtn}
          accessibilityRole="button"
          accessibilityLabel="Close"
        >
          <X size={18} color={theme.colors.text.secondary} strokeWidth={2.4} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.successWrap}>
          <Animated.View style={[styles.pulseRing, pulseStyle]} />
          <Animated.View style={discStyle}>
            <AppGradient colors={theme.colors.gradients.brandSoft} direction="diagonal" style={styles.disc}>
              <Check size={42} color={theme.colors.text.inverse} strokeWidth={3.2} />
            </AppGradient>
          </Animated.View>
        </View>

        <Animated.View style={[styles.content, contentStyle]}>
          <Text style={[theme.text.displaySmall, styles.title]}>{statusCopy.title}</Text>
          <Text style={[theme.text.body, styles.subtitle]}>{statusCopy.subtitle}</Text>

          {isLoading || !order ? (
            <View style={styles.loading}>
              <Skeleton height={36} width={170} radius={theme.radius.pill} />
              <Skeleton height={150} radius={theme.radius.card} />
            </View>
          ) : (
            <>
              {order.status === 'SCHEDULED' && order.slot?.scheduledFor ? (
                <View style={styles.etaPill}>
                  <Clock size={16} color={theme.colors.text.brand} strokeWidth={2.4} />
                  <Text style={[theme.text.label, styles.etaText]}>
                    Scheduled for {formatDateTime(order.slot.scheduledFor)}
                  </Text>
                </View>
              ) : order.eta?.etaMinutes ? (
                <View style={styles.etaPill}>
                  <Clock size={16} color={theme.colors.text.brand} strokeWidth={2.4} />
                  <Text style={[theme.text.label, styles.etaText]}>
                    Arrives in about {order.eta.etaMinutes} min
                  </Text>
                </View>
              ) : null}

              <View style={styles.card}>
                <View style={styles.kitchenRow}>
                  <View style={styles.kitchenIcon}>
                    <Store size={18} color={theme.colors.text.brand} strokeWidth={2.2} />
                  </View>
                  <View style={styles.flex}>
                    <Text style={theme.text.h4} numberOfLines={1}>
                      {order.kitchen?.name}
                    </Text>
                    <Text style={[theme.text.caption, styles.meta]}>Order #{order.orderNumber}</Text>
                  </View>
                </View>

                <View style={styles.itemsWrap}>
                  {order.items.map((item) => (
                    <View key={item.id} style={styles.itemRow}>
                      <Text style={[theme.text.bodyMedium, styles.flex]} numberOfLines={1}>
                        {item.quantity}× {item.name}
                      </Text>
                      <Text style={[theme.text.bodyMedium, styles.meta]}>
                        {formatCurrency(item.lineTotal)}
                      </Text>
                    </View>
                  ))}
                </View>

                <View style={styles.totalRow}>
                  <View style={styles.payLeft}>
                    <CreditCard size={15} color={theme.colors.text.tertiary} strokeWidth={2.2} />
                    <Text style={[theme.text.caption, styles.meta]}>{paymentLine}</Text>
                  </View>
                  <Text style={theme.text.h3}>{formatCurrency(order.totalAmount)}</Text>
                </View>
              </View>
            </>
          )}
        </Animated.View>
      </ScrollView>

      <View style={styles.footer}>
        <Button
          title="Track order"
          onPress={() => navigation.replace('OrderTracking', { orderId: params.orderId })}
          disabled={!order}
        />
        <Button title="Back to home" variant="ghost" onPress={goHome} />
      </View>
    </View>
  );
};

export default OrderConfirmation;

const createStyles = (theme: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.colors.surface.page,
      paddingTop: theme.spacing.xxxl,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: theme.layout.screenPadding,
    },
    headerSpacer: { width: 32 },
    closeBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.surface.subtle,
    },
    body: {
      alignItems: 'center',
      paddingHorizontal: theme.layout.screenPadding,
      paddingTop: theme.spacing.xl,
      paddingBottom: theme.spacing.xl,
    },
    successWrap: {
      width: 150,
      height: 150,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pulseRing: {
      position: 'absolute',
      width: 96,
      height: 96,
      borderRadius: 48,
      backgroundColor: theme.colors.primary[400],
    },
    disc: {
      width: 96,
      height: 96,
      borderRadius: 48,
      alignItems: 'center',
      justifyContent: 'center',
      ...theme.elevation.md,
    },
    content: { width: '100%', alignItems: 'center' },
    title: { textAlign: 'center', marginTop: theme.spacing.lg },
    subtitle: {
      textAlign: 'center',
      color: theme.colors.text.secondary,
      marginTop: theme.spacing.sm,
    },
    loading: {
      width: '100%',
      alignItems: 'center',
      gap: theme.spacing.lg,
      marginTop: theme.spacing.xl,
    },
    etaPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.lg,
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.surface.brandWash,
    },
    etaText: { color: theme.colors.text.brand },
    card: {
      width: '100%',
      marginTop: theme.spacing.xl,
      padding: theme.spacing.lg,
      borderRadius: theme.radius.card,
      backgroundColor: theme.colors.surface.raised,
      ...theme.elevation.sm,
    },
    kitchenRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md },
    kitchenIcon: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.surface.brandWash,
    },
    flex: { flex: 1 },
    meta: { color: theme.colors.text.tertiary },
    itemsWrap: { marginTop: theme.spacing.lg, gap: theme.spacing.sm },
    itemRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md },
    totalRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: theme.spacing.lg,
      paddingTop: theme.spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.borders.subtle,
    },
    payLeft: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
    footer: {
      paddingHorizontal: theme.layout.screenPadding,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing.xxl,
      gap: theme.spacing.xs,
    },
  });
