import { AppAlert } from '@components/AppAlert';
import React, { useState, useMemo } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Animated from 'react-native-reanimated';
import { enterRise } from '@animations/motion';
import { EmptyOrders } from '@components/illustrations';
import { ApiError } from '@api';
import type { OrderCard, OrderStatus } from '@api/types';
import { Card, Chip, ChipRow, EmptyState, Screen, Skeleton, Text } from '@components/ui';
import { usePendingReviews } from '@features/reviews/hooks/useReviews';
import type { PrivateNavigation } from '@app/navigation/navigation.types';
import OrderHistoryCard from '../components/OrderHistoryCard';
import { useOrderHistory, useReorder } from '../hooks/useOrders';
import { MINI_CART_BAR_CLEARANCE } from '@components/MiniCartBar';
import { useTheme } from "@app/theme/useTheme";

type Filter = { label: string; statuses?: OrderStatus[] };

const FILTERS: Filter[] = [
  { label: 'All' },
  {
    label: 'Active',
    statuses: ['SCHEDULED', 'PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY'],
  },
  { label: 'Delivered', statuses: ['DELIVERED'] },
  { label: 'Cancelled', statuses: ['CANCELLED'] },
];

/** Order history. Used quickly, so it stays a flat scannable list. */
const OrderHistory = () => {
    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<PrivateNavigation>();
  const [filterIndex, setFilterIndex] = useState(0);

  const filter = FILTERS[filterIndex];
  const query = useOrderHistory(filter.statuses);
  const reorder = useReorder();
  const pendingReviews = (usePendingReviews().data ?? []).slice(0, 3);

  const orders = query.data?.pages.flatMap((page) => page.items) ?? [];

  const handleReorder = (order: OrderCard) => {
    reorder.mutate(order.id, {
      onSuccess: (result) => {
        const skipped = result.skippedItems.length
          ? `\n\nUnavailable and skipped: ${result.skippedItems.join(', ')}`
          : '';
        AppAlert.alert(
          'Added to cart',
          `${result.addedCount} ${result.addedCount === 1 ? 'item' : 'items'} from ${order.kitchen.name} are back in your cart.${skipped}`,
          [
            { text: 'Keep browsing', style: 'cancel' },
            { text: 'View cart', onPress: () => navigation.navigate('Cart') },
          ],
        );
      },
      onError: (error) =>
        AppAlert.alert(
          'Could not reorder',
          error instanceof ApiError ? error.message : 'Please try again.',
        ),
    });
  };

  return (
    <Screen background="page" edges={[]}>
      <ChipRow style={styles.filters}>
        {FILTERS.map((option, index) => (
          <Chip
            key={option.label}
            label={option.label}
            selected={index === filterIndex}
            onPress={() => setFilterIndex(index)}
          />
        ))}
      </ChipRow>

      {query.isLoading ? (
        <View style={styles.loading}>
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} height={128} radius={theme.radius.card} />
          ))}
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(order) => order.id}
          contentContainerStyle={[styles.list, orders.length === 0 ? styles.listEmpty : null]}
          showsVerticalScrollIndicator={false}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (query.hasNextPage && !query.isFetchingNextPage) query.fetchNextPage();
          }}
          refreshControl={
            <RefreshControl
              refreshing={query.isRefetching && !query.isLoading}
              onRefresh={query.refetch}
              tintColor={theme.colors.text.brand}
              colors={[theme.colors.text.brand]}
            />
          }
          ListHeaderComponent={
            pendingReviews.length ? (
              <View style={styles.pendingWrap}>
                {pendingReviews.map((prompt) => (
                  <Card
                    key={prompt.orderId}
                    padding="md"
                    elevation="xs"
                    onPress={() =>
                      navigation.navigate('WriteReview', {
                        orderId: prompt.orderId,
                        kitchenId: prompt.kitchen?.id,
                        kitchenName: prompt.kitchen?.name,
                        mealId: prompt.highlightItem?.mealId ?? undefined,
                        mealName: prompt.highlightItem?.name,
                        mealImage: prompt.highlightItem?.imageUrl,
                      })
                    }
                  >
                    <Text style={theme.text.label}>How was {prompt.kitchen?.name ?? 'your order'}?</Text>
                    <Text style={[theme.text.caption, styles.pendingMeta]}>
                      Order #{prompt.orderNumber} · tap to leave a review
                    </Text>
                  </Card>
                ))}
              </View>
            ) : null
          }
          ListEmptyComponent={
            <EmptyState
              illustration={<EmptyOrders size={190} />}
              title={filterIndex === 0 ? 'No orders yet' : `No ${filter.label.toLowerCase()} orders`}
              description={
                filterIndex === 0
                  ? 'Your first FreshBhoj meal is waiting. Verified kitchens, real nutrition numbers, no guesswork.'
                  : 'Try another filter to see the rest of your orders.'
              }
              actionLabel={filterIndex === 0 ? 'Explore Meals' : undefined}
              onAction={() => navigation.navigate('MainTabs', { screen: 'Home' })}
            />
          }
          ListFooterComponent={
            query.isFetchingNextPage ? (
              <Skeleton height={128} radius={theme.radius.card} />
            ) : null
          }
          renderItem={({ item, index }) => (
            <Animated.View entering={enterRise(index)}>
            <OrderHistoryCard
              order={item}
              isReordering={reorder.isPending && reorder.variables === item.id}
              onPress={() =>
                item.isActive
                  ? navigation.navigate('OrderTracking', { orderId: item.id })
                  : navigation.navigate('OrderDetail', { orderId: item.id })
              }
              onReorder={() => handleReorder(item)}
              onRate={() =>
                navigation.navigate('WriteReview', {
                  orderId: item.id,
                  kitchenId: item.kitchen.id,
                  kitchenName: item.kitchen.name,
                })
              }
            />
            </Animated.View>
          )}
        />
      )}
    </Screen>
  );
};

export default OrderHistory;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  filters: {
    paddingTop: theme.spacing.sm,
    paddingBottom: theme.spacing.md,
  },
  loading: {
    paddingHorizontal: theme.layout.screenPadding,
    gap: theme.spacing.md,
  },
  list: {
    paddingHorizontal: theme.layout.screenPadding,
    // leave room so the floating cart bar never hides the last card
    paddingBottom: theme.spacing.xxxl + MINI_CART_BAR_CLEARANCE,
  },
  pendingWrap: {
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  pendingMeta: {
    color: theme.colors.text.secondary,
    marginTop: 2,
  },
  listEmpty: {
    flexGrow: 1,
    justifyContent: 'center',
  },
});
