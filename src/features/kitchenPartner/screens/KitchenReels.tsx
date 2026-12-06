import { AppAlert } from '@components/AppAlert';
import React, { useState, useMemo } from 'react';
import OptimizedImage from '@components/OptimizedImage';
import { FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { Clapperboard, Eye, Heart, Pause, Pencil, Play, ShoppingBag, Share2, Sparkles, Trash2 } from 'lucide-react-native';
import { useTheme } from '@app/theme/useTheme';
import { Badge, Button, Card, Chip, EmptyState, Input, Screen, Skeleton } from '@components/ui';
import { KitchenApiError } from '../api/kitchenClient';
import HideLikesRow from '../components/HideLikesRow';
import {
  useArchiveReel,
  useKitchenMenu,
  useKitchenReels,
  useKitchenUpload,
  usePauseReel,
  usePublishReel,
  useResumeReel,
  useUpdateReel,
} from '../hooks/useKitchenPortal';
import type { KitchenReel } from '../kitchenPartner.types';

const MAX_REEL_SEC = 120;

const KitchenReels = () => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const query = useKitchenReels();
  const menu = useKitchenMenu();
  const archive = useArchiveReel();
  const updateReel = useUpdateReel();
  const upload = useKitchenUpload();
  const publish = usePublishReel();
  const pauseReel = usePauseReel();
  const resumeReel = useResumeReel();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftCaption, setDraftCaption] = useState('');
  const [uploadPct, setUploadPct] = useState<number | null>(null);

  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [hashtagsInput, setHashtagsInput] = useState('');
  const [mealId, setMealId] = useState<string | undefined>(undefined);
  const [hideLikes, setHideLikes] = useState(false);
  const [durationSec, setDurationSec] = useState<number | undefined>(undefined);

  const resetCompose = () => {
    setVideoUrl(null);
    setCaption('');
    setHashtagsInput('');
    setMealId(undefined);
    setHideLikes(false);
    setDurationSec(undefined);
  };

  const handlePickVideo = async () => {
    if (upload.isPending) return;
    const result = await launchImageLibrary({ mediaType: 'video', quality: 0.8, selectionLimit: 1 });
    if (result.didCancel || !result.assets?.[0]?.uri) return;
    const asset = result.assets[0];
    // Reels are capped at 120s server-side; catch a longer clip before a slow upload.
    if (asset.duration && asset.duration > MAX_REEL_SEC) {
      AppAlert.alert('Video is too long', `Reels can be up to ${MAX_REEL_SEC} seconds. Please trim it and try again.`);
      return;
    }
    const picked = asset.duration ? Math.max(3, Math.round(asset.duration)) : undefined;

    upload.mutate(
      { asset: { uri: asset.uri!, type: asset.type, fileName: asset.fileName, fileSize: asset.fileSize }, purpose: 'REEL_VIDEO', fallbackType: 'video/mp4', onProgress: setUploadPct },
      {
        onSuccess: (res) => {
          setVideoUrl(res.url);
          setDurationSec(picked);
        },
        onError: (error) =>
          AppAlert.alert('Could not upload', error instanceof KitchenApiError ? error.message : 'Please try again.'),
        onSettled: () => setUploadPct(null),
      },
    );
  };

  const handlePublish = () => {
    if (!videoUrl || publish.isPending) return;
    const hashtags = hashtagsInput
      .split(/[\s,]+/)
      .map((tag) => tag.trim().replace(/^#/, ''))
      .filter(Boolean)
      .slice(0, 10); // backend allows at most 10 hashtags

    publish.mutate(
      {
        videoUrl,
        caption: caption.trim() || undefined,
        hashtags: hashtags.length ? hashtags : undefined,
        mealId,
        hideLikeCount: hideLikes || undefined,
        durationSec,
      },
      {
        onSuccess: resetCompose,
        onError: (error) =>
          AppAlert.alert('Could not post reel', error instanceof KitchenApiError ? error.message : 'Please try again.'),
      },
    );
  };

  const handleDelete = (reel: KitchenReel) => {
    AppAlert.alert('Take down this reel?', 'It will stop showing to customers immediately.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          archive.mutate(reel.id, {
            onError: (error) => AppAlert.alert('Could not delete reel', error instanceof KitchenApiError ? error.message : 'Please try again.'),
          }),
      },
    ]);
  };

  const handleTogglePause = (reel: KitchenReel) => {
    const mutation = reel.isPaused ? resumeReel : pauseReel;
    mutation.mutate(reel.id, {
      onError: (error) =>
        AppAlert.alert(
          reel.isPaused ? 'Could not resume reel' : 'Could not pause reel',
          error instanceof KitchenApiError ? error.message : 'Please try again.',
        ),
    });
  };

  const startEdit = (reel: KitchenReel) => {
    setEditingId(reel.id);
    setDraftCaption(reel.caption ?? '');
  };

  const saveCaption = (id: string) => {
    if (updateReel.isPending) return;
    updateReel.mutate(
      { id, input: { caption: draftCaption.trim() } },
      {
        onSuccess: () => setEditingId(null),
        onError: (error) => AppAlert.alert('Could not save caption', error instanceof KitchenApiError ? error.message : 'Please try again.'),
      },
    );
  };

  // Lives in the list's header so a long dish list (or a small screen) scrolls instead of pushing
  // "Post reel" off-screen where it could not be reached.
  const composeCard = videoUrl ? (
        <Card style={styles.composeCard} padding="md">
          <Text style={[{ color: theme.colors.text.primary }, theme.text.overline]}>Video uploaded</Text>

          <Input
            value={caption}
            onChangeText={setCaption}
            placeholder="Caption…"
            containerStyle={styles.captionInput}
            maxLength={300}
            multiline
            size="md"
          />
          <Input
            value={hashtagsInput}
            onChangeText={setHashtagsInput}
            placeholder="Up to 10 hashtags, comma or space separated"
            containerStyle={styles.hashtagsInput}
            size="md"
          />
          {menu.data?.length ? (
            <>
              <Text style={styles.composeLabel}>Link a dish — viewers get an Add to cart button on your reel</Text>
              <View style={styles.mealWrap}>
                {menu.data.map((meal) => (
                  <Chip
                    key={meal.id}
                    label={meal.name}
                    selected={mealId === meal.id}
                    onPress={() => setMealId(mealId === meal.id ? undefined : meal.id)}
                  />
                ))}
              </View>
            </>
          ) : null}
          <HideLikesRow value={hideLikes} onChange={setHideLikes} />
          <View style={styles.composeActions}>
            <TouchableOpacity onPress={resetCompose} style={styles.textButton} accessibilityRole="button">
              <Text style={styles.editCancel}>Cancel</Text>
            </TouchableOpacity>
            <Button
              title={publish.isPending ? 'Posting…' : 'Post reel'}
              size="sm"
              fullWidth={false}
              loading={publish.isPending}
              onPress={handlePublish}
            />
          </View>
        </Card>
  ) : null;

  return (
    <Screen background="page">
      <View style={styles.header}>
        <Text style={[{ color: theme.colors.text.primary }, theme.text.h1]}>Reels</Text>
        <Button
          title={upload.isPending ? (uploadPct !== null && uploadPct < 100 ? `Uploading… ${uploadPct}%` : 'Uploading…') : 'New reel'}
          leftIcon={<Clapperboard size={16} color={theme.colors.palette.white} />}
          size="sm"
          fullWidth={false}
          loading={upload.isPending}
          onPress={handlePickVideo}
        />
      </View>


      {query.isError ? (
        <View style={styles.emptyPadding}>
          {composeCard}
          <EmptyState title="Something went wrong" description="We couldn't load your reels." actionLabel="Retry" onAction={() => query.refetch()} />
        </View>
      ) : query.isLoading ? (
        <View style={styles.listPadding}>
          {composeCard}
          {[0, 1].map((i) => (
            <Skeleton key={i} height={200} radius={theme.radius.card} style={{ marginBottom: theme.spacing.paddings.sm }} />
          ))}
        </View>
      ) : (
        <FlatList
          data={query.data ?? []}
          keyExtractor={(item) => item.id}
          numColumns={2}
          ListHeaderComponent={composeCard}
          columnWrapperStyle={styles.columnWrapper}
          contentContainerStyle={query.data?.length ? styles.listPadding : styles.emptyPadding}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={query.refetch} tintColor={theme.colors.primary[600]} />}
          ListEmptyComponent={
            <EmptyState
              icon={<Clapperboard size={28} color={theme.colors.text.tertiary} />}
              title="No reels yet"
              description="Post a short video of a dish — it shows up in every customer's Food Feed until you take it down."
              actionLabel="Post your first reel"
              onAction={handlePickVideo}
            />
          }
          renderItem={({ item }) => (
            <Card style={styles.reelCard} padding="sm">
              {item.thumbnailUrl ? (
                <OptimizedImage uri={item.thumbnailUrl} style={styles.reelThumb} />
              ) : (
                <View style={[styles.reelThumb, styles.reelThumbFallback]}>
                  <Clapperboard size={28} color={theme.colors.text.tertiary} />
                </View>
              )}

              {item.status !== 'PUBLISHED' || item.isPaused || item.isSponsored ? (
                <View style={styles.badgeRow}>
                  {item.status !== 'PUBLISHED' ? (
                    <Badge label={item.status === 'ARCHIVED' ? 'Archived' : 'Draft'} tone="neutral" size="sm" />
                  ) : null}
                  {item.isPaused ? <Badge label="Paused" tone="warning" size="sm" /> : null}
                  {item.isSponsored ? (
                    <Badge label="Sponsored" tone="brand" size="sm" icon={<Sparkles size={11} color={theme.colors.primary[700]} />} />
                  ) : null}
                </View>
              ) : null}

              {item.mealName ? <Badge label={item.mealName} tone="accent" size="sm" style={styles.mealBadge} /> : null}

              <View style={styles.statsRow}>
                <StatChip icon={<Eye size={11} color={theme.colors.text.tertiary} />} value={item.viewCount} />
                <StatChip icon={<Heart size={11} color={theme.colors.text.tertiary} />} value={item.likeCount} />
                <StatChip icon={<Share2 size={11} color={theme.colors.text.tertiary} />} value={item.shareCount} />
                <StatChip icon={<ShoppingBag size={11} color={theme.colors.text.tertiary} />} value={item.orderCount} />
              </View>

              {editingId === item.id ? (
                <View>
                  <Input
                    value={draftCaption}
                    onChangeText={setDraftCaption}
                    placeholder="Caption…"
                    containerStyle={styles.captionInput}
                    maxLength={300}
                    multiline
                    size="md"
                  />
                  <View style={styles.editActions}>
                    <TouchableOpacity onPress={() => setEditingId(null)} style={styles.textButton} accessibilityRole="button">
                      <Text style={styles.editCancel}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => saveCaption(item.id)} style={styles.textButton} accessibilityRole="button">
                      <Text style={styles.editSave}>{updateReel.isPending ? 'Saving…' : 'Save'}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <>
                  {item.caption ? (
                    <Text style={styles.captionText} numberOfLines={2}>
                      {item.caption}
                    </Text>
                  ) : null}
                  <View style={styles.rowActions}>
                    <TouchableOpacity
                      onPress={() => handleTogglePause(item)}
                      disabled={(pauseReel.isPending && pauseReel.variables === item.id) || (resumeReel.isPending && resumeReel.variables === item.id)}
                      style={styles.iconButton}
                      accessibilityRole="button"
                      accessibilityLabel={item.isPaused ? 'Resume reel' : 'Pause reel'}
                    >
                      {item.isPaused ? (
                        <Play size={13} color={theme.colors.brand.primary} />
                      ) : (
                        <Pause size={13} color={theme.colors.text.secondary} />
                      )}
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => startEdit(item)} style={styles.iconButton} accessibilityRole="button" accessibilityLabel="Edit caption">
                      <Pencil size={13} color={theme.colors.text.secondary} />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleDelete(item)} style={styles.iconButton} accessibilityRole="button" accessibilityLabel="Delete">
                      <Trash2 size={13} color={theme.colors.text.danger} />
                    </TouchableOpacity>
                  </View>
                  <HideLikesRow
                    compact
                    disabled={updateReel.isPending && updateReel.variables?.id === item.id}
                    value={item.hideLikeCount}
                    onChange={(next) =>
                      updateReel.mutate(
                        { id: item.id, input: { hideLikeCount: next } },
                        { onError: () => AppAlert.alert('Could not update', 'Please try again.') },
                      )
                    }
                  />
                </>
              )}
            </Card>
          )}
        />
      )}
    </Screen>
  );
};

function StatChip({ icon, value }: { icon: React.ReactNode; value: number }) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <View style={styles.statChip}>
      {icon}
      <Text style={styles.statChipText}>{value}</Text>
    </View>
  );
}

export default KitchenReels;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.layout.screenPadding,
    paddingTop: theme.spacing.paddings.sm,
    paddingBottom: theme.spacing.paddings.md,
  },
  composeCard: { marginBottom: theme.spacing.paddings.md },
  composeLabel: { ...theme.text.caption, color: theme.colors.text.secondary, marginTop: theme.spacing.paddings.sm },
  mealWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.paddings.xs, marginTop: theme.spacing.paddings.xs },
  composeActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: theme.spacing.paddings.lg,
    marginTop: theme.spacing.paddings.md,
  },
  hashtagsInput: { marginTop: theme.spacing.paddings.sm },
  listPadding: { paddingHorizontal: theme.layout.screenPadding, paddingBottom: theme.spacing.paddings.xxl, gap: theme.spacing.paddings.sm },
  columnWrapper: { gap: theme.spacing.paddings.sm },
  emptyPadding: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: theme.layout.screenPadding },
  reelCard: { flex: 1, marginBottom: theme.spacing.paddings.sm },
  reelThumb: { width: '100%', height: 160, borderRadius: theme.radius.md, backgroundColor: theme.colors.surface.subtle },
  reelThumbFallback: { alignItems: 'center', justifyContent: 'center' },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: theme.spacing.paddings.xs },
  mealBadge: { marginTop: theme.spacing.paddings.xs, alignSelf: 'flex-start' },
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.paddings.sm, marginTop: theme.spacing.paddings.xs },
  statChip: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  statChipText: { ...theme.text.caption, color: theme.colors.text.tertiary },
  captionText: { ...theme.text.caption, color: theme.colors.text.secondary, marginTop: theme.spacing.paddings.xs },
  captionInput: { marginTop: theme.spacing.paddings.xs },
  editActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: theme.spacing.paddings.md, marginTop: theme.spacing.paddings.xs },
  textButton: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  editCancel: { ...theme.text.caption, color: theme.colors.text.tertiary, fontWeight: '700' as const },
  editSave: { ...theme.text.caption, color: theme.colors.brand.primary, fontWeight: '700' as const },
  rowActions: { flexDirection: 'row', gap: theme.spacing.paddings.sm, marginTop: theme.spacing.paddings.xs },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
