import React, { useMemo } from 'react';
import OptimizedImage from '@components/OptimizedImage';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import AppGradient from '@components/AppGradient';
import PressableScale from '@animations/PressableScale';
import HomeSectionHeader from './HomeSectionHeader';
import { Skeleton } from '@components/ui';
import type { KitchenStoryGroup } from '@api/types';
import { useTheme } from "@app/theme/useTheme";

interface KitchenStoriesRailProps {
  groups: KitchenStoryGroup[];
  onPressGroup: (group: KitchenStoryGroup) => void;
  isLoading?: boolean;
}

/**
 * Kitchen Stories rail — scoped server-side to the customer's own city (see
 * `useKitchenStories`), so this component only ever renders what the backend
 * already decided is local. One circle per kitchen (picture only); a gradient ring means that
 * kitchen has something the customer hasn't seen yet.
 */
const KitchenStoriesRail: React.FC<KitchenStoriesRailProps> = ({ groups, onPressGroup, isLoading }) => {
    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
  if (isLoading) {
    return (
      <View style={styles.container}>
        <HomeSectionHeader title="Kitchen Stories" />
        <View style={[styles.scrollContent, styles.skeletonRow]}>
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} width={AVATAR + 2 * (RING_PADDING + RING_GAP)} height={AVATAR + 2 * (RING_PADDING + RING_GAP)} radius={999} />
          ))}
        </View>
      </View>
    );
  }

  // The header lives here, not in the parent, so an empty city (no stories
  // yet) never shows a floating "Kitchen Stories" title above nothing.
  if (!groups.length) return null;

  return (
    <View style={styles.container}>
      <HomeSectionHeader title="Kitchen Stories" />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
      {groups.map((group) => {
        // Just the picture, Instagram-style: the kitchen's own photo, else its latest story frame.
        const uri = group.kitchen.logoThumbUrl || group.kitchen.logoUrl || group.coverImage;
        const avatar = <StoryAvatar uri={uri} name={group.kitchen.name} styles={styles} />;

        return (
          <PressableScale
            key={group.kitchen.id}
            onPress={() => onPressGroup(group)}
            scaleTo={0.94}
            haptic={false}
            accessibilityRole="button"
            accessibilityLabel={`${group.kitchen.name} stories`}
          >
            {group.hasUnseen ? (
              <AppGradient
                colors={theme.colors.gradients.ring}
                direction="diagonal"
                style={styles.unseenRing}
              >
                {/* gap between the gradient ring and the photo, like a story ring */}
                <View style={styles.ringGap}>{avatar}</View>
              </AppGradient>
            ) : (
              <View style={styles.seenRing}>{avatar}</View>
            )}
            {group.kitchen.username ? (
              <Text style={[theme.text.caption, styles.username]} numberOfLines={1}>
                {group.kitchen.username}
              </Text>
            ) : null}
          </PressableScale>
        );
      })}
      </ScrollView>
    </View>
  );
};

/**
 * The circle's picture. If there is no usable image (no logo, or the cover is a video file that an
 * Image can't draw) it shows the kitchen's initial on the brand green instead of a pale empty disc —
 * so every circle in the row reads the same.
 */
const StoryAvatar: React.FC<{ uri: string | null | undefined; name: string; styles: ReturnType<typeof createStyles> }> = ({
  uri,
  name,
  styles,
}) => {
  const initial = (
    <View style={[styles.avatar, styles.avatarFallback]}>
      <Text style={styles.avatarInitial}>{name.trim().charAt(0).toUpperCase() || 'K'}</Text>
    </View>
  );
  return <OptimizedImage uri={uri} style={styles.avatar} width={68} height={68} fallback={initial} />;
};

export default KitchenStoriesRail;

const AVATAR = 68;
const RING_PADDING = 2.5;
const RING_GAP = 2.5;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  container: {
    marginTop: theme.spacing.xl,
  },
  scrollContent: {
    paddingHorizontal: theme.layout.screenPadding,
    gap: theme.spacing.md,
  },
  skeletonRow: {
    flexDirection: 'row',
  },
  // Unseen: the brand gradient ring. Seen: a thin, faint outline.
  unseenRing: {
    padding: RING_PADDING,
    borderRadius: 999,
  },
  ringGap: {
    padding: RING_GAP,
    borderRadius: 999,
    backgroundColor: theme.colors.surface.pageSolid,
  },
  seenRing: {
    padding: RING_GAP,
    margin: RING_PADDING - 1,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: theme.colors.borders.strong,
  },
  username: {
    width: AVATAR + 2 * (RING_PADDING + RING_GAP),
    marginTop: 4,
    textAlign: 'center',
    color: theme.colors.text.secondary,
  },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    backgroundColor: theme.colors.primary[100],
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary[600],
  },
  avatarInitial: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '700',
  },
});
