import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import LikeHeart from '@components/ui/LikeHeart';
import SaveBookmark from '@components/ui/SaveBookmark';
import OptimizedImage from '@components/OptimizedImage';
import {
  Animated,
  LayoutChangeEvent,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { Share2, ShoppingBag, Volume2, VolumeX } from 'lucide-react-native';
import { formatCurrency } from '@utils/format';
import { reelPosterUri } from '../reelPoster';
import AddToCartControl from '@components/AddToCartControl';
import AppGradient from '@components/AppGradient';
import { VerifiedBadge } from '@components/ui';
import FoodTypeDot from '@components/ui/FoodTypeDot';
import type { Reel } from '@api/types';
import { useTheme } from "@app/theme/useTheme";
import { neutral } from '@app/theme/palette';
import { SCREEN_WIDTH } from '@utils/screen';
import ReelVideo, { type ReelVideoHandle } from './ReelVideo';

interface ReelCardProps {
  reel: Reel;
  height: number;
  /** The reel on screen: its video plays. */
  isActive: boolean;
  /** Owns a native player (active, hot-ahead or kept-behind): see preloadWindow.ts. */
  mountVideo: boolean;
  /** App backgrounded / screen blurred: everything pauses. */
  suspended: boolean;
  muted: boolean;
  onToggleMute: () => void;
  // Handlers take the reel so the parent can pass ONE stable function to every card (memo stays effective).
  onLike: (reel: Reel) => void;
  onSave: (reel: Reel) => void;
  onShare: (reel: Reel) => void;
  onOpenKitchen: (reel: Reel) => void;
  onOpenMeal: (reel: Reel) => void;
  onAddToCart: (reel: Reel) => void;
  onView: (reelId: string) => void;
}

/**
 * One full-screen reel.
 *
 * Layers, bottom to top: poster (prefetched, so it is on screen instantly) ->
 * native video (fades in over the poster at the first decoded frame, so there
 * is never a spinner) -> gradient -> actions.
 *
 * The shoppable card (price, veg marker, calories, Add) is the differentiator
 * versus a plain video feed.
 */
const ReelCard: React.FC<ReelCardProps> = ({
  reel,
  height,
  isActive,
  mountVideo,
  suspended,
  muted,
  onToggleMute,
  onLike,
  onSave,
  onShare,
  onOpenKitchen,
  onOpenMeal,
  onAddToCart,
  onView,
}) => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const videoRef = useRef<ReelVideoHandle>(null);

  useEffect(() => {
    // Counted once per time the reel becomes the active page.
    if (isActive) onView(reel.id);
  }, [isActive, reel.id, onView]);

  const durationSec = Math.max(reel.durationSec || 15, 1);
  const [seeking, setSeeking] = useState(false);
  const [barWidth, setBarWidth] = useState(0);
  const progress = useRef(new Animated.Value(0)).current;
  const progressValue = useRef(0);
  const seekingRef = useRef(false);

  // Back to the start when this card stops being the one on screen (the player restarts at 0 too).
  useEffect(() => {
    if (!isActive) {
      progressValue.current = 0;
      progress.setValue(0);
    }
  }, [isActive, progress]);

  // Progress comes from the decoder (no JS timers, no re-render per tick).
  const handleProgress = useCallback(
    (currentSec: number) => {
      if (seekingRef.current) return;
      const next = Math.min(currentSec / durationSec, 1);
      progressValue.current = next;
      progress.setValue(next);
    },
    [durationSec, progress],
  );

  const seekResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        seekingRef.current = true;
        setSeeking(true);
        moveTo(evt.nativeEvent.locationX);
      },
      onPanResponderMove: (evt) => moveTo(evt.nativeEvent.locationX),
      onPanResponderRelease: () => finishSeek(),
      onPanResponderTerminate: () => finishSeek(),
    }),
  ).current;
  const barWidthRef = useRef(0);
  function moveTo(locationX: number) {
    const width = barWidthRef.current;
    if (!width) return;
    const next = Math.min(Math.max(locationX / width, 0), 1);
    progressValue.current = next;
    progress.setValue(next);
  }
  function finishSeek() {
    videoRef.current?.seek(progressValue.current * durationSec);
    seekingRef.current = false;
    setSeeking(false);
  }

  const posterUri = reelPosterUri(reel, SCREEN_WIDTH, height);

  const fillStyle = useMemo(
    () => [styles.progressFillWrap, { width: barWidth, transform: [{ translateX: Animated.multiply(Animated.subtract(progress, 1), barWidth) }] }],
    [styles.progressFillWrap, barWidth, progress],
  );
  const thumbStyle = useMemo(
    () => [styles.progressThumb, seeking ? styles.progressThumbActive : null, { transform: [{ translateX: Animated.multiply(progress, barWidth) }] }],
    [styles.progressThumb, styles.progressThumbActive, seeking, barWidth, progress],
  );

  const handleLike = useCallback(() => onLike(reel), [onLike, reel]);
  const handleSave = useCallback(() => onSave(reel), [onSave, reel]);
  const handleShare = useCallback(() => onShare(reel), [onShare, reel]);
  const handleKitchen = useCallback(() => onOpenKitchen(reel), [onOpenKitchen, reel]);
  const handleMeal = useCallback(() => onOpenMeal(reel), [onOpenMeal, reel]);
  const handleCart = useCallback(() => onAddToCart(reel), [onAddToCart, reel]);

  return (
    <View style={[styles.container, { height }]}>
      <OptimizedImage
        uri={posterUri}
        style={StyleSheet.absoluteFillObject}
        width={SCREEN_WIDTH}
        height={height}
        resizeMode="cover"
        hideFallbackIcon
        fallback={<View style={[StyleSheet.absoluteFillObject, styles.fallback]} />}
      />
      {mountVideo && (reel.streamUrl || reel.videoUrl) ? (
        <ReelVideo
          ref={videoRef}
          uri={reel.streamUrl || reel.videoUrl}
          playing={isActive && !suspended}
          muted={muted}
          onProgress={handleProgress}
        />
      ) : null}

      <LinearGradient
        colors={['rgba(15,23,42,0.45)', 'transparent', 'rgba(15,23,42,0.85)']}
        locations={[0, 0.4, 1]}
        style={StyleSheet.absoluteFillObject}
      />

      {/* ── Right action rail ─────────────────────────────────────── */}
      <View style={styles.rail}>
        <Action
          icon={
            <LikeHeart size={28} itemKey={reel.id} liked={reel.isLiked} color={theme.colors.text.inverse} likedColor={theme.colors.text.inverse} />
          }
          label={reel.stats.hideLikeCount ? undefined : reel.stats.likesLabel}
          onPress={handleLike}
          accessibilityLabel={reel.isLiked ? 'Unlike' : 'Like'}
        />
        {reel.meal ? (
          <Action
            icon={<ShoppingBag size={26} color={theme.colors.text.inverse} strokeWidth={2.2} />}
            onPress={handleCart}
            accessibilityLabel="Add to cart"
          />
        ) : null}
        <Action
          icon={muted ? <VolumeX size={26} color={theme.colors.text.inverse} strokeWidth={2.2} /> : <Volume2 size={26} color={theme.colors.text.inverse} strokeWidth={2.2} />}
          onPress={onToggleMute}
          accessibilityLabel={muted ? 'Unmute' : 'Mute'}
        />
        <Action
          icon={<Share2 size={26} color={theme.colors.text.inverse} strokeWidth={2.2} />}
          onPress={handleShare}
          accessibilityLabel="Share reel"
        />
        <Action
          icon={
            <SaveBookmark size={28} itemKey={reel.id} saved={reel.isSaved} color={theme.colors.text.inverse} />
          }
          onPress={handleSave}
          accessibilityLabel={reel.isSaved ? 'Unsave' : 'Save'}
        />
      </View>

      {/* ── Bottom content ────────────────────────────────────────── */}
      <View style={styles.bottom}>
        {reel.isSponsored ? (
          <Text style={[theme.text.caption, styles.sponsored]}>Sponsored</Text>
        ) : null}
        <Pressable style={styles.kitchenRow} onPress={handleKitchen} accessibilityRole="button">
          {reel.kitchen.logoUrl ? (
            <OptimizedImage uri={reel.kitchen.logoThumbUrl ?? reel.kitchen.logoUrl} style={styles.kitchenLogo} width={34} height={34} />
          ) : (
            <View style={[styles.kitchenLogo, styles.kitchenLogoFallback]} />
          )}
          <Text style={[theme.text.h4, styles.kitchenName]} numberOfLines={1}>
            {reel.kitchen.name}
          </Text>
          {reel.kitchen.isVerified ? <VerifiedBadge onMedia /> : null}
        </Pressable>

        {reel.caption ? (
          <Text style={[theme.text.body, styles.caption]} numberOfLines={3}>
            {reel.caption}
          </Text>
        ) : null}

        {reel.hashtags.length ? (
          <Text style={[theme.text.caption, styles.hashtags]} numberOfLines={1}>
            {reel.hashtags.map((tag) => `#${tag}`).join('  ')}
          </Text>
        ) : null}

        {reel.meal ? (
          <Pressable
            style={styles.shopCard}
            onPress={handleMeal}
            accessibilityRole="button"
            accessibilityLabel={`Open ${reel.meal.name}`}
          >
            <OptimizedImage uri={reel.meal.image} style={styles.shopImage} width={44} height={44} />

            <View style={styles.shopText}>
              <View style={styles.shopTitleRow}>
                <FoodTypeDot type={reel.meal.foodType} size={11} />
                <Text style={[theme.text.h4, styles.shopName]} numberOfLines={1}>
                  {reel.meal.name}
                </Text>
              </View>
              <Text style={[theme.text.caption, styles.shopMeta]} numberOfLines={1}>
                {formatCurrency(reel.meal.price)}
                {reel.meal.calories ? ` · ${reel.meal.calories} kcal` : ''}
                {reel.meal.proteinG ? ` · ${Math.round(reel.meal.proteinG)}g protein` : ''}
              </Text>
            </View>

            <AddToCartControl
              quantity={0}
              onAdd={handleCart}
              onChangeQuantity={NOOP}
              disabled={!reel.meal.isAvailable}
              size="md"
            />
          </Pressable>
        ) : null}
      </View>

      {/* ── Scrub bar — how much of the reel is left, drag to seek ──── */}
      <View
        style={styles.progressHitArea}
        onLayout={(e: LayoutChangeEvent) => {
          barWidthRef.current = e.nativeEvent.layout.width;
          setBarWidth(e.nativeEvent.layout.width);
        }}
        {...seekResponder.panHandlers}
      >
        <View style={styles.progressTrack}>
          <Animated.View style={fillStyle}>
            <AppGradient
              colors={theme.colors.gradients.brand}
              locations={theme.colors.gradients.brandLocations}
              direction="horizontal"
              style={styles.progressFill}
            />
          </Animated.View>
        </View>
        <Animated.View style={thumbStyle} />
      </View>
    </View>
  );
};

// Bare icons straight on the video — no circles, no captions. Only the like count shows a number.
const Action: React.FC<{
  icon: React.ReactNode;
  label?: string;
  onPress: () => void;
  accessibilityLabel: string;
}> = ({ icon, label, onPress, accessibilityLabel }) => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <Pressable
      onPress={onPress}
      hitSlop={theme.layout.hitSlop}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.action, pressed ? styles.pressed : null]}
    >
      <View style={styles.iconShadow}>{icon}</View>
      {label ? <Text style={styles.actionLabel}>{label}</Text> : null}
    </Pressable>
  );
};

const NOOP = () => undefined;

export default memo(ReelCard);

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  container: {
    width: '100%',
    backgroundColor: neutral[900],
  },
  fallback: {
    backgroundColor: neutral[800],
  },
  rail: {
    position: 'absolute',
    right: theme.spacing.md,
    bottom: 190,
    alignItems: 'center',
    gap: theme.spacing.xl,
  },
  action: {
    alignItems: 'center',
    gap: 4,
  },
  iconShadow: {
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
  },
  actionLabel: {
    ...theme.text.caption,
    fontSize: 12,
    fontWeight: '600' as const,
    color: theme.colors.text.inverse,
  },
  pressed: {
    opacity: 0.7,
    transform: [{ scale: 0.92 }],
  },
  bottom: {
    position: 'absolute',
    left: theme.layout.screenPadding,
    right: 76,
    bottom: theme.spacing.xxl,
    gap: theme.spacing.sm,
  },
  progressHitArea: {
    position: 'absolute',
    left: theme.layout.screenPadding,
    right: theme.layout.screenPadding,
    bottom: theme.spacing.sm,
    height: 24,
    justifyContent: 'center',
  },
  progressTrack: {
    height: 3,
    borderRadius: theme.radius.pill,
    backgroundColor: 'rgba(255,255,255,0.3)',
    overflow: 'hidden',
  },
  progressFillWrap: {
    height: '100%',
  },
  progressFill: {
    flex: 1,
    borderRadius: theme.radius.pill,
  },
  progressThumb: {
    position: 'absolute',
    top: '50%',
    width: 11,
    height: 11,
    borderRadius: 6,
    left: 0,
    marginTop: -5.5,
    marginLeft: -5.5,
    backgroundColor: theme.colors.text.inverse,
    ...theme.elevation.xs,
  },
  progressThumbActive: {
    width: 15,
    height: 15,
    borderRadius: 8,
    marginTop: -7.5,
    marginLeft: -7.5,
  },
  sponsored: {
    alignSelf: 'flex-start',
    color: 'rgba(255,255,255,0.85)',
    fontSize: 11,
    fontWeight: '600' as const,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: theme.radius.pill,
    backgroundColor: 'rgba(8,20,16,0.5)',
    overflow: 'hidden',
  },
  kitchenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  kitchenLogo: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.5,
    borderColor: theme.colors.surface.base,
    backgroundColor: neutral[700],
  },
  kitchenLogoFallback: {
    backgroundColor: neutral[700],
  },
  kitchenName: {
    color: theme.colors.text.inverse,
    flexShrink: 1,
  },
  caption: {
    color: theme.colors.text.inverse,
  },
  hashtags: {
    color: theme.colors.primary[200],
  },
  shopCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    padding: theme.spacing.sm,
    borderRadius: theme.radius.card,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    marginTop: theme.spacing.sm,
  },
  shopImage: {
    width: 44,
    height: 44,
    borderRadius: theme.radius.md,
    backgroundColor: neutral[700],
  },
  shopText: {
    flex: 1,
  },
  shopTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  shopName: {
    flexShrink: 1,
    color: theme.colors.text.inverse,
  },
  shopMeta: {
    color: 'rgba(255,255,255,0.8)',
    marginTop: 2,
  },
});
