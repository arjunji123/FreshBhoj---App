import React from 'react';
import { useMemo } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { EyeOff } from 'lucide-react-native';
import { useTheme } from '@app/theme/useTheme';

interface HideLikesRowProps {
  value: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  /** `compact` is the slim version used on an already-posted card. */
  compact?: boolean;
}

/** "Hide like count" — a kitchen can keep the number private; customers still see the heart and can like. */
const HideLikesRow: React.FC<HideLikesRowProps> = ({ value, onChange, disabled, compact }) => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
  <View style={[styles.row, compact ? styles.rowCompact : null]}>
    <EyeOff size={compact ? 13 : 16} color={theme.colors.text.secondary} strokeWidth={2.2} />
    <View style={styles.copy}>
      <Text style={compact ? styles.titleCompact : styles.title}>Hide like count</Text>
      {compact ? null : <Text style={styles.hint}>Customers can still like it, but won’t see how many likes it has.</Text>}
    </View>
    <Switch
            thumbColor={theme.colors.palette.white}
      value={value}
      onValueChange={onChange}
      disabled={disabled}
      trackColor={{ true: theme.colors.primary[600] }}
      accessibilityLabel="Hide like count"
      style={compact ? styles.switchCompact : undefined}
    />
  </View>
);
};

export default HideLikesRow;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  rowCompact: { marginTop: 8, gap: 6 },
  copy: { flex: 1 },
  title: { ...theme.text.label, color: theme.colors.text.primary },
  titleCompact: { ...theme.text.caption, color: theme.colors.text.secondary, fontWeight: '600' },
  hint: { ...theme.text.caption, color: theme.colors.text.tertiary, marginTop: 1 },
  switchCompact: { transform: [{ scale: 0.8 }] },
});
