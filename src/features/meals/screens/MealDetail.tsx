import { AppAlert } from '@components/AppAlert';
import React, { useRef, useMemo, useState } from 'react';
import LikeHeart from '@components/ui/LikeHeart';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import {
  AlertTriangle,
  Info,
  ChevronRight,
  Clock,
  Share2,
  ShoppingBag,
  UtensilsCrossed,
} from 'lucide-react-native';
import PressableScale from '@animations/PressableScale';
import { enterRise } from '@animations/motion';
import { KitchenIcon } from '@components/icons';
import { IconBadge } from '@features/profile/components/ProfileBlocks';
import { formatCurrency } from '@utils/format';
import {
  AppBar,
  AppBarAction,
  Badge,
  Button,
  Card,
  FoodTypeDot,
  Sheet,
  Skeleton,
  StickyBar,
  VerifiedBadge,
  type SheetHandle,
} from '@components/ui';
import { RatingPill } from '@components/ui/Rating';
import MealCard from '@components/MealCard';
import type { PrivateNavigation, PrivateStackParamList } from '@app/navigation/navigation.types';
import { FOOD_TYPE_LABELS, GOAL_TAG_LABELS } from '@utils/labels';
import { useAddToCartFlow } from '@features/cart/hooks/useAddToCartFlow';
import { useCartCount } from '@features/cart/hooks/useCart';
import {
  useMealDetail,
  useMealReviews,
  useSimilarMeals,
  useToggleFavorite,
} from '../hooks/useMeals';
import { useMarkReviewHelpful } from '@features/reviews/hooks/useReviews';
import MealHero, { useMealHeroHeight } from '../components/MealHero';
import NutritionPanel from '../components/NutritionPanel';
import CustomizationSheet from '../components/CustomizationSheet';
import ReviewCard from '../components/ReviewCard';
import { useTheme } from "@app/theme/useTheme";

type MealDetailRoute = RouteProp<PrivateStackParamList, 'MealDetail'>;

/**
 * Nutrition-transparency page. Ordered so the trust content (macros,
 * ingredients, allergens) comes before the social proof, with the Add to Cart
 * bar pinned so the decision is always one tap away.
 */
const MealDetailScreen = () => {
    const theme = useTheme();
    const [stuck, setStuck] = useState(false);
    const styles = useMemo(() => createStyles(theme), [theme]);
    const heroHeight = useMealHeroHeight();
  const navigation = useNavigation<PrivateNavigation>();
  const { params } = useRoute<MealDetailRoute>();
  const sheetRef = useRef<SheetHandle>(null);

  const { data: meal, isLoading, isError, refetch } = useMealDetail(params.mealId);
  const { data: similar } = useSimilarMeals(params.mealId);
  const { data: reviews } = useMealReviews(params.mealId, 3);
  const { data: cartCount } = useCartCount();

  const toggleFavorite = useToggleFavorite();
  const markHelpful = useMarkReviewHelpful();
  const { addToCart, conflictDialog, isAdding } = useAddToCartFlow();

  const hasCustomizations = Boolean(meal?.customizationGroups?.length);

  const handleShare = () => {
    if (!meal) return;
    Share.share({
      message:
        `${meal.name} from ${meal.kitchen.name} on FreshBhoj\n` +
        `https://freshbhoj.com/meals/${meal.slug}`,
    }).catch(() => undefined);
  };

  const handleAddPress = () => {
    if (!meal) return;
    // Meals with add-ons open the sheet; simple ones go straight into the cart.
    if (hasCustomizations) {
      sheetRef.current?.open();
      return;
    }
    addToCart(meal, { quantity: 1, sourceReelId: params.sourceReelId });
  };

  if (isLoading) {
    return (
      <View style={styles.screen}>
        <Skeleton height={heroHeight} radius={0} />
        <View style={styles.loadingBody}>
          <Skeleton width="70%" height={26} />
          <Skeleton width="45%" height={16} />
          <Skeleton height={140} radius={theme.radius.card} />
          <Skeleton height={90} radius={theme.radius.card} />
        </View>
      </View>
    );
  }

  if (isError || !meal) {
    return (
      <View style={styles.screen}>
        <AppBar title="Meal" onBack={navigation.goBack} />
        <View style={styles.errorState}>
          <Text style={[{ color: theme.colors.text.primary }, theme.text.h3]}>We could not load this meal</Text>
          <Text style={[theme.text.body, styles.errorBody]}>
            Check your connection and try again.
          </Text>
          <Button title="Retry" onPress={() => refetch()} fullWidth={false} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        bounces={false}
        overScrollMode="never"
        contentContainerStyle={styles.scroll}
        scrollEventThrottle={16}
        onScroll={(e) => {
          const past = e.nativeEvent.contentOffset.y > 200;
          if (past !== stuck) setStuck(past);
        }}
      >
        <MealHero images={meal.images} />


        <View style={styles.sheet}>
          <View style={styles.titleBlock}>
            <View style={styles.titleRow}>
              <FoodTypeDot type={meal.foodType} size={16} style={{ marginTop: 7 }} />
              <Text style={[{ color: theme.colors.text.primary }, theme.text.h1, styles.title]}>{meal.name}</Text>
            </View>

            <PressableScale
              haptic={false}
              scaleTo={0.98}
              style={[styles.kitchenRow, theme.elevation.xs]}
              onPress={() =>
                navigation.navigate('KitchenProfile', {
                  kitchenId: meal.kitchen.id,
                  kitchenName: meal.kitchen.name,
                })
              }
              accessibilityRole="button"
              accessibilityLabel={`View ${meal.kitchen.name}`}
            >
              <IconBadge icon={KitchenIcon} size={36} />
              <View style={styles.kitchenInfo}>
                <Text style={[theme.text.overline, styles.kitchenLabel]}>Sold by</Text>
                <View style={styles.kitchenNameRow}>
                  <Text style={[theme.text.bodyMedium, styles.kitchenName]} numberOfLines={1}>
                    {meal.kitchen.name}
                  </Text>
                  {meal.kitchen.isVerified ? <VerifiedBadge /> : null}
                </View>
              </View>
              <ChevronRight size={18} color={theme.colors.text.tertiary} strokeWidth={2.4} />
            </PressableScale>

            <View style={styles.metaRow}>
              {meal.ratingCount > 0 ? (
                <RatingPill value={meal.rating} count={meal.ratingCount} size="md" />
              ) : (
                <Badge label="New dish" tone="accent" size="md" />
              )}
              <View style={styles.metaItem}>
                <Clock size={14} color={theme.colors.text.tertiary} strokeWidth={2.2} />
                <Text style={[theme.text.caption, styles.metaText]}>
                  {meal.prepTimeMins} min prep
                </Text>
              </View>
              {meal.orderCount > 0 ? (
                <Text style={[theme.text.caption, styles.metaText]}>
                  {meal.orderCount}+ ordered
                </Text>
              ) : null}
            </View>

            {meal.description ? (
              <Text style={[theme.text.bodyLarge, styles.description]}>{meal.description}</Text>
            ) : null}

            <View style={styles.tagRow}>
              {meal.goalTags.map((tag) => (
                <Badge key={tag} label={GOAL_TAG_LABELS[tag] ?? tag} tone="accent" size="md" />
              ))}
              <Badge
                label={FOOD_TYPE_LABELS[meal.foodType]}
                tone={meal.foodType === 'NON_VEG' ? 'danger' : 'accent'}
                size="md"
              />
            </View>
          </View>

          <Animated.View entering={enterRise(1)}>
            <NutritionPanel nutrition={meal.nutrition} servingSize={meal.servingSize} />
          </Animated.View>

          {meal.ingredients.length ? (
            <View style={styles.section}>
              <Text style={[{ color: theme.colors.text.primary }, theme.text.h3]}>Ingredients</Text>
              <View style={styles.ingredientWrap}>
                {meal.ingredients.map((ingredient) => (
                  <View key={ingredient} style={styles.ingredientChip}>
                    <Text style={[theme.text.bodyMedium, styles.ingredientText]}>{ingredient}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {meal.allergens.length ? (
            <View style={styles.section}>
              {/* One slim line; tap for where this comes from. */}
              <Pressable
                style={styles.allergenCard}
                onPress={() =>
                  AppAlert.alert(
                    'About allergen info',
                    'The kitchen lists these allergens when they add the dish. FreshBhoj does not test the food, and the kitchen may also handle other allergens. If you have a serious allergy, please ask the kitchen before ordering.',
                  )
                }
                accessibilityRole="button"
                accessibilityLabel={`Contains ${meal.allergens.join(', ')}. Tap to learn more`}
              >
                <AlertTriangle size={15} color={theme.colors.amber[600]} strokeWidth={2.4} />
                <Text style={[theme.text.bodySmall, styles.allergenBody]} numberOfLines={2}>
                  <Text style={styles.allergenTitle}>Contains </Text>
                  {meal.allergens.join(', ')}
                </Text>
                <Info size={15} color={theme.colors.text.tertiary} strokeWidth={2.2} />
              </Pressable>
            </View>
          ) : null}

          {meal.servingSize ? (
            <View style={styles.section}>
              <Text style={[{ color: theme.colors.text.primary }, theme.text.h3]}>Portion</Text>
              <Card padding="md" elevation="sm" style={styles.portionCard}>
                <View style={styles.portionBadge}>
                  <UtensilsCrossed size={18} color={theme.colors.text.brand} strokeWidth={2.2} />
                </View>
                <Text style={[{ color: theme.colors.text.primary }, theme.text.body]}>{meal.servingSize}</Text>
              </Card>
            </View>
          ) : null}

          {reviews?.items.length ? (
            <View style={styles.section}>
              <View style={styles.sectionHeaderRow}>
                <Text style={[{ color: theme.colors.text.primary }, theme.text.h3]}>Reviews</Text>
                <Pressable
                  onPress={() =>
                    navigation.navigate('KitchenReviews', {
                      kitchenId: meal.kitchen.id,
                      kitchenName: meal.kitchen.name,
                    })
                  }
                  hitSlop={theme.layout.hitSlop}
                >
                  <Text style={[theme.text.label, styles.seeAll]}>See all</Text>
                </Pressable>
              </View>

              <View style={styles.reviewList}>
                {reviews.items.map((review) => (
                  <ReviewCard
                    key={review.id}
                    review={review}
                    onHelpful={() => markHelpful.mutate(review.id)}
                  />
                ))}
              </View>
            </View>
          ) : null}

          {similar?.length ? (
            <View style={styles.section}>
              <Text style={[{ color: theme.colors.text.primary }, theme.text.h3]}>You may also like</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.similarRow}
              >
                {similar.map((item) => (
                  <MealCard
                    key={item.id}
                    meal={item}
                    layout="compact"
                    onPress={() =>
                      navigation.push('MealDetail', { mealId: item.id, mealName: item.name })
                    }
                    onAdd={() => addToCart(item)}
                  />
                ))}
              </ScrollView>
            </View>
          ) : null}
        </View>
      </ScrollView>
      {/* Pinned: stays on screen while the page scrolls */}
      <View style={[styles.floatingBar, stuck ? styles.barStuck : null]} pointerEvents="box-none">
        <AppBar
          variant="transparent"
          title={stuck ? meal.name : undefined}
          onBack={navigation.goBack}
          centerTitle={false}
          right={
            <>
              <AppBarAction
                floating
                accessibilityLabel={meal.isFavorite ? 'Remove favourite' : 'Add favourite'}
                onPress={() => toggleFavorite.mutate(meal.id)}
              >
                <LikeHeart size={18} liked={meal.isFavorite} color={theme.colors.text.primary} likedColor={theme.colors.primary[600]} />
              </AppBarAction>
              <AppBarAction floating accessibilityLabel="Share" onPress={handleShare}>
                <Share2 size={18} color={theme.colors.text.primary} strokeWidth={2.2} />
              </AppBarAction>
            </>
          }
        />
      </View>

      <StickyBar>
        <View style={styles.stickyRow}>
          <View>
            <Text style={[theme.text.caption, styles.stickyLabel]}>
              {meal.mrp && meal.mrp > meal.price ? `${meal.discountPercent}% off` : 'Price'}
            </Text>
            <View style={styles.stickyPriceRow}>
              <Text style={[{ color: theme.colors.text.primary }, theme.text.h2]}>{formatCurrency(meal.price)}</Text>
              {meal.mrp && meal.mrp > meal.price ? (
                <Text style={[theme.text.bodySmall, styles.stickyMrp]}>
                  {formatCurrency(meal.mrp)}
                </Text>
              ) : null}
            </View>
          </View>

          <Button
            title={meal.isOrderable ? 'Add to Cart' : 'Unavailable'}
            onPress={handleAddPress}
            disabled={!meal.isOrderable}
            loading={isAdding && !hasCustomizations}
            fullWidth={false}
            style={styles.addButton}
          />
        </View>

        {cartCount && cartCount.itemCount > 0 ? (
          <Pressable style={styles.viewCart} onPress={() => navigation.navigate('Cart')}>
            <ShoppingBag size={14} color={theme.colors.text.brand} strokeWidth={2.2} />
            <Text style={[theme.text.label, styles.viewCartText]}>
              View cart ({cartCount.itemCount} {cartCount.itemCount === 1 ? 'item' : 'items'})
            </Text>
            <ChevronRight size={14} color={theme.colors.text.brand} strokeWidth={2.4} />
          </Pressable>
        ) : null}
      </StickyBar>

      <Sheet ref={sheetRef} eyebrow="Add to plate" title={meal.name} heightRatio={0.82}>
        <CustomizationSheet
          meal={meal}
          isSubmitting={isAdding}
          onConfirm={(input) => {
            addToCart(meal, { ...input, sourceReelId: params.sourceReelId }, { onSuccess: () => sheetRef.current?.close() });
          }}
        />
      </Sheet>

      {conflictDialog}
    </View>
  );
};

export default MealDetailScreen;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.colors.surface.page,
  },
  // The sheet itself carries the bottom padding and stretches to the end, so there is never a
  // different background showing below the last section.
  scroll: {
    flexGrow: 1,
  },
  loadingBody: {
    padding: theme.layout.screenPadding,
    gap: theme.spacing.md,
  },
  errorState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.md,
    padding: theme.spacing.xl,
  },
  errorBody: {
    color: theme.colors.text.secondary,
    textAlign: 'center',
  },
  barStuck: {
    backgroundColor: theme.colors.surface.base,
    ...theme.elevation.sm,
  },
  floatingBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  sheet: {
    marginTop: -theme.spacing.xl,
    borderTopLeftRadius: theme.radius.sheet,
    borderTopRightRadius: theme.radius.sheet,
    backgroundColor: theme.colors.surface.pageSolid,
    paddingTop: theme.spacing.xl,
    paddingBottom: theme.spacing.xxl,
    flexGrow: 1,
  },
  titleBlock: {
    paddingHorizontal: theme.layout.screenPadding,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
  },
  title: {
    flex: 1,
  },
  kitchenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    marginTop: theme.spacing.md,
    padding: theme.spacing.md,
    borderRadius: theme.radius.card,
    backgroundColor: theme.colors.surface.raised,
  },
  kitchenInfo: {
    flex: 1,
  },
  kitchenLabel: {
    color: theme.colors.text.tertiary,
  },
  kitchenNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  kitchenName: {
    color: theme.colors.text.primary,
    flexShrink: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: theme.spacing.lg,
    marginTop: theme.spacing.md,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    color: theme.colors.text.tertiary,
  },
  description: {
    color: theme.colors.text.secondary,
    marginTop: theme.spacing.md,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.lg,
  },
  section: {
    paddingHorizontal: theme.layout.screenPadding,
    marginTop: theme.spacing.xl,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  seeAll: {
    color: theme.colors.text.brand,
  },
  ingredientWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
  },
  ingredientChip: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surface.raised,
    borderWidth: 1,
    borderColor: theme.colors.borders.subtle,
  },
  ingredientText: {
    color: theme.colors.text.primary,
  },
  allergenCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingVertical: 10,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.state.warningBg,
    borderWidth: 1,
    borderColor: 'rgba(255, 194, 26, 0.35)',
  },
  portionBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.surface.brandWash,
  },
  allergenBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.state.warningBg,
  },
  allergenText: {
    flex: 1,
  },
  allergenTitle: {
    color: theme.colors.text.primary,
    fontWeight: '700',
  },
  allergenBody: {
    flex: 1,
    color: theme.colors.text.secondary,
  },
  portionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    marginTop: theme.spacing.md,
  },
  reviewList: {
    gap: theme.spacing.md,
    marginTop: theme.spacing.md,
  },
  similarRow: {
    gap: theme.spacing.md,
    marginTop: theme.spacing.md,
    paddingRight: theme.spacing.md,
  },
  stickyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.lg,
  },
  stickyLabel: {
    color: theme.colors.text.tertiary,
  },
  stickyPriceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  stickyMrp: {
    color: theme.colors.text.tertiary,
    textDecorationLine: 'line-through',
  },
  addButton: {
    flex: 1,
    maxWidth: 200,
  },
  viewCart: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surface.brandWash,
  },
  viewCartText: {
    color: theme.colors.text.brand,
  },
});
