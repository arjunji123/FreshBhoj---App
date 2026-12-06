import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, Share, StyleSheet, View, type ListRenderItemInfo } from 'react-native';
import { useIsFocused, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { Skeleton } from '@components/ui';
import FocusAwareStatusBar from '@components/FocusAwareStatusBar';
import { qk, reelsApi } from '@api';
import type { Reel } from '@api/types';
import type { PrivateNavigation, PrivateStackParamList } from '@app/navigation/navigation.types';
import { useAddToCartFlow } from '@features/cart/hooks/useAddToCartFlow';
import ReelCard from '../components/ReelCard';
import {
  recordReelShare,
  recordReelView,
  useReelFeed,
  useToggleReelLike,
  useToggleReelSave,
} from '../hooks/useReels';
import { SCREEN_HEIGHT, SCREEN_WIDTH } from '@utils/screen';
import { useAppActive } from '@utils/useAppActive';
import { prefetchImages } from '@utils/imagePrefetch';
import { reelPosterUri } from '../reelPoster';
import { computePreloadWindow, hasPlayer, reelTier } from '../preloadWindow';
import { useTheme } from "@app/theme/useTheme";
import { neutral } from '@app/theme/palette';

type Route = RouteProp<PrivateStackParamList, 'ReelViewer'>;

/**
 * Full-screen reel player opened from a rail or a deep link.
 *
 * Same card as the Food Feed tab, but it starts on the requested reel and can
 * be scoped to one kitchen — so "watch how this dish is made" from the Home
 * rail lands you exactly there, still able to keep scrolling.
 */
const ReelViewer = () => {
    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<PrivateNavigation>();
  const insets = useSafeAreaInsets();
  const { params } = useRoute<Route>();

  const query = useReelFeed(params.feed ?? 'for_you', params.kitchenId, params.cuisineId);
  const toggleLike = useToggleReelLike();
  const toggleSave = useToggleReelSave();
  const { addToCart, conflictDialog } = useAddToCartFlow();

  // The feed's first page (`limit: 6`) may not contain the exact reel this
  // viewer was opened for — fetch it directly so the right one always opens,
  // regardless of which filtered feed it was tapped from.
  const targetReelQuery = useQuery({
    queryKey: qk.reels.detail(params.reelId ?? ''),
    queryFn: () => reelsApi.detail(params.reelId as string),
    enabled: Boolean(params.reelId),
    staleTime: 60_000,
  });

  const reels = useMemo(() => {
    const feedReels = query.data?.pages.flatMap((page) => page.items) ?? [];
    if (!targetReelQuery.data) return feedReels;
    return [targetReelQuery.data, ...feedReels.filter((reel) => reel.id !== targetReelQuery.data!.id)];
  }, [query.data, targetReelQuery.data]);

  // The target reel (when there is one) is always placed first by construction
  // above, so the viewer opens on it without needing to search for its index.
  const [activeIndex, setActiveIndex] = useState(0);
  const isResolvingTarget = Boolean(params.reelId) && !targetReelQuery.data && !targetReelQuery.isError;

  // A reel counts as "on screen" once it has been mostly visible for a beat, so a fast fling
  // does not start (and immediately kill) a player for every page it passes.
  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 80, minimumViewTime: 120 }).current;
  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: Array<{ index: number | null }> }) => {
      const first = viewableItems[0];
      if (typeof first?.index === 'number') setActiveIndex(first.index);
    },
  ).current;

  const appActive = useAppActive();
  const focused = useIsFocused();
  const suspended = !appActive || !focused;
  const [muted, setMuted] = useState(false);
  const toggleMute = useCallback(() => setMuted((m) => !m), []);

  // Preload window (see ../preloadWindow.ts): posters for the next 5 reels, next page 5 from the end.
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query;
  useEffect(() => {
    const win = computePreloadWindow(activeIndex, reels.length);
    prefetchImages(
      win.posters.map((i) => ({
        uri: reelPosterUri(reels[i], SCREEN_WIDTH, SCREEN_HEIGHT),
        width: SCREEN_WIDTH,
        height: SCREEN_HEIGHT,
      })),
      5,
    );
    if (win.fetchMore && hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [activeIndex, reels, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const handleShare = useCallback((reel: Reel) => {
    recordReelShare(reel.id);
    Share.share({
      message: `${reel.kitchen.name} on FreshBhoj\nhttps://freshbhoj.com/reels/${reel.id}`,
    }).catch(() => undefined);
  }, []);

  // One stable handler per action for every card, so memoised cards only re-render when their own tier changes.
  const likeRef = useRef(toggleLike.mutate);
  likeRef.current = toggleLike.mutate;
  const saveRef = useRef(toggleSave.mutate);
  saveRef.current = toggleSave.mutate;
  const addRef = useRef(addToCart);
  addRef.current = addToCart;
  const handleLike = useCallback((reel: Reel) => likeRef.current(reel.id), []);
  const handleSave = useCallback((reel: Reel) => saveRef.current(reel.id), []);
  const handleOpenKitchen = useCallback(
    (reel: Reel) => navigation.navigate('KitchenProfile', { kitchenId: reel.kitchen.id, kitchenName: reel.kitchen.name }),
    [navigation],
  );
  const handleOpenMeal = useCallback(
    (reel: Reel) =>
      reel.meal &&
      navigation.navigate('MealDetail', { mealId: reel.meal.id, mealName: reel.meal.name, sourceReelId: reel.id }),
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

  const keyExtractor = useCallback((reel: Reel) => reel.id, []);
  const getItemLayout = useCallback(
    (_: ArrayLike<Reel> | null | undefined, index: number) => ({ length: SCREEN_HEIGHT, offset: SCREEN_HEIGHT * index, index }),
    [],
  );
  const onEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const renderItem = useCallback(
    ({ item, index }: ListRenderItemInfo<Reel>) => (
      <ReelCard
        reel={item}
        height={SCREEN_HEIGHT}
        isActive={index === activeIndex}
        mountVideo={hasPlayer(reelTier(index, activeIndex))}
        suspended={suspended}
        muted={muted}
        onToggleMute={toggleMute}
        onView={recordReelView}
        onLike={handleLike}
        onSave={handleSave}
        onShare={handleShare}
        onOpenKitchen={handleOpenKitchen}
        onOpenMeal={handleOpenMeal}
        onAddToCart={handleAddToCart}
      />
    ),
    [activeIndex, suspended, muted, toggleMute, handleLike, handleSave, handleShare, handleOpenKitchen, handleOpenMeal, handleAddToCart],
  );

  if (isResolvingTarget || (!params.reelId && query.isLoading)) {
    return (
      <View style={styles.screen}>
        <FocusAwareStatusBar barStyle="light-content" />
        <Skeleton height={SCREEN_HEIGHT} radius={0} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <FocusAwareStatusBar barStyle="light-content" />

      <FlatList
        data={reels}
        extraData={activeIndex}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        pagingEnabled
        showsVerticalScrollIndicator={false}
        snapToInterval={SCREEN_HEIGHT}
        decelerationRate="fast"
        disableIntervalMomentum
        getItemLayout={getItemLayout}
        viewabilityConfig={viewabilityConfig}
        onViewableItemsChanged={onViewableItemsChanged}
        onEndReachedThreshold={2}
        onEndReached={onEndReached}
        // Window = active page +/- 2 screens: enough for 2 hot players ahead and 1 kept behind, no more.
        windowSize={5}
        initialNumToRender={2}
        maxToRenderPerBatch={2}
        updateCellsBatchingPeriod={40}
        removeClippedSubviews
      />

      <Pressable
        onPress={navigation.goBack}
        hitSlop={theme.layout.hitSlop}
        accessibilityRole="button"
        accessibilityLabel="Close"
        style={[styles.close, { top: insets.top + theme.spacing.md }]}
      >
        <X size={20} color={theme.colors.text.inverse} strokeWidth={2.5} />
      </Pressable>

      {conflictDialog}
    </View>
  );
};

export default ReelViewer;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: neutral[900],
  },
  close: {
    position: 'absolute',
    left: theme.layout.screenPadding,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
