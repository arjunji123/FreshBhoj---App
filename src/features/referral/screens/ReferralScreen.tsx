import React, { useMemo } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, View, Text as RNText } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Coins, Share2, UserPlus, Users } from 'lucide-react-native';
import { AppBar, Card, EmptyState, Screen, Skeleton, Text } from '@components/ui';
import GradientButton from '@components/GradientButton';
import type { PrivateNavigation } from '@app/navigation/navigation.types';
import ReferralPrinter from '../components/ReferralPrinter';
import Loader from '@components/ui/Loader';
import { Badge } from '@components/ui';
import { formatDate } from '@utils/format';
import type { ReferralHistoryItem } from '@api/types';
import { useReferralHistory, useReferralSummary } from '../hooks/useReferral';
import { useTheme } from "@app/theme/useTheme";

const REFERRAL_LINK_BASE = 'https://freshbhoj.com/refer';

const ReferralScreen = () => {
    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<PrivateNavigation>();
  const { data, isLoading, isError, refetch } = useReferralSummary();
  const history = useReferralHistory();
  const friends = useMemo(
    () => history.data?.pages.flatMap((page) => page.items) ?? [],
    [history.data],
  );
  const totals = history.data?.pages[0]?.totals;

  const handleInvite = () => {
    if (!data) return;
    Share.share({
      message:
        `Join me on FreshBhoj — verified kitchens, real nutrition numbers. ` +
        `Use my code ${data.code} when you sign up and we both get FreshBhoj Coins!\n` +
        `${REFERRAL_LINK_BASE}/${data.code}`,
    }).catch(() => undefined);
  };

  return (
    <Screen background="page" edges={[]}>
      <AppBar title="Refer & Earn" onBack={navigation.goBack} />

      <ScrollView style={styles.flex} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <Text style={[{ color: theme.colors.text.primary }, theme.text.h2]}>Invite friends, earn together</Text>
          <Text style={[theme.text.body, styles.heroSubtitle]}>
            {data
              ? `Share your code — you get ${data.referrerBonusCoins} FreshBhoj Coins, they get ${data.refereeBonusCoins}, the moment they sign up.`
              : 'Share your code — you both earn FreshBhoj Coins the moment they sign up.'}
          </Text>
        </View>

        {isLoading ? (
          <Skeleton height={80} radius={theme.radius.card} />
        ) : isError || !data ? null : (
          <Card padding="md" elevation="xs" style={styles.statsCard}>
            <View style={styles.statsRow}>
              <View style={styles.stat}>
                <Coins size={18} color={theme.colors.text.brand} strokeWidth={2.2} />
                <Text style={[{ color: theme.colors.text.primary }, theme.text.h3]}>{data.coinsBalance}</Text>
                <Text style={[theme.text.caption, styles.statLabel]}>FreshBhoj Coins</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.stat}>
                <Users size={18} color={theme.colors.text.brand} strokeWidth={2.2} />
                <Text style={[{ color: theme.colors.text.primary }, theme.text.h3]}>{data.invitesCount}</Text>
                <Text style={[theme.text.caption, styles.statLabel]}>Friends invited</Text>
              </View>
            </View>
          </Card>
        )}

        {isLoading ? (
          <Skeleton height={360} radius={theme.radius.card} style={styles.printerSkeleton} />
        ) : isError || !data ? (
          <EmptyState
            title="Could not load your referral code"
            description="Check your connection and try again."
            actionLabel="Retry"
            onAction={() => refetch()}
          />
        ) : (
          <ReferralPrinter code={data.code} />
        )}

        <View style={styles.friendsSection}>
          <Text style={[{ color: theme.colors.text.primary }, theme.text.h3]}>Your friends</Text>
          {history.isLoading ? (
            <Skeleton height={64} radius={theme.radius.card} style={styles.friendsSkeleton} />
          ) : history.isError ? (
            <Pressable onPress={() => history.refetch()} accessibilityRole="button">
              <Text style={[theme.text.bodySmall, styles.friendsHint]}>
                Could not load your friends. Tap to retry.
              </Text>
            </Pressable>
          ) : friends.length === 0 ? (
            <Card padding="md" elevation="xs" style={styles.friendsEmpty}>
              <UserPlus size={28} color={theme.colors.text.tertiary} strokeWidth={1.8} />
              <Text style={[theme.text.bodySmall, styles.friendsHint]}>
                Invite a friend to start earning coins
              </Text>
            </Card>
          ) : (
            <>
              {totals ? (
                <Text style={[theme.text.bodySmall, styles.friendsHint]}>
                  {totals.friendsJoined} {totals.friendsJoined === 1 ? 'friend' : 'friends'} joined ·{' '}
                  {totals.totalCoinsEarned} coins earned
                </Text>
              ) : null}
              <Card padding="none" elevation="xs" style={styles.friendsCard}>
                {friends.map((friend, index) => (
                  <FriendRow key={friend.id} friend={friend} isLast={index === friends.length - 1} />
                ))}
              </Card>
              {history.hasNextPage ? (
                <Pressable
                  onPress={() => history.fetchNextPage()}
                  disabled={history.isFetchingNextPage}
                  accessibilityRole="button"
                  style={styles.loadMore}
                >
                  {history.isFetchingNextPage ? (
                    <Loader size="sm" color={theme.colors.text.brand} />
                  ) : (
                    <Text style={[theme.text.label, { color: theme.colors.text.brand }]}>Load more</Text>
                  )}
                </Pressable>
              ) : null}
            </>
          )}
        </View>

        <Card padding="md" elevation="xs" style={styles.howCard}>
          <Text style={[theme.text.label, styles.howTitle]}>How it works</Text>
          <HowStep index={1} text="Share your code with a friend who hasn't tried FreshBhoj yet" />
          <HowStep index={2} text="They enter it right after signing up (or skip it — no pressure)" />
          <HowStep index={3} text="You both get FreshBhoj Coins toward your next healthy order" />
        </Card>
      </ScrollView>

      {data ? (
        <View style={styles.footer}>
          <GradientButton
            title="Invite Friends"
            onPress={handleInvite}
            rightIcon={<Share2 size={18} color={theme.colors.palette.white} strokeWidth={2.2} />}
            gradientColors={theme.colors.defaultColor}
            direction="diagonal"
          />
        </View>
      ) : null}
    </Screen>
  );
};

const FriendRow: React.FC<{ friend: ReferralHistoryItem; isLast: boolean }> = ({ friend, isLast }) => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const rewarded = friend.status === 'REWARDED';
  return (
    <View style={[styles.friendRow, isLast ? null : styles.friendRowDivider]}>
      <View style={styles.friendInfo}>
        <Text style={[theme.text.label, { color: theme.colors.text.primary }]} numberOfLines={1}>
          {friend.name}
        </Text>
        <Text style={[theme.text.caption, styles.statLabel]}>Joined {formatDate(friend.joinedAt)}</Text>
      </View>
      <View style={styles.friendEnd}>
        <Badge label={rewarded ? 'Rewarded' : 'Joined'} tone={rewarded ? 'brand' : 'neutral'} size="sm" />
        {friend.coinsEarned > 0 ? (
          <Text style={[theme.text.label, { color: theme.colors.text.brand }]}>+{friend.coinsEarned}</Text>
        ) : null}
      </View>
    </View>
  );
};

const HowStep: React.FC<{ index: number; text: string }> = ({ index, text }) => {
    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
  return (
(
  <View style={styles.howStep}>
    <View style={styles.howBadge}>
      <RNText style={styles.howBadgeText}>{index}</RNText>
    </View>
    <Text style={[theme.text.bodySmall, styles.howText]}>{text}</Text>
  </View>
)
  );
};

export default ReferralScreen;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  flex: {
    flex: 1,
  },
  scroll: {
    padding: theme.layout.screenPadding,
    paddingBottom: theme.spacing.xxxl,
  },
  hero: {
    marginBottom: theme.spacing.lg,
  },
  heroSubtitle: {
    color: theme.colors.text.secondary,
    marginTop: theme.spacing.xs,
  },
  statsCard: {
    marginBottom: theme.spacing.lg,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stat: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  statDivider: {
    width: 1,
    height: 36,
    backgroundColor: theme.colors.borders.subtle,
  },
  statLabel: {
    color: theme.colors.text.tertiary,
  },
  printerSkeleton: {
    marginBottom: theme.spacing.lg,
  },
  friendsSection: {
    marginTop: theme.spacing.xl,
    gap: theme.spacing.sm,
  },
  friendsSkeleton: { marginTop: theme.spacing.xs },
  friendsHint: { color: theme.colors.text.secondary },
  friendsEmpty: { alignItems: 'center', gap: theme.spacing.sm },
  friendsCard: { overflow: 'hidden' },
  friendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    padding: theme.spacing.md,
  },
  friendRowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borders.subtle,
  },
  friendInfo: { flex: 1 },
  friendEnd: { alignItems: 'flex-end', gap: 4 },
  loadMore: { alignItems: 'center', paddingVertical: theme.spacing.md },
  howCard: {
    marginTop: theme.spacing.xl,
    gap: theme.spacing.sm,
  },
  howTitle: {
    color: theme.colors.text.tertiary,
    marginBottom: theme.spacing.xs,
  },
  howStep: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },
  howBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: theme.colors.brand.primarySubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  howBadgeText: {
    color: theme.colors.text.brand,
    fontFamily: theme.typography.fontFamilies.plusJakartaSans.bold,
    fontSize: theme.typography.fontSizes.sm,
  },
  howText: {
    flex: 1,
    color: theme.colors.text.secondary,
  },
  footer: {
    padding: theme.layout.screenPadding,
    paddingTop: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borders.subtle,
    backgroundColor: theme.colors.surface.base,
  },
});
