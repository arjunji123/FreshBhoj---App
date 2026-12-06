import React, { useMemo } from 'react';
import OptimizedImage from '@components/OptimizedImage';
import { StyleSheet, View } from 'react-native';
import { RotateCcw, Star } from 'lucide-react-native';
import { formatCurrency, formatDateTime } from '@utils/format';
import { Badge, Button, Card, Divider, type BadgeTone, Text } from '@components/ui';
import type { OrderCard, OrderStatus } from '@api/types';
import { useTheme } from "@app/theme/useTheme";

interface OrderHistoryCardProps {
  order: OrderCard;
  onPress: () => void;
  onReorder?: () => void;
  onRate?: () => void;
  isReordering?: boolean;
}

const STATUS_TONE: Record<OrderStatus, BadgeTone> = {
  PENDING_PAYMENT: 'warning',
  SCHEDULED: 'info',
  PLACED: 'info',
  ACCEPTED: 'info',
  PREPARING: 'brand',
  OUT_FOR_DELIVERY: 'brand',
  DELIVERED: 'accent',
  CANCELLED: 'danger',
};

/** Scannable past-order row: what, from whom, when, how much, and what next. */
const OrderHistoryCard: React.FC<OrderHistoryCardProps> = ({
  order,
  onPress,
  onReorder,
  onRate,
  isReordering,
}) => {
    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
      return (
    (
      <Card padding="md" elevation="sm" onPress={onPress} style={styles.card}>
        <View style={styles.header}>
          <View>
            {order.thumbnails.length ? (
              <OptimizedImage uri={order.thumbnails[0]} style={styles.thumbnail} resizeMode="cover" />
            ) : (
              <View style={[styles.thumbnail, styles.thumbnailFallback]} />
            )}
            {order.thumbnails.length > 1 ? (
              <View style={styles.moreBadge}>
                <Text style={[theme.text.caption, styles.moreText]}>+{order.thumbnails.length - 1}</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.headerText}>
            <Text style={theme.text.h4} numberOfLines={1}>
              {order.kitchen.name}
            </Text>
            <Text style={[theme.text.caption, styles.meta]} numberOfLines={1}>
              {formatDateTime(order.placedAt)}
            </Text>
            <Text style={[theme.text.bodySmall, styles.items]} numberOfLines={2}>
              {order.itemSummary}
            </Text>
          </View>

          <View style={styles.headerRight}>
            <Badge label={order.statusLabel} tone={STATUS_TONE[order.status]} />
            <Text style={[theme.text.numeric, styles.amount]}>
              {formatCurrency(order.totalAmount)}
            </Text>
          </View>
        </View>

        {(order.canReorder && onReorder) || (order.status === 'DELIVERED' && !order.isRated && onRate) ? (
          <>
            <Divider spacing={theme.spacing.md} />
            <View style={styles.actions}>
              {order.status === 'DELIVERED' && !order.isRated && onRate ? (
                <Button
                  title="Rate order"
                  variant="outline"
                  size="sm"
                  onPress={onRate}
                  leftIcon={<Star size={14} color={theme.colors.amber[500]} strokeWidth={2.4} />}
                  fullWidth={false}
                  style={styles.action}
                />
              ) : null}

              {order.canReorder && onReorder ? (
                <Button
                  title="Reorder"
                  size="sm"
                  onPress={onReorder}
                  loading={isReordering}
                  leftIcon={
                    <RotateCcw size={14} color={theme.colors.text.inverse} strokeWidth={2.6} />
                  }
                  fullWidth={false}
                  style={styles.action}
                />
              ) : null}
            </View>
          </>
        ) : null}
      </Card>
    )
      );
    };

export default OrderHistoryCard;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  card: {
    marginBottom: theme.spacing.md,
  },
  header: {
    flexDirection: 'row',
    gap: theme.spacing.md,
  },
  thumbnail: {
    width: 72,
    height: 72,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.neutral[100],
  },
  moreBadge: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    paddingHorizontal: 6,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.overlay.scrim,
  },
  moreText: { color: theme.colors.text.inverse },
  thumbnailFallback: {
    backgroundColor: theme.colors.surface.brandWash,
  },
  headerText: {
    flex: 1,
  },
  meta: {
    color: theme.colors.text.tertiary,
    marginTop: 2,
  },
  items: {
    color: theme.colors.text.secondary,
    marginTop: 4,
  },
  headerRight: {
    alignItems: 'flex-end',
    gap: theme.spacing.sm,
  },
  amount: {
    color: theme.colors.text.primary,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: theme.spacing.sm,
  },
  action: {
    paddingHorizontal: theme.spacing.lg,
  },
});
