import React, { useState, useMemo } from 'react';
import { Share, StyleSheet } from 'react-native';
import { useTheme } from '@app/theme/useTheme';
import { Button, Card, Input, Text } from '@components/ui';
import { AppAlert } from '@components/AppAlert';
import { KitchenApiError } from '../api/kitchenClient';
import { kitchenEarningsExportApi } from '../api/kitchenPortal.api';

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Returns a message when the range is unusable, otherwise null. */
export function exportRangeProblem(from: string, to: string): string | null {
  if (!DATE_RE.test(from) || !DATE_RE.test(to)) return 'Use dates like 2026-12-01.';
  if (to < from) return 'The end date must be on or after the start date.';
  return null;
}

/** Export earnings: pulls the CSV from the backend and hands it to the system share sheet (no native file deps). */
export default function EarningsExportCard() {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const now = new Date();
  const [from, setFrom] = useState(ymd(new Date(now.getFullYear(), now.getMonth(), 1)));
  const [to, setTo] = useState(ymd(now));
  const [busy, setBusy] = useState(false);
  const problem = exportRangeProblem(from.trim(), to.trim());

  const run = async () => {
    if (problem || busy) return;
    setBusy(true);
    try {
      const res = await kitchenEarningsExportApi.get(from.trim(), to.trim());
      if (res.rows.length === 0) {
        AppAlert.alert('Nothing to export', 'There are no delivered orders or payouts in that date range.');
        return;
      }
      await Share.share({ title: res.filename, message: res.csv });
    } catch (e) {
      AppAlert.alert('Could not export', e instanceof KitchenApiError ? e.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={styles.card} padding="md" bordered>
      <Text variant="label">Export earnings (CSV)</Text>
      <Text variant="caption" color="secondary" style={styles.hint}>
        Delivered orders with commission and your net, plus paid payouts. Up to one year.
      </Text>
      <Input value={from} onChangeText={setFrom} placeholder="From YYYY-MM-DD" maxLength={10} size="md" accessibilityLabel="Export from date" />
      <Input value={to} onChangeText={setTo} placeholder="To YYYY-MM-DD" maxLength={10} size="md" accessibilityLabel="Export to date" />
      {problem ? (
        <Text variant="caption" color="danger">
          {problem}
        </Text>
      ) : null}
      <Button title={busy ? 'Preparing…' : 'Export and share'} size="sm" fullWidth={false} loading={busy} disabled={!!problem || busy} onPress={run} />
    </Card>
  );
}

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  card: { marginTop: theme.spacing.paddings.md, gap: theme.spacing.paddings.sm },
  hint: { marginBottom: theme.spacing.paddings.xs },
});
