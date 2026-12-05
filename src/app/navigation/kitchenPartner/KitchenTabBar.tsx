import React, { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { LayoutGrid, ClipboardList, UtensilsCrossed, Camera, Clapperboard, UserCircle } from 'lucide-react-native';
import { useTheme } from '@app/theme/useTheme';

const ICONS: Record<string, React.ComponentType<{ size?: number; color?: string }>> = {
  KitchenDashboard: LayoutGrid,
  KitchenOrders: ClipboardList,
  KitchenMenu: UtensilsCrossed,
  KitchenStories: Camera,
  KitchenReels: Clapperboard,
  KitchenProfile: UserCircle,
};

const LABELS: Record<string, string> = {
  KitchenDashboard: 'Dashboard',
  KitchenOrders: 'Orders',
  KitchenMenu: 'Menu',
  KitchenStories: 'Stories',
  KitchenReels: 'Reels',
  KitchenProfile: 'Profile',
};

export default function KitchenTabBar({ state, navigation }: BottomTabBarProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingBottom: Math.max(insets.bottom, 24) }]}>
      {state.routes.map((route, index) => {
        const isFocused = state.index === index;
        const Icon = ICONS[route.name] ?? LayoutGrid;
        const color = isFocused ? theme.colors.brand.primary : theme.colors.text.tertiary;

        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate(route.name);
          }
        };

        return (
          <TouchableOpacity
            key={route.key}
            onPress={onPress}
            style={styles.tab}
            activeOpacity={0.7}
            accessibilityRole="tab"
            accessibilityState={{ selected: isFocused }}
            accessibilityLabel={LABELS[route.name] ?? route.name}
          >
            <Icon size={20} color={color} />
            <Text style={[styles.label, { color }]}>{LABELS[route.name] ?? route.name}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surface.base,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.colors.borders.subtle,
    paddingTop: theme.spacing.paddings.xs,
    paddingBottom: theme.spacing.paddings.sm,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 44 },
  label: { ...theme.text.caption, fontSize: 10 },
});
