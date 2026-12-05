import React, { useMemo } from 'react';
import LikeHeart from '@components/ui/LikeHeart';
import { Dimensions, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { ChevronRight, Play, Share2, Volume2, VolumeX } from 'lucide-react-native';
import { FoodTypeDot, VerifiedBadge } from '@components/ui';
import AddToCartControl from '@components/AddToCartControl';
import { formatCurrency } from '@utils/format';
import type { Reel } from '@api/types';
import { useTheme } from "@app/theme/useTheme";
import { neutral } from '@app/theme/palette';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const FOOD_TYPE_LABEL: Record<string, string> = {
  VEG: 'Veg',
  VEGAN: 'Vegan',
  EGG: 'Egg',
  NON_VEG: 'Non-Veg',
};

interface FoodFeedCardProps {
  reel: Reel;
  muted: boolean;
  onToggleMute: () => void;
  onPress: () => void;
  onLike: () => void;
  onShare: () => void;
  onAddToCart: () => void;
  onOpenKitchen?: () => void;
  quantity?: number;
  onChangeQuantity?: (next: number) => void;
}

/**
 * One row of the scrollable Food Feed — a preview, not the player. Tapping it
 * opens `ReelViewer` for the full-screen, swipe-through experience; this card
 * only needs to earn that tap (thumbnail, dish, kitchen) plus the two actions
 * (like, add to cart) worth taking without leaving the list.
 */
const FoodFeedCard: React.FC<FoodFeedCardProps> = ({
  reel,
  muted,
  onToggleMute,
  onPress,
  onLike,
  onShare,
  onAddToCart,
  onOpenKitchen,
  quantity = 0,
  onChangeQuantity,
}) => {
    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
  const title = reel.meal?.name ?? reel.caption ?? reel.kitchen.name;

  return (
    <View style={styles.wrapper}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Open ${title}`}>
        <View style={styles.media}>
          {reel.thumbnailUrl ? (
            <Image source={{ uri: reel.thumbnailUrl }} style={StyleSheet.absoluteFillObject} resizeMode="cover" />
          ) : (
            <View style={[StyleSheet.absoluteFillObject, styles.fallback]} />
          )}

          <LinearGradient
            colors={['rgba(8,20,16,0.45)', 'transparent', 'transparent', 'rgba(8,20,16,0.88)']}
            locations={[0, 0.25, 0.5, 1]}
            style={StyleSheet.absoluteFillObject}
          />

          {reel.isSponsored ? (
            <Text style={[theme.text.caption, styles.sponsored]}>Sponsored</Text>
          ) : null}

          {/* who posted it */}
          <View style={styles.kitchenPill}>
            {reel.kitchen.logoUrl ? (
              <Image source={{ uri: reel.kitchen.logoUrl }} style={styles.kitchenAvatar} />
            ) : (
              <View style={[styles.kitchenAvatar, styles.kitchenAvatarFallback]}>
                <Text style={styles.kitchenInitial}>{reel.kitchen.name.charAt(0).toUpperCase()}</Text>
              </View>
            )}
            <Text style={[theme.text.caption, styles.kitchenName]} numberOfLines={1}>
              {reel.kitchen.name}
            </Text>
            {reel.kitchen.isVerified ? <VerifiedBadge size={12} showLabel={false} /> : null}
          </View>

          <Pressable
            onPress={onToggleMute}
            hitSlop={theme.layout.hitSlop}
            accessibilityRole="button"
            accessibilityLabel={muted ? 'Unmute' : 'Mute'}
            style={styles.muteButton}
          >
            {muted ? (
              <VolumeX size={15} color="#FFFFFF" strokeWidth={2.2} />
            ) : (
              <Volume2 size={15} color="#FFFFFF" strokeWidth={2.2} />
            )}
          </Pressable>

          <View style={styles.playWrap} pointerEvents="none">
            <View style={styles.playButton}>
              <Play size={22} color="#FFFFFF" fill="#FFFFFF" strokeWidth={1.5} />
            </View>
          </View>

          <View style={styles.captionOverlay}>
            <Text style={[theme.text.h3, styles.title]} numberOfLines={2}>
              {title}
            </Text>
            {reel.meal ? (
              <View style={styles.metaRow}>
                <FoodTypeDot type={reel.meal.foodType} size={13} />
                <Text style={[theme.text.label, styles.price]}>{formatCurrency(reel.meal.price)}</Text>
                <Text style={[theme.text.caption, styles.metaDot]}>·</Text>
                <Text style={[theme.text.caption, styles.metaText]}>{FOOD_TYPE_LABEL[reel.meal.foodType] ?? 'Veg'}</Text>
                {reel.stats.viewsLabel ? (
                  <>
                    <Text style={[theme.text.caption, styles.metaDot]}>·</Text>
                    <Text style={[theme.text.caption, styles.metaText]}>{reel.stats.viewsLabel} views</Text>
                  </>
                ) : null}
              </View>
            ) : null}
          </View>
        </View>
      </Pressable>

      <View style={styles.footer}>
        <Pressable onPress={onLike} hitSlop={theme.layout.hitSlop} style={styles.statButton} accessibilityRole="button" accessibilityLabel={reel.isLiked ? 'Unlike' : 'Like'}>
          <LikeHeart size={18} itemKey={reel.id} liked={reel.isLiked} color={theme.colors.text.secondary} likedColor={theme.colors.primary[600]} />
          {reel.stats.hideLikeCount ? null : <Text style={styles.statText}>{reel.stats.likesLabel}</Text>}
        </Pressable>

        <Pressable onPress={onShare} hitSlop={theme.layout.hitSlop} style={styles.statButton} accessibilityRole="button" accessibilityLabel="Share">
          <Share2 size={17} color={theme.colors.text.secondary} strokeWidth={2.2} />
          <Text style={styles.statText}>{reel.stats.shares}</Text>
        </Pressable>

        <View style={styles.footerSpacer} />

        {reel.meal ? (
          <AddToCartControl
            quantity={onChangeQuantity ? quantity : 0}
            onAdd={onAddToCart}
            onChangeQuantity={onChangeQuantity ?? (() => {})}
            disabled={!reel.meal.isAvailable}
            variant="pill"
          />
        ) : onOpenKitchen ? (
          // Not every reel is tied to a dish — those get a way into the kitchen instead of an empty footer.
          <Pressable onPress={onOpenKitchen} accessibilityRole="button" accessibilityLabel={`View ${reel.kitchen.name}`} style={styles.kitchenButton}>
            <Text style={[theme.text.label, styles.kitchenButtonText]}>View kitchen</Text>
            <ChevronRight size={14} color={theme.colors.text.brand} strokeWidth={2.4} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
};

export default FoodFeedCard;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  // Cards float inside the screen gutter with rounded corners instead of
  // running edge to edge; media height follows the (narrower) card width.
  wrapper: {
    marginBottom: theme.spacing.lg,
    paddingHorizontal: theme.layout.screenPadding,
  },
  media: {
    width: '100%',
    height: (SCREEN_WIDTH - theme.layout.screenPadding * 2) * 1.2,
    borderRadius: theme.radius.xl,
    backgroundColor: neutral[900],
    overflow: 'hidden',
  },
  fallback: {
    backgroundColor: neutral[800],
  },
  sponsored: {
    position: 'absolute',
    top: theme.spacing.md + 34,
    left: theme.spacing.md,
    color: 'rgba(255,255,255,0.85)',
    fontSize: 11,
    fontWeight: '600' as const,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: theme.radius.pill,
    backgroundColor: 'rgba(8,20,16,0.5)',
    overflow: 'hidden',
  },
  kitchenPill: {
    position: 'absolute',
    top: theme.spacing.md,
    left: theme.spacing.md,
    maxWidth: '68%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 3,
    paddingRight: 10,
    paddingVertical: 3,
    borderRadius: theme.radius.pill,
    backgroundColor: 'rgba(8,20,16,0.5)',
  },
  kitchenAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: neutral[200],
  },
  kitchenAvatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary[600],
  },
  kitchenInitial: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' as const },
  kitchenName: {
    color: '#FFFFFF',
    fontWeight: '600' as const,
    flexShrink: 1,
  },
  muteButton: {
    position: 'absolute',
    top: theme.spacing.md,
    right: theme.spacing.md,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(8,20,16,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playWrap: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playButton: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 3,
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  captionOverlay: {
    position: 'absolute',
    left: theme.spacing.md,
    right: theme.spacing.md,
    bottom: theme.spacing.md,
    gap: 6,
  },
  title: {
    color: '#FFFFFF',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  price: { color: '#FFFFFF', fontWeight: '800' as const },
  metaText: { color: 'rgba(255,255,255,0.8)' },
  metaDot: { color: 'rgba(255,255,255,0.5)' },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.lg,
    paddingTop: theme.spacing.sm,
  },
  statButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statText: {
    ...theme.text.label,
    color: theme.colors.text.secondary,
  },
  kitchenButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingLeft: 14,
    paddingRight: 10,
    paddingVertical: 8,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.borders.brand,
    backgroundColor: theme.colors.surface.brandWash,
  },
  kitchenButtonText: { color: theme.colors.text.brand, fontWeight: '700' as const },
  footerSpacer: {
    flex: 1,
  },
});
