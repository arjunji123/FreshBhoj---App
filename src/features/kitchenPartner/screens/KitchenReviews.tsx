import React, { useEffect, useMemo, useState } from 'react';
import OptimizedImage from '@components/OptimizedImage';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Star } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '@app/theme/useTheme';
import { AppBar, Button, Card, Chip, ChipRow, EmptyState, Input, Screen, Skeleton, Text } from '@components/ui';
import { AppAlert } from '@components/AppAlert';
import { KitchenApiError } from '../api/kitchenClient';
import type { KitchenPartnerNavigation } from '@app/navigation/navigation.types';
import { useDeleteReviewReply, useKitchenProfile, useKitchenReviewSummary, useKitchenReviewsList, useSaveReviewReply } from '../hooks/useKitchenPortal';
import type { KitchenReview } from '../kitchenPartner.types';

const SORTS = [
  { key: 'recent', label: 'Newest' },
  { key: 'lowest', label: 'Lowest' },
  { key: 'highest', label: 'Highest' },
] as const;

const Stars = ({ value }: { value: number }) => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
  <View style={styles.starsRow} accessible accessibilityLabel={`${value} out of 5`}>
    {[1, 2, 3, 4, 5].map((n) => {
      const fraction = Math.max(0, Math.min(1, value - (n - 1)));
      return (
        <View key={n} style={{ width: 14, height: 14 }}>
          <Star size={14} color={theme.colors.borders.default} fill="transparent" />
          {fraction > 0 ? (
            <View style={{ position: 'absolute', left: 0, top: 0, width: 14 * fraction, height: 14, overflow: 'hidden' }}>
              <Star size={14} color={theme.colors.state.warning} fill={theme.colors.state.warning} />
            </View>
          ) : null}
        </View>
      );
    })}
  </View>
);
};

const REPLY_MIN = 2;
const REPLY_MAX = 500;

/** One public reply per review; the kitchen can edit or delete it. */
function ReplyBox({ review, onChanged }: { review: KitchenReview; onChanged: () => void }) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const save = useSaveReviewReply();
  const remove = useDeleteReviewReply();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(review.reply?.text ?? '');
  const trimmed = text.trim();
  const tooShort = trimmed.length < REPLY_MIN;
  const fail = (title: string) => (e: unknown) => AppAlert.alert(title, e instanceof KitchenApiError ? e.message : 'Please try again.');

  if (!editing) {
    return review.reply ? (
      <View style={styles.reply}>
        <Text variant="caption" color="tertiary">Your reply</Text>
        <Text variant="bodySmall">{review.reply.text}</Text>
        <View style={styles.replyActions}>
          <Button title="Edit" size="sm" variant="ghost" fullWidth={false} onPress={() => { setText(review.reply?.text ?? ''); setEditing(true); }} />
          <Button
            title="Delete"
            size="sm"
            variant="ghost"
            fullWidth={false}
            loading={remove.isPending}
            onPress={() =>
              AppAlert.alert('Delete your reply?', 'Customers will no longer see it.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete', style: 'destructive', onPress: () => remove.mutate(review.id, { onSuccess: onChanged, onError: fail('Could not delete reply') }) },
              ])
            }
          />
        </View>
      </View>
    ) : (
      <Button title="Reply" size="sm" variant="outline" fullWidth={false} onPress={() => setEditing(true)} style={styles.replyButton} />
    );
  }

  return (
    <View style={styles.reply}>
      <Input
        value={text}
        onChangeText={setText}
        placeholder="Write a polite public reply"
        multiline
        maxLength={REPLY_MAX}
        accessibilityLabel="Reply to this review"
      />
      <Text variant="caption" color="tertiary">{`${trimmed.length}/${REPLY_MAX}`}</Text>
      <View style={styles.replyActions}>
        <Button title="Cancel" size="sm" variant="ghost" fullWidth={false} onPress={() => setEditing(false)} />
        <Button
          title={save.isPending ? 'Posting…' : 'Post reply'}
          size="sm"
          fullWidth={false}
          loading={save.isPending}
          disabled={tooShort || save.isPending}
          onPress={() =>
            save.mutate(
              { id: review.id, text: trimmed },
              { onSuccess: () => { setEditing(false); onChanged(); }, onError: fail('Could not post reply') },
            )
          }
        />
      </View>
    </View>
  );
}

/** Customer reviews of this kitchen, with a public reply the kitchen can write, edit or delete. */
const KitchenReviews = () => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<KitchenPartnerNavigation>();
  const profile = useKitchenProfile();
  const kitchenId = profile.data?.id;
  const [sortBy, setSortBy] = useState<(typeof SORTS)[number]['key']>('recent');
  const [page, setPage] = useState(1);
  const [pagesMap, setPagesMap] = useState<Record<number, KitchenReview[]>>({});

  const summary = useKitchenReviewSummary(kitchenId);
  const list = useKitchenReviewsList(kitchenId, { page, sortBy });

  useEffect(() => {
    if (!list.data) return;
    setPagesMap((prev) => ({ ...prev, [page]: list.data!.items ?? [] }));
  }, [list.data, page]);

  const changeSort = (key: (typeof SORTS)[number]['key']) => {
    if (key === sortBy) return;
    setSortBy(key);
    setPage(1);
    setPagesMap({});
  };

  const items = useMemo(
    () =>
      Object.keys(pagesMap)
        .map(Number)
        .sort((a, b) => a - b)
        .flatMap((p) => pagesMap[p] ?? []),
    [pagesMap],
  );

  const total = summary.data?.total ?? 0;
  const average = summary.data?.average ?? 0;
  const hasMore = Boolean(list.data?.meta?.hasNextPage);
  const isError = profile.isError || summary.isError || (list.isError && items.length === 0);
  const isLoading = profile.isLoading || summary.isLoading || (list.isLoading && items.length === 0);

  const refresh = () => {
    profile.refetch();
    summary.refetch();
    setPage(1);
    setPagesMap({});
    list.refetch();
  };

  return (
    <Screen background="page" edges={[]}>
      <AppBar title="Reviews" onBack={() => navigation.goBack()} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} tintColor={theme.colors.primary[600]} />}
      >
        {isError ? (
          <EmptyState title="Something went wrong" description="We couldn't load your reviews." actionLabel="Retry" onAction={refresh} />
        ) : isLoading ? (
          <>
            <Skeleton height={150} radius={theme.radius.card} style={styles.gap} />
            <Skeleton height={90} radius={theme.radius.card} style={styles.gap} />
            <Skeleton height={90} radius={theme.radius.card} />
          </>
        ) : total === 0 ? (
          <EmptyState
            title="No reviews yet"
            description="Reviews appear here after customers rate their delivered orders. Your kitchen shows as New until then."
          />
        ) : (
          <>
            <Card style={styles.gap}>
              <View style={styles.summaryTop}>
                <Text variant="h1">{average.toFixed(1)}</Text>
                <View style={styles.summaryMeta}>
                  <Stars value={average} />
                  <Text variant="caption" color="secondary">
                    {total} {total === 1 ? 'review' : 'reviews'}
                  </Text>
                </View>
              </View>
              {[5, 4, 3, 2, 1].map((star) => {
                const bucket = summary.data?.distribution?.find((d) => d.star === star);
                return (
                  <View key={star} style={styles.distRow}>
                    <Text variant="caption" color="secondary" style={styles.distStar}>
                      {star}
                    </Text>
                    <View style={styles.distTrack}>
                      <View style={[styles.distFill, { width: `${Math.min(100, bucket?.percent ?? 0)}%` }]} />
                    </View>
                    <Text variant="caption" color="secondary" style={styles.distCount}>
                      {bucket?.count ?? 0}
                    </Text>
                  </View>
                );
              })}
            </Card>

            <ChipRow style={styles.gap}>
              {SORTS.map((s) => (
                <Chip key={s.key} label={s.label} selected={sortBy === s.key} onPress={() => changeSort(s.key)} />
              ))}
            </ChipRow>

            {items.map((r) => (
              <Card key={r.id} style={styles.gap} padding="md">
                <View style={styles.reviewHead}>
                  <View style={styles.avatar}>
                    {r.author?.avatar ? (
                      <OptimizedImage uri={r.author.avatar} style={styles.avatarImg} />
                    ) : (
                      <Text variant="label" style={styles.avatarText}>
                        {(r.author?.initials ?? '?').slice(0, 2)}
                      </Text>
                    )}
                  </View>
                  <View style={styles.flex}>
                    <Text variant="label">{r.author?.name ?? 'Customer'}</Text>
                    <View style={styles.starsDate}>
                      <Stars value={r.rating} />
                      <Text variant="caption" color="tertiary">
                        {new Date(r.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </Text>
                    </View>
                  </View>
                </View>
                {r.meal?.name ? (
                  <Text variant="caption" color="tertiary" style={styles.mealLine}>
                    On {r.meal.name}
                  </Text>
                ) : null}
                {r.comment ? (
                  <Text variant="bodySmall" color="secondary" style={styles.comment}>
                    {r.comment}
                  </Text>
                ) : null}
                {(r.tags ?? []).length > 0 ? (
                  <View style={styles.tags}>
                    {r.tags.map((t) => (
                      <View key={t} style={styles.tag}>
                        <Text variant="caption" color="secondary">
                          {t}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}
                <ReplyBox review={r} onChanged={refresh} />
              </Card>
            ))}

            {hasMore ? (
              <Button
                title="Show more"
                variant="outline"
                loading={list.isFetching}
                onPress={() => setPage((p) => p + 1)}
              />
            ) : null}
          </>
        )}
      </ScrollView>
    </Screen>
  );
};

export default KitchenReviews;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  scroll: { paddingHorizontal: theme.layout.screenPadding, paddingTop: theme.spacing.paddings.sm, paddingBottom: theme.spacing.paddings.xxl },
  gap: { marginBottom: theme.spacing.paddings.md },
  flex: { flex: 1 },
  starsRow: { flexDirection: 'row', gap: 2 },
  summaryTop: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.paddings.md, marginBottom: theme.spacing.paddings.md },
  summaryMeta: { gap: 4 },
  distRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.paddings.sm, marginTop: 6 },
  distStar: { width: 14 },
  distTrack: { flex: 1, height: 8, borderRadius: 4, backgroundColor: theme.colors.borders.subtle, overflow: 'hidden' },
  distFill: { height: '100%', borderRadius: 4, backgroundColor: theme.colors.state.warning },
  distCount: { width: 30, textAlign: 'right' },
  reviewHead: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.paddings.sm },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.colors.brand.primarySubtle,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: 40, height: 40 },
  avatarText: { color: theme.colors.brand.primary },
  starsDate: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.paddings.sm, marginTop: 2 },
  mealLine: { marginTop: theme.spacing.paddings.xs },
  comment: { marginTop: theme.spacing.paddings.sm },
  reply: { marginTop: theme.spacing.paddings.sm, gap: 4, paddingLeft: theme.spacing.paddings.sm, borderLeftWidth: 2, borderLeftColor: theme.colors.brand.primary },
  replyActions: { flexDirection: 'row', gap: theme.spacing.paddings.sm },
  replyButton: { marginTop: theme.spacing.paddings.sm, alignSelf: 'flex-start' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: theme.spacing.paddings.sm },
  tag: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: theme.colors.borders.subtle },
});
