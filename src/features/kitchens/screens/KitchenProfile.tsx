import React, { useMemo, useRef, useState } from 'react';
import OptimizedImage from '@components/OptimizedImage';
import LikeHeart from '@components/ui/LikeHeart';
import { Modal, Pressable, ScrollView, Share, StyleSheet, Text, View, Dimensions } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import LinearGradient from 'react-native-linear-gradient';
import {
  AlertCircle,
  CalendarCheck,
  Check,
  Clapperboard,
  Clock,
  MapPin,
  Share2,
  Star,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react-native';
import PressableScale from '@animations/PressableScale';
import { enterRise } from '@animations/motion';
import { formatCompact } from '@utils/format';
import {
  AppBar,
  AppBarAction,
  Badge,
  Button,
  EmptyState,
  FoodTypeDot,
  Skeleton,
  VerifiedBadge,
} from '@components/ui';
import { RatingPill } from '@components/ui/Rating';
import MealCard from '@components/MealCard';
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

type Route = RouteProp<PrivateStackParamList, 'KitchenProfile'>;
type Tab = 'menu' | 'foodfeed' | 'reviews' | 'subscriptions';
type VegFilter = 'ALL' | 'VEG' | 'NON_VEG';

const TAB_INDICATOR_WIDTH = 26;

const TABS: Array<{ key: Tab; label: string; icon: LucideIcon }> = [
  { key: 'menu', label: 'Menu', icon: UtensilsCrossed },
  { key: 'foodfeed', label: 'Food Feed', icon: Clapperboard },
  { key: 'reviews', label: 'Reviews', icon: Star },
  { key: 'subscriptions', label: 'Subscriptions', icon: CalendarCheck },
];

/** What the green tick means — shown in the small overlay when it is tapped. */
const verifiedPoints = (hygieneScore: number | null) => [
  'FSSAI licence checked',
  'Kitchen inspected in person',
  ...(hygieneScore ? [`Hygiene score ${hygieneScore}/5`] : []),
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
  // A touch anywhere other than the description closes it again (child touch handlers run first).
  const touchedDescription = useRef(false);
  const [stuck, setStuck] = useState(false);
  const [verifiedOpen, setVerifiedOpen] = useState(false);
  // Selected-tab indicator: a short bar that glides between tabs.
  const tabWidth = useSharedValue(0);
  const tabIndex = useSharedValue(0);
  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tabIndex.value * tabWidth.value + (tabWidth.value - TAB_INDICATOR_WIDTH) / 2 }],
    opacity: tabWidth.value > 0 ? 1 : 0,
  }));
  const selectTab = (key: Tab) => {
    setTab(key);
    tabIndex.value = withTiming(
      TABS.findIndex((t) => t.key === key),
      { duration: 280, easing: Easing.out(Easing.cubic) },
    );
  };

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
        onTouchStart={() => {
          if (descExpanded && !touchedDescription.current) setDescExpanded(false);
          touchedDescription.current = false;
        }}
        onScroll={(e) => {
          const past = e.nativeEvent.contentOffset.y > 150;
          if (past !== stuck) setStuck(past);
        }}
      >
        {/* ── Cover ─────────────────────────────────────────────────── */}
        <View style={styles.cover}>
          {kitchen.coverImage ? (
            <OptimizedImage
              uri={kitchen.coverImage}
              style={StyleSheet.absoluteFillObject}
              width={Dimensions.get('window').width}
              height={200}
              resizeMode="cover"
            />
          ) : null}
          <LinearGradient
            colors={theme.colors.overlay.imageFade}
            style={StyleSheet.absoluteFillObject}
          />
          <View style={styles.coverStatus}>
            <Badge
              label={kitchen.isOpenNow ? 'Open now' : 'Closed'}
              tone={kitchen.isOpenNow ? 'accent' : 'neutral'}
            />
          </View>
        </View>

        {kitchen.closure ? (
          <View accessibilityRole="alert" style={styles.closedNotice}>
            <Text style={[theme.text.label, { color: theme.colors.text.primary }]}>{`Closed until ${formatClosureDay(kitchen.closure.until)}`}</Text>
            {kitchen.closure.message ? (
              <Text style={[theme.text.caption, { color: theme.colors.text.secondary }]}>{kitchen.closure.message}</Text>
            ) : null}
          </View>
        ) : null}

        {/* ── Identity ──────────────────────────────────────────────── */}
        <Animated.View entering={enterRise(0)} style={styles.identity}>
          <View style={styles.logoWrap}>
            {kitchen.logoUrl ? (
              <OptimizedImage uri={kitchen.logoUrl} style={styles.logo} resizeMode="cover" />
            ) : (
              <View style={[styles.logo, styles.logoFallback]} />
            )}
          </View>

          <View style={styles.identityText}>
            <View style={styles.nameRow}>
              <Text style={[{ color: theme.colors.text.primary }, theme.text.h1, styles.name]} numberOfLines={2}>
                {kitchen.name}
              </Text>
              {kitchen.isVerified ? (
                <Pressable
                  onPress={() => setVerifiedOpen(true)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel="What is verified about this kitchen"
                >
                  <VerifiedBadge showLabel={false} size={22} />
                </Pressable>
              ) : null}
            </View>
            {kitchen.username ? (
              <Text style={[theme.text.label, styles.username]} numberOfLines={1}>
                @{kitchen.username}
              </Text>
            ) : null}
            {kitchen.tagline ? (
              <Text style={[theme.text.body, styles.tagline]} numberOfLines={2}>
                {kitchen.tagline}
              </Text>
            ) : null}

          </View>
        </Animated.View>

        {kitchen.description ? (
          <Pressable
            onTouchStart={() => {
              touchedDescription.current = true;
            }}
            onPress={() => setDescExpanded((current) => !current)}
          >
            <Text
              style={[theme.text.body, styles.description]}
              numberOfLines={descExpanded ? undefined : 3}
            >
              {kitchen.description}
            </Text>
          </Pressable>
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
        </View>

        <Animated.View entering={enterRise(2)} style={styles.statsRow}>
          <Stat label="dishes" value={String(kitchen.counts.meals)} />
          <View style={styles.statDot} />
          <Stat label="followers" value={formatCompact(kitchen.followerCount)} />
          <View style={styles.statDot} />
          <Stat label="reviews" value={formatCompact(kitchen.counts.reviews)} />
        </Animated.View>

        <View style={styles.followRow}>
          <Button
            title={kitchen.isFollowing ? 'Following' : 'Follow Kitchen'}
            variant={kitchen.isFollowing ? 'outline' : 'primary'}
            onPress={() => toggleFollow.mutate()}
            size="md"
          />
        </View>

        {/* ── Tabs: icons only, one row, a line under each ───── */}
        <View
          style={styles.tabBar}
          onLayout={(e) => {
            tabWidth.value = e.nativeEvent.layout.width / TABS.length;
          }}
        >
          {TABS.map((item) => {
            const active = tab === item.key;
            const Icon = item.icon;
            const color = active ? theme.colors.text.brand : theme.colors.text.tertiary;
            return (
              <Pressable
                key={item.key}
                onPress={() => selectTab(item.key)}
                style={styles.tabItem}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={item.label}
              >
                <Icon size={20} color={color} strokeWidth={active ? 2.4 : 2} />
              </Pressable>
            );
          })}
          <Animated.View style={[styles.tabIndicator, indicatorStyle]} pointerEvents="none" />
        </View>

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
              icon={<CalendarCheck size={38} color={theme.colors.text.brand} strokeWidth={1.8} />}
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
                <LikeHeart size={18} liked={kitchen.isFollowing} color={theme.colors.text.primary} likedColor={theme.colors.primary[600]} />
              </AppBarAction>
              <AppBarAction floating accessibilityLabel="Share kitchen" onPress={handleShare}>
                <Share2 size={18} color={theme.colors.text.primary} strokeWidth={2.2} />
              </AppBarAction>
            </>
          }
        />
      </View>

      {/* Small overlay: what "Verified" covers */}
      <Modal
        visible={verifiedOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setVerifiedOpen(false)}
        statusBarTranslucent
      >
        <Pressable style={styles.overlay} onPress={() => setVerifiedOpen(false)}>
          <Pressable style={styles.overlayCard} onPress={() => undefined}>
            <View style={styles.overlayHeader}>
              <VerifiedBadge showLabel={false} size={26} />
              <Text style={[theme.text.h3, styles.overlayTitle]}>Verified kitchen</Text>
            </View>
            {verifiedPoints(kitchen.hygieneScore).map((t) => (
              <View key={t} style={styles.overlayRow}>
                <Check size={15} color={theme.colors.text.brand} strokeWidth={3} />
                <Text style={[theme.text.body, styles.overlayText]}>{t}</Text>
              </View>
            ))}
          </Pressable>
        </Pressable>
      </Modal>
      {conflictDialog}
    </View>
  );
};

const Stat: React.FC<{ label: string; value: string }> = ({ label, value }) => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <Text style={[theme.text.caption, styles.statLabel]}>
      <Text style={[theme.text.label, { color: theme.colors.text.primary }]}>{value}</Text> {label}
    </Text>
  );
};

export default KitchenProfile;

/** `2026-11-14` -> "14 Nov" without going through Date parsing in the device zone. */
function formatClosureDay(ymd: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return ymd;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${Number(m[3])} ${months[Number(m[2]) - 1] ?? ''}`;
}

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  closedNotice: {
    marginHorizontal: theme.layout.screenPadding,
    marginTop: theme.spacing.md,
    // The identity row below pulls up by 34 to overlap the cover; keep the logo clear of this notice.
    marginBottom: 34 + theme.spacing.md,
    padding: theme.spacing.md,
    borderRadius: theme.radius.card,
    backgroundColor: theme.colors.surface.subtle,
    borderWidth: 1,
    borderColor: theme.colors.state.warning,
    gap: 2,
  },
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
  identityText: {
    flex: 1,
    paddingTop: theme.spacing.xxl,
  },
  coverStatus: {
    position: 'absolute',
    right: theme.layout.screenPadding,
    bottom: theme.spacing.sm,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  name: {
    flexShrink: 1,
  },
  username: {
    color: theme.colors.text.brand,
    marginTop: 2,
  },
  // One continuous hairline under the whole row; only the selected tab gets a thicker line over it.
  tabBar: {
    flexDirection: 'row',
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borders.subtle,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    paddingTop: theme.spacing.sm,
    paddingBottom: theme.spacing.md,
  },
  tabIndicator: {
    position: 'absolute',
    left: 0,
    bottom: -1,
    width: TAB_INDICATOR_WIDTH,
    height: 3,
    borderRadius: 2,
    backgroundColor: theme.colors.text.brand,
  },
  overlay: {
    flex: 1,
    backgroundColor: theme.colors.overlay.scrimSoft,
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing.xl,
  },
  overlayCard: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: theme.colors.surface.base,
    borderRadius: theme.radius.xl,
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
  },
  overlayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  overlayTitle: {
    color: theme.colors.text.primary,
  },
  overlayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  overlayText: {
    color: theme.colors.text.secondary,
    flex: 1,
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
    paddingHorizontal: theme.layout.screenPadding,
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
    paddingHorizontal: theme.layout.screenPadding,
    marginTop: theme.spacing.sm,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.sm,
    paddingHorizontal: theme.layout.screenPadding,
  },
  statDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: theme.colors.text.tertiary,
  },
  statLabel: {
    color: theme.colors.text.secondary,
  },
  followRow: {
    paddingHorizontal: theme.layout.screenPadding,
    marginTop: theme.spacing.md,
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
    color: theme.colors.text.brand,
  },
});
