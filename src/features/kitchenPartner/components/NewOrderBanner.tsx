import React, { useEffect, useRef, useState, useMemo } from 'react';
import { Pressable, StyleSheet, Vibration } from 'react-native';
import { BellRing } from 'lucide-react-native';
import { useTheme } from '@app/theme/useTheme';
import { Text } from '@components/ui';
import { useKitchenIncomingOrders } from '../hooks/useKitchenPortal';
import { findNewOrderIds } from '../utils/newOrders';

/** In-app banner + vibration when a new order arrives while the app is open (orders poll every 15s). Tap to dismiss; auto-dismisses after ~8s. */
export default function NewOrderBanner({ onPress }: { onPress?: () => void }) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const orders = useKitchenIncomingOrders();
  const seen = useRef<Set<string> | null>(null);
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!orders.data) return;
    const fresh = findNewOrderIds(seen.current, orders.data);
    seen.current = new Set([...(seen.current ?? []), ...orders.data.map((o) => o.id)]);
    if (fresh.length > 0) {
      setCount((c) => c + fresh.length);
      Vibration.vibrate([0, 250, 120, 250]);
    }
  }, [orders.data]);

  useEffect(() => {
    if (count === 0) return undefined;
    const t = setTimeout(() => setCount(0), 8000);
    return () => clearTimeout(t);
  }, [count]);

  if (count === 0) return null;
  const label = count === 1 ? 'New order received' : `${count} new orders received`;
  return (
    <Pressable
      accessibilityRole="alert"
      accessibilityLabel={`${label}. Tap to dismiss.`}
      onPress={() => {
        setCount(0);
        onPress?.();
      }}
      style={styles.banner}
    >
      <BellRing size={18} color={theme.colors.palette.white} />
      <Text variant="label" style={styles.text}>
        {label}
      </Text>
    </Pressable>
  );
}

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.paddings.sm,
    marginHorizontal: theme.layout.screenPadding,
    marginBottom: theme.spacing.paddings.sm,
    padding: theme.spacing.paddings.md,
    borderRadius: theme.radius.card,
    backgroundColor: theme.colors.brand.primary,
  },
  text: { color: theme.colors.palette.white },
});
