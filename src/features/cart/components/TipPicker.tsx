import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { HandCoins } from 'lucide-react-native';
import { Chip, ChipRow, Input, Text } from '@components/ui';
import { useTheme } from '@app/theme/useTheme';
import { parseTip } from '../tip';

interface TipPickerProps {
  value: number;
  onChange: (amount: number) => void;
  chips: number[];
  max: number;
}

/** Tip chips (₹10 / ₹20 / ₹50 from config) plus a custom amount, validated against the configured maximum. */
const TipPicker: React.FC<TipPickerProps> = ({ value, onChange, chips, max }) => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [custom, setCustom] = useState<string | null>(null);
  const { error } = parseTip(custom ?? '', max);

  const pickChip = (amount: number) => {
    setCustom(null);
    onChange(amount);
  };
  const onCustom = (text: string) => {
    const clean = text.replace(/[^\d]/g, '').slice(0, 4);
    setCustom(clean);
    onChange(parseTip(clean, max).amount);
  };

  return (
    <View style={styles.container}>
      <ChipRow>
        <Chip label="No tip" selected={custom === null && value === 0} onPress={() => pickChip(0)} />
        {chips.map((c) => (
          <Chip key={c} label={`₹${c}`} selected={custom === null && value === c} onPress={() => pickChip(c)} />
        ))}
        <Chip label="Custom" selected={custom !== null} onPress={() => (custom === null ? setCustom('') : undefined)} />
      </ChipRow>
      {custom !== null ? (
        <Input
          label={`Tip amount (up to ₹${max})`}
          value={custom}
          onChangeText={onCustom}
          keyboardType="number-pad"
          maxLength={4}
          error={error ?? undefined}
          prefix="₹"
          accessibilityLabel="Custom tip amount"
        />
      ) : null}
      <View style={styles.note}>
        <HandCoins size={14} color={theme.colors.text.tertiary} strokeWidth={2.2} />
        <Text style={[theme.text.caption, styles.noteText]}>
          A thank-you to the kitchen. No tax or commission is taken, and it is refunded if the order is cancelled.
        </Text>
      </View>
    </View>
  );
};

export default TipPicker;

const createStyles = (theme: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    container: { gap: theme.spacing.sm },
    note: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.xs },
    noteText: { flex: 1, color: theme.colors.text.tertiary },
  });
