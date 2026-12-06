import { AppAlert } from '@components/AppAlert';
import React, { useCallback, useMemo, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { ShoppingBag } from 'lucide-react-native';
import { useTheme } from '@app/theme/useTheme';
import { Button, Text } from '@components/ui';
import type { MealCard } from '@api/types';
import type { AddCartItemInput } from '@api/endpoints/cart.api';
import type { GuestCartMealInput } from '../store/guestCartStore';
import { getKitchenConflict, useAddToCart } from './useCart';

/** What every call site actually has on hand — a full `MealCard` most of the
 * time, or just enough of one (Food Feed, Reels) to still build a guest cart line. */
type AddableMeal = Pick<MealCard, 'id' | 'name' | 'isOrderable'> & Partial<GuestCartMealInput>;

interface PendingAdd extends AddCartItemInput {
  mealName: string;
  existingKitchenName: string;
}

/**
 * Add-to-cart with the one-kitchen-per-cart rule handled in one place.
 *
 * A cart that already holds another kitchen's food makes the API answer 409
 * instead of silently discarding it; this catches that, asks the user, and
 * replays the add with `replaceCart`. Render `conflictDialog` once per screen.
 */
export function useAddToCartFlow() {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const addToCart = useAddToCart();
  const [pending, setPending] = useState<PendingAdd | null>(null);

  const add = useCallback(
    (
      meal: AddableMeal,
      options: Omit<AddCartItemInput, 'mealId'> = {},
      callbacks: { onSuccess?: () => void } = {},
    ) => {
      if (!meal.isOrderable) {
        AppAlert.alert('Not available', 'This meal cannot be ordered right now.');
        return;
      }

      addToCart.mutate(
        { mealId: meal.id, ...options, mealSnapshot: meal },
        {
          onSuccess: () => callbacks.onSuccess?.(),
          onError: (error) => {
            const conflict = getKitchenConflict(error);
            if (conflict) {
              setPending({
                mealId: meal.id,
                mealName: meal.name,
                existingKitchenName: conflict.name,
                ...options,
              });
              return;
            }
            AppAlert.alert(
              'Could not add to cart',
              error instanceof Error ? error.message : 'Please try again.',
            );
          },
        },
      );
    },
    [addToCart],
  );

  const confirmReplace = useCallback(() => {
    if (!pending) return;
    // `mealName` / `existingKitchenName` are dialog copy, not request fields.
    const input: AddCartItemInput = {
      mealId: pending.mealId,
      quantity: pending.quantity,
      customizationIds: pending.customizationIds,
      specialInstructions: pending.specialInstructions,
      replaceCart: true,
      // Keep the Story / Reel attribution through the "replace cart?" prompt.
      sourceStoryId: pending.sourceStoryId,
      sourceReelId: pending.sourceReelId,
    };
    setPending(null);
    addToCart.mutate(input);
  }, [pending, addToCart]);

  const conflictDialog = (
    <Modal
      visible={Boolean(pending)}
      transparent
      animationType="fade"
      onRequestClose={() => setPending(null)}
      statusBarTranslucent
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.iconWrap}>
            <ShoppingBag size={24} color={theme.colors.text.brand} strokeWidth={2.2} />
          </View>

          <Text style={[theme.text.h3, styles.title]}>Start a new cart?</Text>
          <Text style={[theme.text.body, styles.body]}>
            Your cart has food from {pending?.existingKitchenName}. Adding{' '}
            {pending?.mealName} will clear it so everything arrives together and hot.
          </Text>

          <View style={styles.actions}>
            <Button
              title="Keep my cart"
              variant="outline"
              size="md"
              onPress={() => setPending(null)}
              style={styles.action}
              fullWidth={false}
            />
            <Button
              title="Start new"
              size="md"
              onPress={confirmReplace}
              style={styles.action}
              fullWidth={false}
            />
          </View>
        </View>
      </View>
    </Modal>
  );

  return {
    addToCart: add,
    conflictDialog,
    isAdding: addToCart.isPending,
  };
}

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: theme.colors.overlay.scrim,
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing.xl,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: theme.colors.surface.base,
    borderRadius: theme.radius.sheet,
    padding: theme.spacing.xl,
    alignItems: 'center',
    ...theme.elevation.lg,
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: theme.colors.brand.primarySubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.lg,
  },
  title: {
    textAlign: 'center',
  },
  body: {
    textAlign: 'center',
    color: theme.colors.text.secondary,
    marginTop: theme.spacing.sm,
  },
  actions: {
    flexDirection: 'row',
    gap: theme.spacing.md,
    marginTop: theme.spacing.xl,
  },
  action: {
    flex: 1,
    paddingHorizontal: theme.spacing.lg,
  },
});
