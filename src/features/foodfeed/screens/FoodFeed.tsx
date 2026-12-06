import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, type ListRenderItemInfo, Pressable, RefreshControl, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertCircle, ChevronLeft, Clapperboard, Search, X } from 'lucide-react-native';
import AppGradient from '@components/AppGradient';
import { Chip, ChipRow, EmptyState, Screen, Skeleton } from '@components/ui';
import type { Reel } from '@api/types';
import type { PrivateNavigation } from '@app/navigation/navigation.types';
import { useAddToCartFlow } from '@features/cart/hooks/useAddToCartFlow';
import { useCartQuantityControls } from '@features/cart/hooks/useCart';
import { useAuthStore } from '@features/authentication/store/authStore';
import { useCuisines } from '@features/home/hooks/useHomeFeed';
import { MINI_CART_BAR_CLEARANCE } from '@components/MiniCartBar';
import { useTabBarFootprint, useTabBarScrollHandler } from '@app/navigation/private/tabBarVisibility';
import FoodFeedCard from '../components/FoodFeedCard';
import {
  recordReelShare,
  recordReelView,
  useReelFeed,
  useSavedReels,
  useToggleReelLike,
} from '../hooks/useReels';
import { prefetchImages } from '@utils/imagePrefetch';
import { reelPosterUri } from '../reelPoster';
import { SCREEN_WIDTH } from '@utils/screen';
import { useTheme } from "@app/theme/useTheme";

/**
 * Food Feed — a normal scrollable browse list, one reel preview per row.
 *
 * The full-screen swipe-through player (`ReelViewer`) is a tap away, not the
 * default: scrolling here costs nothing (no video takes over the screen),
 * while tapping a card commits to watching it full-screen and continuing from
 * there — the split Instagram's own feed vs. Reels tab makes for the same reason.
 */
const MEDIA_WIDTH = SCREEN_WIDTH - 40;
const MEDIA_HEIGHT = Math.round(MEDIA_WIDTH * 1.2);
const posterSource = (r: Reel) => ({
  uri: reelPosterUri(r, MEDIA_WIDTH, MEDIA_HEIGHT),
  width: MEDIA_WIDTH,
  height: MEDIA_HEIGHT,
});

const FoodFeed = () => {
    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<PrivateNavigation>();
  const insets = useSafeAreaInsets();
  const onTabBarScroll = useTabBarScrollHandler();
  const tabBarFootprint = useTabBarFootprint();
  const [cuisineId, setCuisineId] = useState<string | undefined>(undefined);
  const [muted, setMuted] = useState(true);
  const [showSaved, setShowSaved] = useState(false);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  const cuisinesQuery = useCuisines();
  // What the user is typing vs. what we actually search for (waits for a short pause in typing).
  const [searchText, setSearchText] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSearchTerm(searchText.trim()), 350);
    return () => clearTimeout(timer);
  }, [searchText]);
  const feedQuery = useReelFeed('for_you', undefined, cuisineId, searchTerm || undefined);
  const savedQuery = useSavedReels();
  const toggleLike = useToggleReelLike();
  const { addToCart, conflictDialog } = useAddToCartFlow();
  const { getQuantity, changeQuantity } = useCartQuantityControls();

  const reels = useMemo(
    () =>
      showSaved
        ? savedQuery.data?.items ?? []
        : feedQuery.data?.pages.flatMap((page) => page.items) ?? [],
    [showSaved, savedQuery.data, feedQuery.data],
  );

  // Same screen, two sources: the For You feed, or the reels the user saved.
  const query = showSaved
    ? {
        isLoading: savedQuery.isLoading,
        isError: savedQuery.isError,
        isRefetching: savedQuery.isRefetching,
        isFetchingNextPage: false,
        hasNextPage: false,
        fetchNextPage: () => undefined,
        refetch: savedQuery.refetch,
      }
    : feedQuery;

  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 60, minimumViewTime: 250 }).current;

  const handleShare = useCallback((reel: Reel) => {
    recordReelShare(reel.id);
    Share.share({
      message: `${reel.kitchen.name} on FreshBhoj${reel.meal ? ` — ${reel.meal.name}` : ''}\nhttps://freshbhoj.com/reels/${reel.id}`,
    }).catch(() => undefined);
  }, []);

  // Stable, reel-taking handlers: FoodFeedCard is memoised, so a quantity change in one row no longer re-renders every row.
  const likeRef = useRef(toggleLike.mutate);
  likeRef.current = toggleLike.mutate;
  const addRef = useRef(addToCart);
  addRef.current = addToCart;
  const qtyRef = useRef(changeQuantity);
  qtyRef.current = changeQuantity;
  const handleOpen = useCallback(
    (reel: Reel) => navigation.navigate('ReelViewer', { reelId: reel.id, feed: 'for_you', cuisineId }),
    [navigation, cuisineId],
  );
  const handleLike = useCallback((reel: Reel) => likeRef.current(reel.id), []);
  const handleOpenKitchen = useCallback(
    (reel: Reel) => navigation.navigate('KitchenProfile', { kitchenId: reel.kitchen.id, kitchenName: reel.kitchen.name }),
    [navigation],
  );
  const handleAddToCart = useCallback((reel: Reel) => {
    if (!reel.meal) return;
    addRef.current(
      {
        id: reel.meal.id,
        name: reel.meal.name,
        isOrderable: reel.meal.isAvailable,
        image: reel.meal.image,
        price: reel.meal.price,
        mrp: reel.meal.mrp,
        foodType: reel.meal.foodType,
        calories: reel.meal.calories,
        proteinG: reel.meal.proteinG,
        isAvailable: reel.meal.isAvailable,
        kitchen: reel.kitchen,
      },
      { sourceReelId: reel.id },
    );
  }, []);
  const handleChangeQuantity = useCallback((mealId: string, next: number) => qtyRef.current(mealId, next), []);
  const toggleMute = useCallback(() => setMuted((prev) => !prev), []);

  // Posters of the first screenful and of the rows just below the viewport: on screen before the user scrolls to them.
  const reelsRef = useRef(reels);
  reelsRef.current = reels;
  useEffect(() => {
    prefetchImages(reels.slice(0, 6).map(posterSource), 6);
  }, [reels]);
  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: Array<{ item: Reel; index: number | null }> }) => {
      viewableItems.forEach(({ item }) => recordReelView(item.id));
      const last = viewableItems[viewableItems.length - 1]?.index;
      if (typeof last === 'number') prefetchImages(reelsRef.current.slice(last + 1, last + 5).map(posterSource), 4);
    },
  ).current;

  const keyExtractor = useCallback((reel: Reel) => reel.id, []);
  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<Reel>) => (
      <FoodFeedCard
        reel={item}
        muted={muted}
        onToggleMute={toggleMute}
        onPress={handleOpen}
        onLike={handleLike}
        onShare={handleShare}
        onOpenKitchen={handleOpenKitchen}
        onAddToCart={handleAddToCart}
        quantity={item.meal ? getQuantity(item.meal.id) : 0}
        onChangeQuantity={item.meal ? handleChangeQuantity : undefined}
      />
    ),
    [muted, toggleMute, handleOpen, handleLike, handleShare, handleOpenKitchen, handleAddToCart, getQuantity, handleChangeQuantity],
  );
  const queryRef = useRef(query);
  queryRef.current = query;
  const onEndReached = useCallback(() => {
    const q = queryRef.current;
    if (q.hasNextPage && !q.isFetchingNextPage) q.fetchNextPage();
  }, []);

  return (
    <Screen background="page" edges={[]} barStyle="light-content">
      {/* Same green wash as Home and the category pages, easing into the page. */}
      <View style={[styles.header, { paddingTop: insets.top + theme.spacing.sm }]}>
        <AppGradient
          colors={[
            theme.colors.primary[900],
            theme.colors.primary[600],
            theme.colors.primary[400],
            `${theme.colors.surface.pageSolid}00`,
          ]}
          locations={[0, 0.4, 0.75, 1]}
          glow
          direction="vertical"
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        <View style={styles.headerRow}>
          <Pressable
            onPress={() => navigation.navigate('MainTabs', { screen: 'Home' })}
            accessibilityRole="button"
            accessibilityLabel="Back"
            hitSlop={theme.layout.hitSlop}
            style={styles.headerIconButton}
          >
            <ChevronLeft size={22} color={theme.colors.text.inverse} strokeWidth={2.4} />
          </Pressable>

          <View style={styles.headerTitleWrap}>
            <Text style={[theme.text.h2, styles.headerTitle]}>Food Feed</Text>
            <Text style={[theme.text.caption, styles.headerSubtitle]}>Watch what you like</Text>
          </View>

        </View>

        <View style={styles.searchBar}>
          <Search size={17} color={theme.colors.text.tertiary} strokeWidth={2.3} />
          <TextInput
            value={searchText}
            onChangeText={(text) => {
              setSearchText(text);
              if (text) setShowSaved(false);
            }}
            placeholder="Search dishes, kitchens, #hashtags"
            placeholderTextColor={theme.colors.text.tertiary}
            style={styles.searchInput}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
            selectionColor={theme.colors.primary[600]}
            accessibilityLabel="Search reels"
          />
          {searchText ? (
            <Pressable
              onPress={() => {
                setSearchText('');
                setSearchTerm('');
              }}
              hitSlop={theme.layout.hitSlop}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              style={styles.searchClear}
            >
              <X size={13} color={theme.colors.text.inverse} strokeWidth={3} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <ChipRow style={styles.chipRow}>
        <Chip label="All" selected={!cuisineId && !showSaved} onPress={() => { setShowSaved(false); setCuisineId(undefined); }} />
        {isAuthenticated ? <Chip label="Saved" selected={showSaved} onPress={() => setShowSaved(true)} /> : null}
        {(cuisinesQuery.data ?? []).map((cuisine) => (
          <Chip
            key={cuisine.id}
            label={cuisine.name}
            selected={!showSaved && cuisineId === cuisine.id}
            onPress={() => { setShowSaved(false); setCuisineId(cuisine.id); }}
          />
        ))}
      </ChipRow>

      {query.isLoading ? (
        <View style={styles.listPadding}>
          {[0, 1].map((i) => (
            <Skeleton key={i} height={420} radius={theme.radius.card} style={styles.skeletonCard} />
          ))}
        </View>
      ) : query.isError && !reels.length ? (
        <EmptyState
          icon={<AlertCircle size={36} color={theme.colors.state.error} strokeWidth={1.8} />}
          title="Could not load reels"
          description="Check your connection and try again."
          actionLabel="Retry"
          onAction={() => query.refetch()}
        />
      ) : (
        <FlatList
          data={reels}
          refreshControl={
            <RefreshControl
              refreshing={query.isRefetching && !query.isFetchingNextPage}
              onRefresh={() => query.refetch()}
              tintColor={theme.colors.text.brand}
            />
          }
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          windowSize={7}
          initialNumToRender={2}
          maxToRenderPerBatch={2}
          updateCellsBatchingPeriod={50}
          removeClippedSubviews
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          onScroll={onTabBarScroll}
          scrollEventThrottle={16}
          viewabilityConfig={viewabilityConfig}
          onViewableItemsChanged={onViewableItemsChanged}
          onEndReachedThreshold={1.5}
          onEndReached={onEndReached}
          contentContainerStyle={
            reels.length
              ? [styles.listContent, { paddingBottom: MINI_CART_BAR_CLEARANCE + tabBarFootprint }]
              : styles.emptyContent
          }
          ListEmptyComponent={
            <EmptyState
              icon={<Clapperboard size={36} color={theme.colors.text.brand} strokeWidth={1.8} />}
              title={showSaved ? 'No saved reels' : searchTerm ? 'No matching reels' : 'No reels yet'}
              description={
                showSaved
                  ? 'Tap the bookmark on a reel to keep it here.'
                  : searchTerm
                  ? `Nothing found for “${searchTerm}”. Try a dish, a kitchen or a hashtag.`
                  : cuisineId
                  ? 'Nothing in this cuisine right now — try another filter.'
                  : 'Our kitchens are filming. Check back shortly.'
              }
              actionLabel={searchTerm ? 'Clear search' : cuisineId ? 'Clear filter' : undefined}
              onAction={searchTerm ? () => { setSearchText(''); setSearchTerm(''); } : cuisineId ? () => setCuisineId(undefined) : undefined}
            />
          }
        />
      )}

      {conflictDialog}
    </Screen>
  );
};

export default FoodFeed;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  header: {
    paddingHorizontal: theme.layout.screenPadding,
    paddingBottom: theme.spacing.xxl,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  headerIconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleWrap: {
    flex: 1,
  },
  headerTitle: {
    color: theme.colors.text.inverse,
  },
  headerSubtitle: {
    color: 'rgba(255,255,255,0.82)',
    marginTop: 1,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    height: 46,
    marginTop: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surface.base,
    ...theme.elevation.sm,
  },
  searchInput: {
    flex: 1,
    padding: 0,
    color: theme.colors.text.primary,
    fontSize: 14,
  },
  searchClear: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.text.tertiary,
  },
  chipRow: {
    paddingBottom: theme.spacing.md,
  },
  listContent: {
    paddingBottom: MINI_CART_BAR_CLEARANCE,
  },
  emptyContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  listPadding: {
    gap: theme.spacing.lg,
  },
  skeletonCard: {
    marginHorizontal: theme.layout.screenPadding,
    width: 'auto',
  },
});
