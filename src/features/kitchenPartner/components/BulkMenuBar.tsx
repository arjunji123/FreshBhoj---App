import React, { useState, useMemo } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '@app/theme/useTheme';
import { Button, Input, Text } from '@components/ui';
import { AppAlert } from '@components/AppAlert';
import { KitchenApiError } from '../api/kitchenClient';
import type { BulkMenuResult } from '../api/kitchenPortal.api';
import { useBulkMenu } from '../hooks/useKitchenPortal';

interface Props {
  ids: string[];
  onDone: () => void;
}

const errMsg = (e: unknown) => (e instanceof KitchenApiError ? e.message : 'Please try again.');

/** Bottom action bar shown while selecting dishes: show/pause, change price (with preview), delete. */
export default function BulkMenuBar({ ids, onDone }: Props) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const bulk = useBulkMenu();
  const [priceOpen, setPriceOpen] = useState(false);
  const [mode, setMode] = useState<'PERCENT' | 'AMOUNT'>('PERCENT');
  const [value, setValue] = useState('');
  const [preview, setPreview] = useState<BulkMenuResult | null>(null);
  const count = ids.length;

  const setAvailability = (isAvailable: boolean) =>
    bulk.mutate(
      { ids, action: 'SET_AVAILABILITY', isAvailable },
      { onSuccess: onDone, onError: (e) => AppAlert.alert('Could not update dishes', errMsg(e)) },
    );

  const confirmDelete = () =>
    AppAlert.alert(`Delete ${count} dish${count === 1 ? '' : 'es'}?`, 'This is permanent. Pause them instead if you may want them back.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          bulk.mutate(
            { ids, action: 'DELETE', confirm: true },
            { onSuccess: onDone, onError: (e) => AppAlert.alert('Could not delete dishes', errMsg(e)) },
          ),
      },
    ]);

  const numeric = Number(value);
  const valid = value.trim() !== '' && Number.isFinite(numeric) && numeric !== 0;

  const runPreview = () => {
    if (!valid) return;
    bulk.mutate(
      { ids, action: 'CHANGE_PRICE', priceMode: mode, priceValue: numeric, preview: true },
      { onSuccess: setPreview, onError: (e) => AppAlert.alert('Check the price change', errMsg(e)) },
    );
  };

  const apply = () =>
    bulk.mutate(
      { ids, action: 'CHANGE_PRICE', priceMode: mode, priceValue: numeric },
      {
        onSuccess: () => {
          setPriceOpen(false);
          setPreview(null);
          setValue('');
          onDone();
        },
        onError: (e) => AppAlert.alert('Could not change prices', errMsg(e)),
      },
    );

  const closePrice = () => {
    setPriceOpen(false);
    setPreview(null);
  };

  return (
    <View style={styles.bar}>
      <Text variant="label">{`${count} selected`}</Text>
      <View style={styles.row}>
        <Button title="Show" size="sm" variant="secondary" fullWidth={false} disabled={!count || bulk.isPending} onPress={() => setAvailability(true)} />
        <Button title="Pause" size="sm" variant="secondary" fullWidth={false} disabled={!count || bulk.isPending} onPress={() => setAvailability(false)} />
        <Button title="Price" size="sm" variant="secondary" fullWidth={false} disabled={!count || bulk.isPending} onPress={() => setPriceOpen(true)} />
        <Button title="Delete" size="sm" variant="secondary" fullWidth={false} disabled={!count || bulk.isPending} onPress={confirmDelete} />
      </View>

      <Modal visible={priceOpen} transparent animationType="fade" onRequestClose={closePrice}>
        <Pressable style={styles.scrim} onPress={closePrice} accessibilityLabel="Close price change" />
        <View style={styles.sheet}>
          <Text variant="label">{`Change price of ${count} dish${count === 1 ? '' : 'es'}`}</Text>
          <View style={styles.row}>
            <Button title="By %" size="sm" variant={mode === 'PERCENT' ? 'primary' : 'secondary'} fullWidth={false} onPress={() => { setMode('PERCENT'); setPreview(null); }} />
            <Button title="By ₹" size="sm" variant={mode === 'AMOUNT' ? 'primary' : 'secondary'} fullWidth={false} onPress={() => { setMode('AMOUNT'); setPreview(null); }} />
          </View>
          <Input
            value={value}
            onChangeText={(v) => { setValue(v); setPreview(null); }}
            placeholder={mode === 'PERCENT' ? 'e.g. 10 or -10 (percent)' : 'e.g. 20 or -20 (rupees)'}
            keyboardType="numbers-and-punctuation"
            maxLength={7}
            size="md"
          />
          {preview ? (
            <View>
              {preview.items.slice(0, 6).map((i) => (
                <Text key={i.id} variant="caption" color="secondary">{`${i.name}: ₹${i.from} to ₹${i.to}${i.mrpRemoved ? ' (MRP removed)' : ''}`}</Text>
              ))}
              {preview.items.length > 6 ? <Text variant="caption" color="tertiary">{`+${preview.items.length - 6} more`}</Text> : null}
            </View>
          ) : null}
          <View style={styles.row}>
            <Button title="Cancel" size="sm" variant="secondary" fullWidth={false} onPress={closePrice} />
            {preview ? (
              <Button title="Apply" size="sm" fullWidth={false} loading={bulk.isPending} disabled={bulk.isPending} onPress={apply} />
            ) : (
              <Button title="Preview" size="sm" fullWidth={false} loading={bulk.isPending} disabled={!valid || bulk.isPending} onPress={runPreview} />
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  bar: {
    padding: theme.spacing.paddings.md,
    gap: theme.spacing.paddings.sm,
    backgroundColor: theme.colors.surface.base,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.colors.borders.default,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.paddings.sm },
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    padding: theme.spacing.paddings.md,
    gap: theme.spacing.paddings.sm,
    backgroundColor: theme.colors.surface.base,
  },
});
