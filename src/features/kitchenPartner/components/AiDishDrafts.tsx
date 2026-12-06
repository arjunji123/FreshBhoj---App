import { AppAlert } from '@components/AppAlert';
import React, { useState, useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { useTheme } from '@app/theme/useTheme';
import { Button, Card, Input } from '@components/ui';
import { useCreateMeal, useKitchenAiDraft, useKitchenProfile } from '../hooks/useKitchenPortal';
import type { AiDraftMeal, AiDraftResponse } from '../kitchenPartner.types';
import { AiDraftButton, AiDraftNote, aiDraftErrorMessage } from './AiDraftControls';

interface Row {
  key: string;
  selected: boolean;
  name: string;
  price: string;
  meal: AiDraftMeal;
  range?: { minRs: number; maxRs: number };
}

/**
 * "Draft dishes with AI" for the add-dish screen. Shows a reviewable list
 * (untick or edit each) and saves the ticked ones through the normal meal
 * create as hidden drafts: `isAvailable: false`, no photo, nutrition left at 0.
 * They stay hidden from customers until the kitchen adds a photo and nutrition
 * and turns them on.
 */
const AiDishDrafts = ({ onSaved }: { onSaved: () => void }) => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const profile = useKitchenProfile();
  const aiDraft = useKitchenAiDraft();
  const createMeal = useCreateMeal();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [meta, setMeta] = useState<AiDraftResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const generate = () => {
    const kitchenName = profile.data?.name;
    if (!kitchenName) {
      setError('Your kitchen profile is still loading. Please try again in a moment.');
      return;
    }
    setError(null);
    aiDraft.mutate(
      { kitchenName, city: profile.data?.city || undefined, area: profile.data?.locality || undefined, language: 'en', includeMenu: true },
      {
        onSuccess: (draft) => {
          const menu = draft?.menu ?? [];
          if (!menu.length) {
            setError('No dish ideas came back this time. You can add dishes yourself.');
            return;
          }
          setRows(
            menu.map((m, i) => ({
              key: `${i}-${m.meal.name}`,
              selected: true,
              name: m.meal.name,
              price: String(m.meal.price ?? ''),
              meal: m.meal,
              range: m.priceRange,
            })),
          );
          setMeta(draft);
        },
        onError: (e) => setError(aiDraftErrorMessage(e)),
      },
    );
  };

  const patch = (key: string, change: Partial<Row>) =>
    setRows((prev) => (prev ? prev.map((r) => (r.key === key ? { ...r, ...change } : r)) : prev));

  const chosen = rows?.filter((r) => r.selected) ?? [];

  const save = async () => {
    const invalid = chosen.find((r) => r.name.trim().length < 3 || !Number.isInteger(Number(r.price)) || Number(r.price) < 1);
    if (invalid) {
      AppAlert.alert('Check your dishes', 'Every ticked dish needs a name (3+ characters) and a whole-number price.');
      return;
    }
    setSaving(true);
    const failed: string[] = [];
    for (const r of chosen) {
      try {
        await createMeal.mutateAsync({
          ...r.meal,
          name: r.name.trim(),
          price: Number(r.price),
          images: [],
          calories: 0,
          proteinG: 0,
          // Hidden until the kitchen adds a photo and nutrition.
          isAvailable: false,
        });
      } catch {
        failed.push(r.name);
      }
    }
    setSaving(false);
    if (failed.length) {
      setRows((prev) => (prev ? prev.filter((r) => failed.includes(r.name)) : prev));
      AppAlert.alert('Some dishes were not saved', `Could not save: ${failed.join(', ')}. They are still ticked, so you can try again.`);
      return;
    }
    AppAlert.alert('Saved as drafts', 'Your dishes are saved but hidden. Open each one to add a photo and nutrition, then turn it on.', [
      { text: 'OK', onPress: onSaved },
    ]);
  };

  return (
    <Card style={styles.card}>
      <Text style={styles.title}>Need ideas for your menu?</Text>
      <Text style={styles.sub}>Let AI suggest a starter list of dishes for your kitchen. You choose what to keep.</Text>
      <AiDraftButton title="Draft dishes with AI" loading={aiDraft.isPending} onPress={generate} disabled={saving} />
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {rows && meta ? (
        <>
          <AiDraftNote
            draft={meta}
            saveHint="Nothing is saved until you press Save drafts. Saved dishes stay hidden until you add a photo and nutrition."
          />
          {rows.map((r) => (
            <View key={r.key} style={[styles.row, !r.selected ? styles.rowOff : null]}>
              <TouchableOpacity
                onPress={() => patch(r.key, { selected: !r.selected })}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: r.selected }}
                accessibilityLabel={`Keep ${r.name}`}
                style={[styles.check, r.selected ? styles.checkOn : null]}
                hitSlop={theme.layout.hitSlop}
              >
                {r.selected ? <Check size={14} color={theme.colors.text.inverse} /> : null}
              </TouchableOpacity>
              <View style={styles.rowBody}>
                <Input value={r.name} onChangeText={(v) => patch(r.key, { name: v })} maxLength={80} editable={r.selected} />
                <Input
                  value={r.price}
                  onChangeText={(v) => patch(r.key, { price: v.replace(/\D/g, '').slice(0, 5) })}
                  prefix="₹"
                  keyboardType="number-pad"
                  editable={r.selected}
                  containerStyle={styles.priceField}
                />
                {r.range ? <Text style={styles.range}>{`Typical price ₹${r.range.minRs} to ₹${r.range.maxRs}`}</Text> : null}
              </View>
            </View>
          ))}
          <Button
            title={saving ? 'Saving…' : `Save ${chosen.length} as hidden drafts`}
            onPress={save}
            loading={saving}
            disabled={saving || chosen.length === 0}
          />
        </>
      ) : null}
    </Card>
  );
};

export default AiDishDrafts;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  card: { marginBottom: theme.spacing.paddings.lg },
  title: { ...theme.text.h4, color: theme.colors.text.primary },
  sub: { ...theme.text.bodySmall, color: theme.colors.text.secondary, marginTop: 2, marginBottom: theme.spacing.paddings.md },
  error: { ...theme.text.caption, color: theme.colors.text.danger, marginBottom: theme.spacing.paddings.sm },
  row: { flexDirection: 'row', gap: theme.spacing.paddings.sm, marginBottom: theme.spacing.paddings.md },
  rowOff: { opacity: 0.5 },
  rowBody: { flex: 1 },
  priceField: { marginTop: theme.spacing.paddings.xs },
  range: { ...theme.text.caption, color: theme.colors.text.tertiary, marginTop: 2 },
  check: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: theme.colors.borders.default,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: theme.spacing.paddings.sm,
  },
  checkOn: { backgroundColor: theme.colors.brand.primary, borderColor: theme.colors.brand.primary },
});
