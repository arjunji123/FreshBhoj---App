import Loader from '@components/ui/Loader';
import React from 'react';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Sparkles } from 'lucide-react-native';
import { useTheme } from '@app/theme/useTheme';
import { Button } from '@components/ui';
import type { AiDraftResponse } from '../kitchenPartner.types';

/** Turns any failure into a calm message; an AI draft is optional so it is never an error screen. */
export function aiDraftErrorMessage(error: unknown): string {
  const e = error as { statusCode?: number; payload?: any; message?: string } | null;
  if (e?.statusCode === 429) return 'You have used all AI drafts for this hour. Please try again later.';
  if (e?.statusCode === 0) return e.message || 'No internet connection. Please try again.';
  return 'AI drafting is unavailable right now. You can still fill this in yourself.';
}

interface ButtonProps {
  title?: string;
  loading: boolean;
  disabled?: boolean;
  onPress: () => void;
}

/** "Generate with AI" button; shows a loader and a hint while the 5-15s call runs. */
export function AiDraftButton({ title = 'Generate with AI', loading, disabled, onPress }: ButtonProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <View style={styles.wrap}>
      <Button
        title={loading ? 'Drafting, this can take up to 15 seconds…' : title}
        variant="secondary"
        size="sm"
        onPress={onPress}
        disabled={disabled || loading}
        loading={loading}
        leftIcon={loading ? undefined : <Sparkles size={15} color={theme.colors.brand.primary} />}
      />
      {loading ? (
        <View style={styles.loadingRow}>
          <Loader size="sm" color={theme.colors.brand.primary} />
          <Text style={styles.loadingText}>Writing a first draft for you</Text>
        </View>
      ) : null}
    </View>
  );
}

/** Banner shown after a draft lands. Says it is a draft and that nothing is saved yet. */
export function AiDraftNote({ draft, saveHint }: { draft: Pick<AiDraftResponse, 'source' | 'notice' | 'disclaimer'>; saveHint: string }) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const isTemplate = draft.source !== 'AI';
  return (
    <View style={styles.note} accessibilityRole="alert">
      <Sparkles size={14} color={theme.colors.brand.primary} style={styles.noteIcon} />
      <View style={styles.noteBody}>
        <Text style={styles.noteTitle}>{isTemplate ? 'Starter draft, please review' : 'AI draft, please review'}</Text>
        <Text style={styles.noteText}>
          {draft.notice || (isTemplate ? 'AI was unavailable, so this is a generic starter.' : '')}
          {draft.notice || isTemplate ? ' ' : ''}
          Edit anything you like. {saveHint}
        </Text>
        {draft.disclaimer ? <Text style={styles.noteText}>{draft.disclaimer}</Text> : null}
      </View>
    </View>
  );
}

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  wrap: { marginBottom: theme.spacing.paddings.md },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.paddings.sm, marginTop: theme.spacing.paddings.sm },
  loadingText: { ...theme.text.caption, color: theme.colors.text.tertiary },
  note: {
    flexDirection: 'row',
    gap: theme.spacing.paddings.sm,
    padding: theme.spacing.paddings.md,
    borderRadius: theme.radius.card,
    backgroundColor: theme.colors.brand.primarySubtle,
    marginBottom: theme.spacing.paddings.md,
  },
  noteIcon: { marginTop: 2 },
  noteBody: { flex: 1, gap: 2 },
  noteTitle: { ...theme.text.bodyMedium, color: theme.colors.text.primary, fontWeight: '700' as const },
  noteText: { ...theme.text.caption, color: theme.colors.text.secondary },
});
