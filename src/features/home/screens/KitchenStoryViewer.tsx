import React, { useCallback, useEffect, useRef, useState, useMemo } from 'react';
import OptimizedImage from '@components/OptimizedImage';
import LikeHeart from '@components/ui/LikeHeart';
import { Animated, PanResponder, Pressable, Share, StyleSheet, Text, View, Dimensions } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Share2, ShoppingBag, X } from 'lucide-react-native';
import { formatCurrency } from '@utils/format';
import FocusAwareStatusBar from '@components/FocusAwareStatusBar';
import type { StoryItem } from '@api/types';
import type { PrivateNavigation, PrivateStackParamList } from '@app/navigation/navigation.types';
import { useRequireAuth } from '@features/authentication/hooks/useRequireAuth';
import { useAddToCartFlow } from '@features/cart/hooks/useAddToCartFlow';
import { useMarkStorySeen, useRegisterStoryShare, useToggleStoryLike } from '../hooks/useHomeFeed';
import { prefetchImages } from '@utils/imagePrefetch';
import { useTheme } from "@app/theme/useTheme";
import GreenView from '@components/GreenView';

type Route = RouteProp<PrivateStackParamList, 'KitchenStoryViewer'>;

/**
 * Full-screen Kitchen Story viewer — tap right/left to advance/rewind within
 * this one kitchen's stories, auto-advancing on a per-story timer. Opened
 * from the Home rail; closing (or running out of stories) goes back there.
 *
 * Video stories fall back to their thumbnail — there's no video player
 * anywhere in the app yet (FoodFeed/Reels have the same limitation).
 */
const KitchenStoryViewer = () => {
    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<PrivateNavigation>();
  const insets = useSafeAreaInsets();
  const { params } = useRoute<Route>();

  const groups = params.groups;
  const [groupIdx, setGroupIdx] = useState(params.groupIndex ?? 0);
  const [items, setItems] = useState<StoryItem[]>(params.items);
  const [index, setIndex] = useState(Math.min(params.initialIndex ?? 0, params.items.length - 1));
  // Which kitchen is on screen — changes as the viewer moves on to the next / previous kitchen.
  const kitchen = groups?.[groupIdx]?.kitchen ?? {
    id: params.kitchenId,
    name: params.kitchenName,
    logoUrl: params.kitchenLogoUrl ?? null,
  };
  // Stories watched during this session, so a group we revisit doesn't start from an old "unseen" snapshot.
  const seenIdsRef = useRef(new Set<string>());
  const indexRef = useRef(index);
  const groupRef = useRef(groupIdx);
  const itemsLenRef = useRef(items.length);
  indexRef.current = index;
  groupRef.current = groupIdx;
  itemsLenRef.current = items.length;

  const markSeen = useMarkStorySeen();
  const toggleLike = useToggleStoryLike();
  const registerShare = useRegisterStoryShare();
  const { addToCart, conflictDialog } = useAddToCartFlow();
  const requireAuth = useRequireAuth();

  const current = items[index];

  // Keep the next 3 story frames (and the first frame of the next kitchen) already decoded-from-disk,
  // so tapping forward never shows an empty frame.
  useEffect(() => {
    const { width, height } = Dimensions.get('window');
    const next = items.slice(index + 1, index + 4).map((i) => i.thumbnailUrl ?? i.mediaUrl);
    const nextGroup = groups?.[groupIdx + 1]?.items[0];
    if (nextGroup) next.push(nextGroup.thumbnailUrl ?? nextGroup.mediaUrl);
    prefetchImages(next.map((uri) => ({ uri, width, height })), 4);
  }, [items, index, groups, groupIdx]);
  const progress = useRef(new Animated.Value(0)).current;
  // Guards against the last segment's animation-completion callback firing a
  // second `navigation.goBack()` after a manual tap already exited (the
  // in-flight Animated.timing for that segment isn't stopped when the index
  // doesn't change, since no re-render happens for a same-value setState).
  const hasExitedRef = useRef(false);

  const exitViewer = useCallback(() => {
    if (!hasExitedRef.current) {
      hasExitedRef.current = true;
      navigation.goBack();
    }
  }, [navigation]);

  /** Jump to another kitchen's stories, starting at its first unseen story (or the first one). */
  const openGroup = useCallback(
    (n: number) => {
      const group = groups?.[n];
      if (!group) return;
      const mapped = group.items.map((it) => ({ ...it, isSeen: it.isSeen || seenIdsRef.current.has(it.id) }));
      const firstUnseen = mapped.findIndex((it) => !it.isSeen);
      setGroupIdx(n);
      setItems(mapped);
      setIndex(firstUnseen >= 0 ? firstUnseen : 0);
    },
    [groups],
  );

  // Next story; at the end of a kitchen carry on to the next kitchen (seen or not); after the very last, leave.
  const goNext = useCallback(() => {
    if (indexRef.current + 1 < itemsLenRef.current) setIndex((i) => i + 1);
    else if (groups && groupRef.current + 1 < groups.length) openGroup(groupRef.current + 1);
    else exitViewer();
  }, [groups, openGroup, exitViewer]);

  useEffect(() => {
    if (!current) {
      navigation.goBack();
      return;
    }
    if (!current.isSeen) {
      seenIdsRef.current.add(current.id);
      markSeen.mutate(current.id);
      setItems((prev) => prev.map((it) => (it.id === current.id ? { ...it, isSeen: true } : it)));
    }

    progress.setValue(0);
    const durationMs = Math.max(current.durationSec, 3) * 1000;
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: durationMs,
      useNativeDriver: false,
    });
    animation.start(({ finished }) => {
      if (finished) goNext();
    });

    return () => animation.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, groupIdx]);

  const goPrev = useCallback(() => {
    if (indexRef.current > 0) setIndex((i) => i - 1);
    else if (groups && groupRef.current > 0) openGroup(groupRef.current - 1);
  }, [groups, openGroup]);

  // Swipe left for the next story, right for the previous one; swiping past the last story, or
  // swiping down, closes the viewer. Plain taps still go through to the tap zones below.
  const swipeRef = useRef({ goNext, goPrev, close: () => navigation.goBack() });
  swipeRef.current = { goNext, goPrev, close: () => navigation.goBack() };
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) =>
          Math.max(Math.abs(g.dx), Math.abs(g.dy)) > 14 && !hasExitedRef.current,
        onPanResponderRelease: (_e, g) => {
          const { dx, dy } = g;
          if (Math.abs(dy) > Math.abs(dx)) {
            if (dy > 70) swipeRef.current.close();
          } else if (dx < -50) {
            swipeRef.current.goNext();
          } else if (dx > 50) {
            swipeRef.current.goPrev();
          }
        },
      }),
    [],
  );

  const handleLike = () => {
    if (!current) return;
    const storyId = current.id;
    // Only flip the optimistic "liked" UI once the mutation is actually
    // going to run — for a guest that means only after the auth-gate sheet's
    // login completes and this action re-fires. Otherwise a dismissed login
    // sheet leaves the heart stuck "liked" with nothing to reconcile it.
    requireAuth(() => {
      const wasLiked = current.isLiked;
      setItems((prev) =>
        prev.map((it) =>
          it.id === storyId
            ? { ...it, isLiked: !wasLiked, likeCount: it.likeCount + (wasLiked ? -1 : 1) }
            : it,
        ),
      );
      toggleLike.mutate(storyId, {
        onSuccess: (result) => {
          setItems((prev) =>
            prev.map((it) =>
              it.id === storyId ? { ...it, isLiked: result.isLiked, likeCount: result.likeCount } : it,
            ),
          );
        },
        onError: () => {
          setItems((prev) =>
            prev.map((it) =>
              it.id === storyId
                ? { ...it, isLiked: wasLiked, likeCount: it.likeCount + (wasLiked ? 1 : -1) }
                : it,
            ),
          );
        },
      });
    });
  };

  const handleShare = async () => {
    if (!current) return;
    registerShare.mutate(current.id);
    try {
      await Share.share({
        message:
          `${kitchen.name} on FreshBhoj` +
          `${current.caption ? ` — ${current.caption}` : ''}\n` +
          `https://freshbhoj.com/kitchens/${kitchen.id}`,
      });
    } catch {
      // Ignored — a dismissed share sheet isn't an error.
    }
  };

  const handleOrderNow = () => {
    if (!current?.meal) return;
    addToCart(
      {
        id: current.meal.id,
        name: current.meal.name,
        isOrderable: true,
        image: current.meal.image,
        price: current.meal.price,
        foodType: current.meal.foodType,
        kitchen: { id: kitchen.id, name: kitchen.name },
      },
      { sourceStoryId: current.id },
      { onSuccess: () => navigation.navigate('Cart') },
    );
  };

  if (!current) return null;

  return (
    <View style={styles.screen} {...panResponder.panHandlers}>
      <FocusAwareStatusBar barStyle="light-content" />

      <OptimizedImage
        uri={current.thumbnailUrl ?? current.mediaUrl}
        style={StyleSheet.absoluteFillObject}
        width={Dimensions.get('window').width}
        height={Dimensions.get('window').height}
        resizeMode="cover"
      />
      <View style={styles.scrim} pointerEvents="none" />

      <View style={[styles.progressRow, { top: insets.top + theme.spacing.sm }]}>
        {items.map((item, i) => (
          <View key={item.id} style={styles.progressTrack}>
            <Animated.View
              style={[
                styles.progressFill,
                i < index
                  ? { width: '100%' }
                  : i === index
                  ? { width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }
                  : { width: '0%' },
              ]}
            />
          </View>
        ))}
      </View>

      <View style={[styles.header, { top: insets.top + theme.spacing.lg }]}>
        {/* Tap the kitchen to visit it. `replace` so the story timer can't pop the new page. */}
        <Pressable
          style={styles.kitchenLink}
          onPress={() =>
            navigation.replace('KitchenProfile', { kitchenId: kitchen.id, kitchenName: kitchen.name })
          }
          accessibilityRole="button"
          accessibilityLabel={`Open ${kitchen.name}`}
        >
          {kitchen.logoUrl ? (
            <OptimizedImage uri={kitchen.logoUrl} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Text style={styles.avatarInitial}>{kitchen.name.charAt(0).toUpperCase()}</Text>
            </View>
          )}
          <Text style={styles.kitchenName} numberOfLines={1}>
            {kitchen.name}
          </Text>
        </Pressable>
        <Pressable
          onPress={navigation.goBack}
          hitSlop={theme.layout.hitSlop}
          accessibilityRole="button"
          accessibilityLabel="Close"
        >
          <X size={22} color={theme.colors.text.inverse} strokeWidth={2.4} />
        </Pressable>
      </View>

      <Pressable style={styles.tapLeft} onPress={goPrev} accessibilityLabel="Previous story" />
      <Pressable style={styles.tapRight} onPress={goNext} accessibilityLabel="Next story" />

      {current.caption ? (
        <View style={[styles.captionWrap, { bottom: (current.meal ? 150 : 90) + insets.bottom }]}>
          <Text style={styles.caption}>{current.caption}</Text>
        </View>
      ) : null}

      <View style={[styles.actions, { bottom: (current.meal ? 220 : 160) + insets.bottom }]}>
        <Pressable onPress={handleLike} style={styles.actionButton} accessibilityLabel="Like this story">
          <LikeHeart size={22} itemKey={current.id} liked={current.isLiked} color={theme.colors.text.inverse} likedColor={'#FF6B6B'} />
          {current.hideLikeCount ? null : <Text style={styles.actionLabel}>{current.likeCount}</Text>}
        </Pressable>
        <Pressable onPress={handleShare} style={styles.actionButton} accessibilityLabel="Share this story">
          <Share2 size={20} color={theme.colors.text.inverse} strokeWidth={2.2} />
          <Text style={styles.actionLabel}>{current.shareCount}</Text>
        </Pressable>
      </View>

      {current.meal ? (
        <Pressable
          style={[styles.mealCard, { bottom: insets.bottom + theme.spacing.lg }]}
          onPress={handleOrderNow}
          accessibilityRole="button"
          accessibilityLabel={`Order ${current.meal.name}`}
        >
          {current.meal.image ? (
            <OptimizedImage uri={current.meal.image} style={styles.mealImage} />
          ) : (
            <View style={[styles.mealImage, styles.mealImageFallback]} />
          )}
          <View style={styles.mealInfo}>
            <Text style={styles.mealName} numberOfLines={1}>
              {current.meal.name}
            </Text>
            <Text style={styles.mealPrice}>{formatCurrency(current.meal.price)}</Text>
          </View>
          <GreenView style={styles.orderButton}>
            <ShoppingBag size={13} color={theme.colors.text.inverse} strokeWidth={2.4} />
            <Text style={styles.orderButtonText}>Order Now</Text>
          </GreenView>
        </Pressable>
      ) : null}

      {conflictDialog}
    </View>
  );
};

export default KitchenStoryViewer;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#0D1E19',
  },
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  progressRow: {
    position: 'absolute',
    left: theme.spacing.md,
    right: theme.spacing.md,
    flexDirection: 'row',
    gap: 4,
  },
  progressTrack: {
    flex: 1,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.35)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: theme.colors.palette.white,
    borderRadius: 2,
  },
  header: {
    position: 'absolute',
    left: theme.spacing.md,
    right: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  kitchenLink: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    marginRight: theme.spacing.sm,
    borderWidth: 1.5,
    borderColor: theme.colors.palette.white,
    backgroundColor: theme.colors.neutral[200],
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary[600],
  },
  avatarInitial: {
    ...theme.text.bodyMedium,
    color: theme.colors.palette.white,
  },
  kitchenName: {
    ...theme.text.h4,
    color: theme.colors.text.inverse,
    flex: 1,
    marginRight: theme.spacing.md,
  },
  tapLeft: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: '35%',
  },
  tapRight: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: '65%',
  },
  captionWrap: {
    position: 'absolute',
    left: theme.spacing.lg,
    right: theme.spacing.lg,
  },
  caption: {
    ...theme.text.bodyMedium,
    color: theme.colors.text.inverse,
  },
  actions: {
    position: 'absolute',
    right: theme.spacing.lg,
    gap: theme.spacing.lg,
    alignItems: 'center',
  },
  actionButton: {
    alignItems: 'center',
    gap: 3,
  },
  actionLabel: {
    ...theme.text.caption,
    color: theme.colors.text.inverse,
    fontWeight: '700',
  },
  mealCard: {
    position: 'absolute',
    left: theme.spacing.lg,
    right: theme.spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    backgroundColor: theme.colors.surface.base,
    borderRadius: theme.radius.card,
    padding: theme.spacing.sm,
    ...theme.elevation.md,
  },
  mealImage: {
    width: 48,
    height: 48,
    borderRadius: theme.radius.md,
  },
  mealImageFallback: {
    backgroundColor: theme.colors.neutral[200],
  },
  mealInfo: {
    flex: 1,
  },
  mealName: {
    ...theme.text.bodyMedium,
    color: theme.colors.text.primary,
  },
  mealPrice: {
    ...theme.text.caption,
    color: theme.colors.text.secondary,
    marginTop: 2,
  },
  orderButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.colors.primary[600],
    borderRadius: theme.radius.pill,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 8,
  },
  orderButtonText: {
    ...theme.text.caption,
    color: theme.colors.text.inverse,
    fontWeight: '700',
  },
});
