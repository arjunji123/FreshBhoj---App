import React, { useState, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { CalendarDays, ReceiptText } from 'lucide-react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { AppBar, Screen, Text } from '@components/ui';
import type { PrivateNavigation, PrivateStackParamList } from '@app/navigation/navigation.types';
import Subscriptions from '@features/subscriptions/screens/Subscriptions';
import OrderHistory from './OrderHistory';
import { useTheme } from "@app/theme/useTheme";

type Tab = 'orders' | 'subscriptions';

const TABS = [
  { key: 'orders' as Tab, label: 'My Orders', Icon: ReceiptText },
  { key: 'subscriptions' as Tab, label: 'Meal Plans', Icon: CalendarDays },
];

/**
 * What the "Orders" stack screen renders (the receipt tab, Home, Profile and
 * Support all open it). A segmented pill control at the top switches between
 * `OrderHistory` and the meal-plan (subscriptions) hub.
 *
 * `OrderHistory` renders its `Screen` with no safe-area edges for the same reason.
 */
const OrdersAndSubscriptions = () => {
    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<PrivateNavigation>();
  const route = useRoute<RouteProp<PrivateStackParamList, 'Orders'>>();
  const [tab, setTab] = useState<Tab>(route.params?.tab ?? 'orders');

  // `AppBar` owns the top safe-area inset, so this shell (and the nested
  // `OrderHistory`) take no top edge of their own.
  return (
    <Screen background="page" edges={[]}>
      <AppBar title={tab === 'orders' ? 'My Orders' : 'Meal Plans'} onBack={() => navigation.goBack()} />

      <View style={styles.segment} accessibilityRole="tablist">
        {TABS.map(({ key, label, Icon }) => {
          const selected = tab === key;
          const color = selected ? theme.colors.text.brand : theme.colors.text.tertiary;
          return (
            <Pressable
              key={key}
              onPress={() => setTab(key)}
              style={[styles.segmentItem, selected ? styles.segmentItemActive : null]}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={label}
            >
              <Icon size={16} color={color} strokeWidth={selected ? 2.5 : 2} />
              <Text style={[theme.text.label, { color }]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.body}>{tab === 'orders' ? <OrderHistory /> : <Subscriptions />}</View>
    </Screen>
  );
};

export default OrdersAndSubscriptions;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  body: {
    flex: 1,
  },
  segment: {
    flexDirection: 'row',
    marginHorizontal: theme.layout.screenPadding,
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.xs,
    padding: 4,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surface.subtle,
  },
  segmentItem: {
    flex: 1,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    borderRadius: theme.radius.pill,
  },
  segmentItemActive: {
    // In dark mode `raised` equals the track colour, so the selected tab needs the next step up.
    backgroundColor: theme.colors.surface.raised === theme.colors.surface.subtle ? theme.colors.borders.subtle : theme.colors.surface.raised,
    ...theme.elevation.xs,
  },
});
