import React, { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import LinearGradient from 'react-native-linear-gradient';
import { AlertCircle, CalendarCheck, Check, Clock, Heart, MapPin, Share2, ShieldCheck } from 'lucide-react-native';
import PressableScale from '@animations/PressableScale';
import { enterRise } from '@animations/motion';
import { formatCompact } from '@utils/format';
import {
  AppBar,
  AppBarAction,
  Badge,
  Button,
  Card,
  Chip,
  ChipRow,
  EmptyState,
  FoodTypeDot,
  Skeleton,
  VerifiedBadge,
} from '@components/ui';
import { RatingPill } from '@components/ui/Rating';
import MealCard from '@components/MealCard';
import GradientBorder from '@components/ui/GradientBorder';
import ReviewCard from '@features/meals/components/ReviewCard';
import { useMarkReviewHelpful } from '@features/reviews/hooks/useReviews';
import { useAddToCartFlow } from '@features/cart/hooks/useAddToCartFlow';
import { useCartQuantityControls } from '@features/cart/hooks/useCart';
import { useToggleFavorite } from '@features/meals/hooks/useMeals';
import type { PrivateNavigation, PrivateStackParamList } from '@app/navigation/navigation.types';
import { MINI_CART_BAR_CLEARANCE } from '@components/MiniCartBar';
import KitchenFoodFeedSection from '../components/KitchenFoodFeedSection';
import RatingSummary from '../components/RatingSummary';
import SubscriptionPlanCard from '../components/SubscriptionPlanCard';
import {
  useKitchen,
  useKitchenMedia,
  useKitchenMenu,
  useKitchenReviewSummary,
  useKitchenReviews,
  useKitchenSubscriptionPlans,
  useToggleFollowKitchen,
} from '../hooks/useKitchens';
import { useTheme } from "@app/theme/useTheme";
import GreenView from '@components/GreenView';

type Route = RouteProp<PrivateStackParamList, 'KitchenProfile'>;
type Tab = 'menu' | 'foodfeed' | 'reviews' | 'subscriptions';
type VegFilter = 'ALL' | 'VEG' | 'NON_VEG';

const TABS: Array<{ key: Tab; label: string }> = [
  { key: 'menu', label: 'Menu' },
  { key: 'foodfeed', label: 'Food Feed' },
  { key: 'reviews', label: 'Reviews' },
  { key: 'subscriptions', label: 'Subscriptions' },
];

const VEG_FILTERS: Array<{ key: VegFilter; label: string }> = [
  { key: 'ALL', label: 'All' },
  { key: 'VEG', label: 'Veg' },
  { key: 'NON_VEG', label: 'Non-Veg' },
];

/**
 * Kitchen profile — Phase 1.
 *
 * The Verified badge is given real estate right beside the name because the
 * whole curated-kitchen promise rests on it. Gallery is a plain grid, not a
 * feed: no follow-first social layer until content volume justifies it.
 */
const KitchenProfile = () => {
    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<PrivateNavigation>();
  const { params } = useRoute<Route>();
  const [tab, setTab] = useState<Tab>('menu');
  const [vegFilter, setVegFilter] = useState<VegFilter>('ALL');
  const [descExpanded, setDescExpanded] = useState(false);
  const [stuck, setStuck] = useState(false);

  const { data: kitchen, isLoading, isError, refetch: refetchKitchen } = useKitchen(params.kitchenId);
  const { data: media, isLoading: isMediaLoading } = useKitchenMedia(params.kitchenId);
  const { data: menu, isLoading: isMenuLoading } = useKitchenMenu(params.kitchenId);
  const { data: reviews, isLoading: isReviewsLoading } = useKitchenReviews(params.kitchenId, 4);
  const { data: reviewSummary } = useKitchenReviewSummary(params.kitchenId);
  const { data: subscriptionPlans, isLoading: isSubscriptionPlansLoading } = useKitchenSubscriptionPlans(params.kitchenId);

  const toggleFollow = useToggleFollowKitchen(params.kitchenId);
  const { addToCart, conflictDialog } = useAddToCartFlow();
  const { getQuantity, changeQuantity } = useCartQuantityControls();
  const toggleFavorite = useToggleFavorite();
  const markHelpful = useMarkReviewHelpful();

  const handleShare = () => {
    if (!kitchen) return;
    Share.share({
      message: `${kitchen.name} on FreshBhoj — verified for nutrition and hygiene\nhttps://freshbhoj.com/kitchens/${kitchen.slug}`,
    }).catch(() => undefined);
  };

  const menuSections = useMemo(() => {
    const items = menu?.items ?? [];
    const filtered = items.filter((meal) => {
      if (vegFilter === 'ALL') return true;
      if (vegFilter === 'VEG') return meal.foodType === 'VEG' || meal.foodType === 'VEGAN';
      return meal.foodType === 'NON_VEG' || meal.foodType === 'EGG';
    });

    const order: string[] = [];
    const groups = new Map<string, typeof filtered>();
    filtered.forEach((meal) => {
      const key = meal.category?.name ?? 'Other';
      if (!groups.has(key)) {
        groups.set(key, []);
        order.push(key);
      }
      groups.get(key)!.push(meal);
    });

    return order.map((key) => ({ title: key, items: groups.get(key)! }));
  }, [menu, vegFilter]);

  if (isError && !kitchen) {
    return (
      <View style={styles.screen}>
        <AppBar title={params.kitchenName ?? 'Kitchen'} onBack={navigation.goBack} />
        <EmptyState
          icon={<AlertCircle size={36} color={theme.colors.state.error} strokeWidth={1.8} />}
          title="Could not load this kitchen"
          description="It may no longer be available, or your connection dropped."
          actionLabel="Try again"
          onAction={() => refetchKitchen()}
          secondaryActionLabel="Go back"
          onSecondaryAction={navigation.goBack}
        />
      </View>
    );
  }

  if (isLoading || !kitchen) {
    return (
      <View style={styles.screen}>
        <Skeleton height={220} radius={0} />
        <View style={styles.loading}>
          <Skeleton width="60%" height={24} />
          <Skeleton width="40%" height={14} />
          <Skeleton height={120} radius={theme.radius.card} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        scrollEventThrottle={16}
        onScroll={(e) => {
          const past = e.nativeEvent.contentOffset.y > 150;
          if (past !== stuck) setStuck(past);
        }}
      >
        {/* ── Cover ─────────────────────────────────────────────────── */}
        <View style={styles.cover}>
          {kitchen.coverImage ? (
            <Image
              source={{ uri: kitchen.coverImage }}
              style={StyleSheet.absoluteFillObject}
              resizeMode="cover"
            />
          ) : null}
          <LinearGradient
            colors={theme.colors.overlay.imageFade}
            style={StyleSheet.absoluteFillObject}
          />

        </View>

        {/* ── Identity ──────────────────────────────────────────────── */}
        <Animated.View entering={enterRise(0)} style={styles.identity}>
          <View style={styles.logoWrap}>
            {kitchen.logoUrl ? (
              <Image source={{ uri: kitchen.logoUrl }} style={styles.logo} resizeMode="cover" />
            ) : (
              <View style={[styles.logo, styles.logoFallback]} />
            )}
            {kitchen.isVerified ? (
              <GreenView style={styles.logoVerified}>
                <ShieldCheck size={13} color={theme.colors.text.inverse} strokeWidth={2.6} />
              </GreenView>
            ) : null}
          </View>

          <View style={styles.identityText}>
            <View style={styles.nameRow}>
              <Text style={[{ color: theme.colors.text.primary }, theme.text.h1, styles.name]} numberOfLines={2}>
                {kitchen.name}
              </Text>
            </View>
            {kitchen.tagline ? (
              <Text style={[theme.text.body, styles.tagline]} numberOfLines={2}>
                {kitchen.tagline}
              </Text>
            ) : null}

            <View style={styles.metaRow}>
              <RatingPill value={kitchen.rating} count={kitchen.ratingCount} size="md" />
              <View style={styles.metaItem}>
                <Clock size={13} color={theme.colors.text.tertiary} strokeWidth={2.2} />
                <Text style={[theme.text.caption, styles.metaText]}>
                  {kitchen.prepTimeMins} min
                </Text>
              </View>
              {kitchen.locality ? (
                <View style={styles.metaItem}>
                  <MapPin size={13} color={theme.colors.text.tertiary} strokeWidth={2.2} />
                  <Text style={[theme.text.caption, styles.metaText]}>{kitchen.locality}</Text>
                </View>
              ) : null}
              <Badge
                label={kitchen.isOpenNow ? 'Open now' : 'Closed'}
                tone={kitchen.isOpenNow ? 'accent' : 'neutral'}
              />
            </View>
          </View>
        </Animated.View>

        {/* ── Trust strip ───────────────────────────────────────────── */}
        {kitchen.isVerified ? (
          <GradientBorder radius={20} width={1.5} style={styles.trustCard} innerStyle={styles.trustInner}>
            <GreenView style={styles.trustBadge}>
              <ShieldCheck size={22} color={theme.colors.text.inverse} strokeWidth={2.4} />
            </GreenView>
            <View style={styles.trustBody}>
              <Text style={[theme.text.label, styles.trustTitle]}>Verified kitchen</Text>
              <View style={styles.trustChips}>
                {['FSSAI licence checked', 'Inspected in person']
                  .concat(kitchen.hygieneScore ? [`Hygiene ${kitchen.hygieneScore}/5`] : [])
                  .map((t) => (
                    <View key={t} style={styles.trustChip}>
                      <Check size={11} color={theme.colors.text.brand} strokeWidth={3} />
                      <Text style={[theme.text.caption, styles.trustChipText]}>{t}</Text>
                    </View>
                  ))}
              </View>
            </View>
          </GradientBorder>
        ) : null}

        {kitchen.description ? (
          <Pressable onPress={() => setDescExpanded((current) => !current)}>
            <Text
              style={[theme.text.body, styles.description]}
              numberOfLines={descExpanded ? undefined : 1}
            >
              {kitchen.description}
            </Text>
            <Text style={[theme.text.label, styles.descriptionToggle]}>
              {descExpanded ? 'Show less' : 'Read more'}
            </Text>
          </Pressable>
        ) : null}

        <Animated.View entering={enterRise(2)} style={styles.statsRow}>
          <Stat label="Dishes" value={String(kitchen.counts.meals)} />
          <View style={styles.statDivider} />
          <Stat label="Followers" value={formatCompact(kitchen.followerCount)} />
          <View style={styles.statDivider} />
          <Stat label="Reviews" value={formatCompact(kitchen.counts.reviews)} />
        </Animated.View>

        <View style={styles.followRow}>
          <Button
            title={kitchen.isFollowing ? 'Following' : 'Follow Kitchen'}
            variant={kitchen.isFollowing ? 'outline' : 'primary'}
            onPress={() => toggleFollow.mutate()}
            size="md"
          />
        </View>

        {/* ── Tabs ──────────────────────────────────────────────────── */}
        <ChipRow style={styles.tabs}>
          {TABS.map((item) => (
            <Chip
              key={item.key}
              label={item.label}
              selected={tab === item.key}
              onPress={() => setTab(item.key)}
            />
          ))}
        </ChipRow>

        {tab === 'menu' ? (
          isMenuLoading ? (
            <View style={styles.menuList}>
              <Skeleton height={104} radius={theme.radius.card} />
              <Skeleton height={104} radius={theme.radius.card} />
              <Skeleton height={104} radius={theme.radius.card} />
            </View>
          ) : menu?.items.length ? (
            <>
              <View style={styles.vegFilterRow}>
                {VEG_FILTERS.map((option) => {
                  const isActive = vegFilter === option.key;
                  return (
                    <PressableScale
                      key={option.key}
                      haptic={false}
                      scaleTo={0.95}
                      onPress={() => setVegFilter(option.key)}
                      style={[styles.vegFilterPill, isActive ? styles.vegFilterPillActive : null]}
                    >
                      {option.key !== 'ALL' ? (
                        <FoodTypeDot type={option.key === 'VEG' ? 'VEG' : 'NON_VEG'} size={9} />
                      ) : null}
                      <Text
                        style={[
                          theme.text.label,
                          { color: isActive ? theme.colors.text.brand : theme.colors.text.secondary },
                        ]}
                      >
                        {option.label}
                      </Text>
                    </PressableScale>
                  );
                })}
              </View>

              {menuSections.map((section) => (
                <View key={section.title} style={styles.menuSection}>
                  <Text style={[{ color: theme.colors.text.primary }, theme.text.h4, styles.menuSectionTitle]}>{section.title}</Text>
                  <View style={styles.menuList}>
                    {section.items.map((meal) => (
                      <MealCard
                        key={meal.id}
                        meal={meal}
                        onPress={() =>
                          navigation.navigate('MealDetail', { mealId: meal.id, mealName: meal.name })
                        }
                        onAdd={() => addToCart(meal)}
                        quantity={getQuantity(meal.id)}
                        onChangeQuantity={(next) => changeQuantity(meal.id, next)}
                        onToggleFavorite={() => toggleFavorite.mutate(meal.id)}
                      />
                    ))}
                  </View>
                </View>
              ))}
            </>
          ) : (
            <EmptyState title="No dishes listed yet" description="Check back soon." />
          )
        ) : null}

        {tab === 'foodfeed' ? (
          isMediaLoading ? (
            <View style={styles.mediaGridSkeleton}>
              <Skeleton height={160} radius={theme.radius.card} />
              <Skeleton height={160} radius={theme.radius.card} />
              <Skeleton height={160} radius={theme.radius.card} />
              <Skeleton height={160} radius={theme.radius.card} />
            </View>
          ) : media?.length ? (
            <KitchenFoodFeedSection
              media={media}
              onPressItem={(index) =>
                navigation.navigate('KitchenGallery', {
                  kitchenId: kitchen.id,
                  initialIndex: index,
                })
              }
            />
          ) : (
            <EmptyState
              title="No posts yet"
              description="This kitchen has not shared any behind-the-scenes shots or reels."
            />
          )
        ) : null}

        {tab === 'reviews' ? (
          <View style={styles.reviewsSection}>
            {reviewSummary && reviewSummary.total > 0 ? (
              <RatingSummary summary={reviewSummary} />
            ) : null}

            {isReviewsLoading ? (
              <View style={styles.reviewList}>
                <Skeleton height={140} radius={theme.radius.card} />
                <Skeleton height={140} radius={theme.radius.card} />
              </View>
            ) : reviews?.items.length ? (
              <>
                <View style={styles.reviewList}>
                  {reviews.items.map((review) => (
                    <ReviewCard
                      key={review.id}
                      review={review}
                      onHelpful={() => markHelpful.mutate(review.id)}
                    />
                  ))}
                </View>
                <Pressable
                  onPress={() =>
                    navigation.navigate('KitchenReviews', {
                      kitchenId: kitchen.id,
                      kitchenName: kitchen.name,
                    })
                  }
                  style={styles.seeAllReviews}
                >
                  <Text style={[theme.text.label, styles.seeAllText]}>See all reviews</Text>
                </Pressable>
              </>
            ) : (
              <EmptyState
                title="No reviews yet"
                description="Be the first to tell others what you thought."
                actionLabel="Write a review"
                onAction={() =>
                  navigation.navigate('WriteReview', {
                    kitchenId: kitchen.id,
                    kitchenName: kitchen.name,
                  })
                }
              />
            )}
          </View>
        ) : null}

        {tab === 'subscriptions' ? (
          isSubscriptionPlansLoading ? (
            <View style={styles.menuList}>
              <Skeleton height={280} radius={theme.radius.card} />
              <Skeleton height={280} radius={theme.radius.card} />
            </View>
          ) : subscriptionPlans?.length ? (
            <View style={styles.menuList}>
              {subscriptionPlans.map((plan) => (
                <SubscriptionPlanCard key={plan.id} plan={plan} kitchenId={kitchen.id} />
              ))}
            </View>
          ) : (
            <EmptyState
              icon={<CalendarCheck size={38} color={theme.colors.primary[600]} strokeWidth={1.8} />}
              title="No subscription plans yet"
              description="This kitchen hasn't set up subscription plans yet — check back soon!"
            />
          )
        ) : null}
      </ScrollView>
      {/* Pinned: stays on screen while the page scrolls */}
      <View style={[styles.coverBar, stuck ? styles.barStuck : null]} pointerEvents="box-none">
        <AppBar
          variant="transparent"
          title={stuck ? kitchen.name : undefined}
          onBack={navigation.goBack}
          centerTitle={false}
          right={
            <>
              <AppBarAction
                floating
                accessibilityLabel={kitchen.isFollowing ? 'Unfollow' : 'Follow'}
                onPress={() => toggleFollow.mutate()}
              >
                <Heart
                  size={18}
                  color={
                    kitchen.isFollowing ? theme.colors.primary[600] : theme.colors.text.primary
                  }
                  fill={kitchen.isFollowing ? theme.colors.primary[600] : 'transparent'}
                  strokeWidth={2.2}
                />
              </AppBarAction>
              <AppBarAction floating accessibilityLabel="Share kitchen" onPress={handleShare}>
                <Share2 size={18} color={theme.colors.text.primary} strokeWidth={2.2} />
              </AppBarAction>
            </>
          }
        />
      </View>

      {conflictDialog}
    </View>
  );
};

const Stat: React.FC<{ label: string; value: string }> = ({ label, value }) => {
    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
  return (
(
  <View style={styles.stat}>
    <Text style={[{ color: theme.colors.text.primary }, theme.text.h3]}>{value}</Text>
    <Text style={[theme.text.caption, styles.statLabel]}>{label}</Text>
  </View>
)
  );
};

export default KitchenProfile;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.colors.surface.page,
  },
  loading: {
    padding: theme.layout.screenPadding,
    gap: theme.spacing.md,
  },
  scroll: {
    paddingBottom: theme.spacing.xxxl + MINI_CART_BAR_CLEARANCE,
  },
  cover: {
    height: 200,
    backgroundColor: theme.colors.neutral[200],
  },
  barStuck: {
    backgroundColor: theme.colors.surface.base,
    ...theme.elevation.sm,
  },
  coverBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  identity: {
    flexDirection: 'row',
    gap: theme.spacing.md,
    paddingHorizontal: theme.layout.screenPadding,
    marginTop: -34,
  },
  logoWrap: {
    width: 76,
    height: 76,
  },
  logo: {
    ...theme.elevation.sm,
    width: 76,
    height: 76,
    borderRadius: theme.radius.card,
    borderWidth: 3,
    borderColor: theme.colors.surface.base,
    backgroundColor: theme.colors.neutral[100],
  },
  logoFallback: {
    backgroundColor: theme.colors.primary[100],
  },
  logoVerified: {
    position: 'absolute',
    right: -4,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: theme.colors.accent[600],
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: theme.colors.surface.base,
  },
  identityText: {
    flex: 1,
    paddingTop: theme.spacing.xxl,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  name: {
    flexShrink: 1,
  },
  tagline: {
    color: theme.colors.text.secondary,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: theme.spacing.md,
    marginTop: theme.spacing.sm,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    color: theme.colors.text.tertiary,
  },
  trustCard: {
    marginHorizontal: theme.layout.screenPadding,
    marginTop: theme.spacing.lg,
  },
  trustInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    backgroundColor: theme.colors.surface.base,
  },
  trustBadge: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary[600],
  },
  trustBody: { flex: 1, gap: 6 },
  trustTitle: { color: theme.colors.text.primary, fontWeight: '800' },
  trustChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  trustChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: theme.colors.surface.brandWash,
  },
  trustChipText: { color: theme.colors.text.brand, fontWeight: '600' },
  description: {
    color: theme.colors.text.secondary,
    paddingHorizontal: theme.layout.screenPadding,
    marginTop: theme.spacing.lg,
  },
  descriptionToggle: {
    color: theme.colors.primary[600],
    paddingHorizontal: theme.layout.screenPadding,
    marginTop: 4,
  },
  statsRow: {
    flexDirection: 'row',
    marginTop: theme.spacing.lg,
    marginHorizontal: theme.layout.screenPadding,
    paddingVertical: theme.spacing.lg,
    borderRadius: theme.radius.card,
    backgroundColor: theme.colors.surface.raised,
    ...theme.elevation.sm,
  },
  statDivider: {
    width: 1,
    marginVertical: 2,
    backgroundColor: theme.colors.borders.subtle,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
  },
  statLabel: {
    color: theme.colors.text.tertiary,
    marginTop: 2,
  },
  followRow: {
    paddingHorizontal: theme.layout.screenPadding,
    marginTop: theme.spacing.md,
  },
  tabs: {
    paddingVertical: theme.spacing.lg,
  },
  vegFilterRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.layout.screenPadding,
    marginBottom: theme.spacing.lg,
  },
  vegFilterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 30,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surface.raised,
    borderWidth: 1,
    borderColor: theme.colors.borders.subtle,
  },
  vegFilterPillActive: {
    backgroundColor: theme.colors.surface.brandWash,
    borderColor: theme.colors.borders.brand,
  },
  menuSection: {
    marginBottom: theme.spacing.xl,
  },
  menuSectionTitle: {
    paddingHorizontal: theme.layout.screenPadding,
    marginBottom: theme.spacing.md,
  },
  menuList: {
    paddingHorizontal: theme.layout.screenPadding,
    gap: theme.spacing.md,
  },
  mediaGridSkeleton: {
    paddingHorizontal: theme.layout.screenPadding,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.md,
  },
  reviewsSection: {
    gap: theme.spacing.md,
  },
  reviewList: {
    paddingHorizontal: theme.layout.screenPadding,
    gap: theme.spacing.md,
  },
  seeAllReviews: {
    alignItems: 'center',
    paddingVertical: theme.spacing.md,
  },
  seeAllText: {
    color: theme.colors.primary[600],
  },
});
