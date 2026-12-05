import React, { useMemo, useState } from 'react';
import { Image, LayoutAnimation, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle, Dimensions } from 'react-native';
import { ChevronDown, Clock, Heart, Leaf } from 'lucide-react-native';
import { formatCurrency } from '@utils/format';
import type { MealCard as MealCardType } from '@api/types';
import AddToCartControl from './AddToCartControl';
import Badge from './ui/Badge';
import FoodTypeDot from './ui/FoodTypeDot';
import NutritionBadgeRow from './ui/NutritionBadge';
import { GOAL_TAG_LABELS } from '@utils/labels';
import { isHealthyMeal } from '@utils/health';
import { useTheme } from "@app/theme/useTheme";
import PressableScale from '@animations/PressableScale';
import { useQueryClient } from '@tanstack/react-query';
import { mealsApi, qk } from '@api';
import GreenView from '@components/GreenView';

interface MealCardProps {
  meal: MealCardType;
  onPress?: () => void;
  onAdd?: () => void;
  /** Quantity already in the cart. Omit (or leave 0) to always show the plain add button. */
  quantity?: number;
  onChangeQuantity?: (next: number) => void;
  onToggleFavorite?: () => void;
  /** `list` is the full-width feed row; `compact` is the horizontal rail. */
  layout?: 'list' | 'compact';
  style?: StyleProp<ViewStyle>;
}

/**
 * The meal card, shared by the Home feed, Search results and kitchen menus.
 *
 * Nutrition sits directly under the name rather than buried in the detail page —
 * calories and protein at a glance is the product's core promise, so it gets
 * prime vertical space on every card.
 */
const MealCard: React.FC<MealCardProps> = ({
  meal,
  onPress,
  onAdd,
  quantity = 0,
  onChangeQuantity,
  onToggleFavorite,
  layout = 'list',
  style,
}) => {
    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
  const queryClient = useQueryClient();
  // Start loading the detail page the moment a finger lands, so it is usually ready by the time the screen opens.
  const prefetchDetail = () =>
    queryClient.prefetchQuery({
      queryKey: qk.meals.detail(meal.id),
      queryFn: () => mealsApi.detail(meal.id),
      staleTime: 60_000,
    });
  const isCompact = layout === 'compact';
  const unavailable = !meal.isOrderable;
  const [open, setOpen] = useState(false);
  const toggleOpen = () => {
    LayoutAnimation.configureNext(LayoutAnimation.create(180, 'easeInEaseOut', 'opacity'));
    setOpen((v) => !v);
  };
  const hasDetails =
    (meal.nutrition.calories ?? 0) > 0 || (meal.nutrition.proteinG ?? 0) > 0 || meal.goalTags.length > 0 || !!meal.prepTimeMins;

  if (!isCompact) {
    return (
      <PressableScale
        onPress={onPress}
        onPressIn={prefetchDetail}
        accessibilityRole="button"
        accessibilityLabel={meal.name}
        scaleTo={0.985}
        haptic={false}
        style={[styles.rowCard, style]}
      >
        <View style={styles.rowTop}>
          <View style={styles.thumbWrap}>
            {meal.image ? (
              <Image source={{ uri: meal.image }} style={styles.image} resizeMode="cover" />
            ) : (
              <View style={[styles.image, styles.imageFallback]} />
            )}
            {meal.isBestseller || isHealthyMeal(meal) ? (
              <View style={[styles.thumbTag, { backgroundColor: meal.isBestseller ? theme.colors.amber[500] : theme.colors.primary[600] }]}>
                {meal.isBestseller ? null : <Leaf size={8} color={theme.colors.text.inverse} strokeWidth={2.6} />}
                <Text style={styles.thumbTagText}>{meal.isBestseller ? 'Bestseller' : 'Healthy'}</Text>
              </View>
            ) : null}
            {unavailable ? (
              <View style={styles.unavailableOverlay}>
                <Text style={styles.unavailableText}>{meal.isAvailable ? 'Closed' : 'Unavailable'}</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.rowInfo}>
            <View style={styles.titleRow}>
              <FoodTypeDot type={meal.foodType} size={12} />
              <Text style={[theme.text.h4, styles.name]} numberOfLines={2}>{meal.name}</Text>
              {onToggleFavorite ? (
                <PressableScale
                  onPress={onToggleFavorite}
                  hitSlop={theme.layout.hitSlop}
                  accessibilityRole="button"
                  accessibilityLabel={meal.isFavorite ? 'Remove from favourites' : 'Add to favourites'}
                  scaleTo={0.8}
                >
                  <Heart
                    size={18}
                    color={meal.isFavorite ? theme.colors.primary[600] : theme.colors.neutral[400]}
                    fill={meal.isFavorite ? theme.colors.primary[600] : 'transparent'}
                    strokeWidth={2.2}
                  />
                </PressableScale>
              ) : null}
            </View>
            <Text style={[theme.text.bodySmall, styles.kitchen]} numberOfLines={1}>
              {meal.kitchen.name}
              {meal.rating > 0 ? `  ·  ★ ${meal.rating.toFixed(1)}` : ''}
            </Text>
            <View style={styles.rowFooter}>
              <View style={styles.priceWrap}>
                <Text style={[theme.text.numeric, styles.price]}>{formatCurrency(meal.price)}</Text>
                {meal.mrp && meal.mrp > meal.price ? (
                  <Text style={[theme.text.bodySmall, styles.mrp]}>{formatCurrency(meal.mrp)}</Text>
                ) : null}
              </View>
              {onAdd ? (
                <AddToCartControl
                  variant="pill"
                  quantity={onChangeQuantity ? quantity : 0}
                  onAdd={onAdd}
                  onChangeQuantity={onChangeQuantity ?? (() => {})}
                  disabled={unavailable}
                />
              ) : null}
            </View>
          </View>
        </View>

        {hasDetails ? (
          <>
            <Pressable
              onPress={toggleOpen}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={open ? 'Hide nutrition and details' : 'Show nutrition and details'}
              accessibilityState={{ expanded: open }}
              style={styles.detailsToggle}
            >
              <Text style={[theme.text.caption, styles.detailsToggleText]}>
                {open ? 'Hide details' : 'Nutrition & details'}
              </Text>
              <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
                <ChevronDown size={14} color={theme.colors.text.brand} strokeWidth={2.6} />
              </View>
            </Pressable>
            {open ? (
              <View style={styles.detailsBody}>
                <NutritionBadgeRow calories={meal.nutrition.calories} proteinG={meal.nutrition.proteinG} />
                {meal.goalTags.length || meal.prepTimeMins ? (
                  <View style={styles.tagRow}>
                    {meal.goalTags.slice(0, 3).map((tag) => (
                      <Badge key={tag} label={GOAL_TAG_LABELS[tag] ?? tag} tone="accent" />
                    ))}
                    {meal.prepTimeMins ? (
                      <Badge
                        label={`${meal.prepTimeMins} min`}
                        tone="neutral"
                        icon={<Clock size={11} color={theme.colors.neutral[600]} strokeWidth={2.4} />}
                      />
                    ) : null}
                  </View>
                ) : null}
              </View>
            ) : null}
          </>
        ) : null}
      </PressableScale>
    );
  }

  return (
    <PressableScale
      onPress={onPress}
      onPressIn={prefetchDetail}
      accessibilityRole="button"
      accessibilityLabel={meal.name}
      scaleTo={0.975}
      haptic={false}
      style={[styles.card, isCompact ? styles.cardCompact : null, style]}
    >
      <View style={[styles.imageWrap, isCompact ? styles.imageWrapCompact : null]}>
        {meal.image ? (
          <Image source={{ uri: meal.image }} style={styles.image} resizeMode="cover" />
        ) : (
          <View style={[styles.image, styles.imageFallback]} />
        )}

        {meal.isBestseller ? (
          <View style={styles.bestsellerTag}>
            <Text style={styles.bestsellerText}>Bestseller</Text>
          </View>
        ) : null}

        {isHealthyMeal(meal) && !meal.isBestseller ? (
          <GreenView style={styles.healthyTag}>
            <Leaf size={9} color={theme.colors.text.inverse} strokeWidth={2.6} />
            <Text style={styles.bestsellerText}>Healthy</Text>
          </GreenView>
        ) : null}

        {onToggleFavorite ? (
          <PressableScale
            onPress={onToggleFavorite}
            hitSlop={theme.layout.hitSlop}
            accessibilityRole="button"
            accessibilityLabel={meal.isFavorite ? 'Remove from favourites' : 'Add to favourites'}
            scaleTo={0.8}
            style={styles.favoriteButton}
          >
            <Heart
              size={18}
              color={meal.isFavorite ? theme.colors.primary[600] : theme.colors.neutral[400]}
              fill={meal.isFavorite ? theme.colors.primary[600] : 'transparent'}
              strokeWidth={2.2}
            />
          </PressableScale>
        ) : null}

        {unavailable ? (
          <View style={styles.unavailableOverlay}>
            <Text style={styles.unavailableText}>
              {meal.isAvailable ? 'Kitchen closed' : 'Unavailable'}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={[styles.body, isCompact ? styles.bodyCompact : null]}>
        <View style={styles.titleRow}>
          <FoodTypeDot type={meal.foodType} size={13} />
          <Text style={[theme.text.h4, styles.name]} numberOfLines={isCompact ? 1 : 2}>
            {meal.name}
          </Text>
        </View>

        <Text style={[theme.text.bodySmall, styles.kitchen]} numberOfLines={1}>
          {meal.kitchen.name}
          {meal.rating > 0 ? '  ·  ' : ''}
          {meal.rating > 0 ? `★ ${meal.rating.toFixed(1)}` : ''}
        </Text>

        <NutritionBadgeRow
          calories={meal.nutrition.calories}
          proteinG={meal.nutrition.proteinG}
          style={styles.nutrition}
        />

        {!isCompact && meal.goalTags.length ? (
          <View style={styles.tagRow}>
            {meal.goalTags.slice(0, 2).map((tag) => (
              <Badge key={tag} label={GOAL_TAG_LABELS[tag] ?? tag} tone="accent" />
            ))}
            {meal.prepTimeMins ? (
              <Badge
                label={`${meal.prepTimeMins} min`}
                tone="neutral"
                icon={<Clock size={11} color={theme.colors.neutral[600]} strokeWidth={2.4} />}
              />
            ) : null}
          </View>
        ) : null}

        <View style={styles.footer}>
          <View style={styles.priceWrap}>
            <Text style={[theme.text.numeric, styles.price]}>{formatCurrency(meal.price)}</Text>
            {meal.mrp && meal.mrp > meal.price ? (
              <Text style={[theme.text.bodySmall, styles.mrp]}>{formatCurrency(meal.mrp)}</Text>
            ) : null}
          </View>

          {onAdd ? (
            <AddToCartControl
              variant="pill"
              quantity={onChangeQuantity ? quantity : 0}
              onAdd={onAdd}
              onChangeQuantity={onChangeQuantity ?? (() => {})}
              disabled={unavailable}
            />
          ) : null}
        </View>
      </View>
    </PressableScale>
  );
};

export default MealCard;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  // Compact list row: small thumbnail + info; nutrition lives in a dropdown.
  rowCard: {
    backgroundColor: theme.colors.surface.raised,
    borderRadius: theme.radius.xl,
    padding: 10,
    ...theme.elevation.sm,
  },
  rowTop: { flexDirection: 'row', gap: 12 },
  thumbWrap: {
    width: 92,
    height: 92,
    borderRadius: theme.radius.lg,
    overflow: 'hidden',
    backgroundColor: theme.colors.neutral[100],
  },
  thumbTag: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderTopRightRadius: theme.radius.md,
  },
  thumbTagText: { fontSize: 9, lineHeight: 12, fontWeight: '700', letterSpacing: 0.3, color: theme.colors.text.inverse },
  rowInfo: { flex: 1, minWidth: 0, justifyContent: 'space-between' },
  rowFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  detailsToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surface.brandWash,
  },
  detailsToggleText: { color: theme.colors.text.brand, fontWeight: '700' },
  detailsBody: { marginTop: 8, gap: 8 },
  // Photo-first: the picture runs edge to edge and leads the card.
  card: {
    backgroundColor: theme.colors.surface.raised,
    borderRadius: theme.radius.xxl,
    ...theme.elevation.sm,
  },
  cardCompact: {
    width: Math.min(220, Dimensions.get('window').width * 0.62),
  },
  pressed: {
    opacity: 0.94,
    transform: [{ scale: 0.99 }],
  },
  imageWrap: {
    width: '100%',
    aspectRatio: 16 / 10,
    borderTopLeftRadius: theme.radius.xxl,
    borderTopRightRadius: theme.radius.xxl,
    overflow: 'hidden',
    backgroundColor: theme.colors.neutral[100],
  },
  imageWrapCompact: {
    aspectRatio: 4 / 3,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imageFallback: {
    backgroundColor: theme.colors.neutral[200],
  },
  bestsellerTag: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: theme.colors.amber[500],
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: theme.radius.sm,
  },
  bestsellerText: {
    ...theme.text.caption,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.4,
    color: theme.colors.text.inverse,
  },
  healthyTag: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: theme.colors.primary[600],
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: theme.radius.sm,
  },
  favoriteButton: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: theme.colors.surface.base,
    alignItems: 'center',
    justifyContent: 'center',
    ...theme.elevation.xs,
  },
  unavailableOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: theme.colors.overlay.scrim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unavailableText: {
    ...theme.text.caption,
    color: theme.colors.text.inverse,
    textAlign: 'center',
  },
  body: {
    padding: theme.spacing.lg,
  },
  bodyCompact: {
    padding: theme.spacing.md,
    gap: 6,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  name: {
    flex: 1,
    color: theme.colors.text.primary,
  },
  kitchen: {
    color: theme.colors.text.secondary,
    marginTop: 2,
  },
  nutrition: {
    marginTop: theme.spacing.sm,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: theme.spacing.sm,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: theme.spacing.md,
  },
  priceWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  price: {
    color: theme.colors.text.primary,
  },
  mrp: {
    color: theme.colors.text.tertiary,
    textDecorationLine: 'line-through',
  },
});
