import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  Dumbbell,
  Headphones,
  Leaf,
  MessageCircle,
  Moon,
  Salad,
  Sparkles,
  Truck,
  type LucideIcon,
} from 'lucide-react-native';
import AppGradient from '@components/AppGradient';
import { useTheme } from '@app/theme/useTheme';
import { primary } from '@app/theme/palette';

const BORDER_COLORS = [primary[600], primary[400]];
const BORDER = 1.5;

/** 1.5px brand-gradient border around a surface-coloured inner pill. */
const GradientFrame = ({
  radius,
  outerStyle,
  innerStyle,
  children,
}: {
  radius: number;
  outerStyle?: object;
  innerStyle: object;
  children: React.ReactNode;
}) => (
  <AppGradient
    colors={BORDER_COLORS}
    direction="horizontal"
    style={[{ borderRadius: radius, padding: BORDER }, outerStyle]}
  >
    <View style={[innerStyle, { borderRadius: radius - BORDER }]}>{children}</View>
  </AppGradient>
);

/** Picks a small icon from the chip wording. */
export function iconFor(label: string): LucideIcon {
  const l = label.toLowerCase();
  if (/protein|gym|muscle/.test(l)) return Dumbbell;
  if (/dinner|night|raat/.test(l)) return Moon;
  if (/deliver|fee|pay/.test(l)) return Truck;
  if (/fit|kcal|calorie/.test(l)) return Sparkles;
  if (/veg/.test(l)) return Leaf;
  if (/light|salad|health/.test(l)) return Salad;
  if (/support|contact|help/.test(l)) return Headphones;
  return MessageCircle;
}

export const STARTER_CARDS = [
  { title: 'Light dinner', query: 'Light dinner under 500 kcal' },
  { title: 'High protein', query: 'High protein lunch' },
  { title: 'Delivery', query: 'How does delivery work?' },
  { title: 'Bhoj Fit', query: 'What is Bhoj Fit?' },
];

interface RowProps {
  items: string[];
  onPick: (s: string) => void;
}

/** Compact single-row pills shown above the composer. */
export const QuickReplyRow = ({ items, onPick }: RowProps) => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.row}
      style={styles.rowScroll}
    >
      {items.map((s) => {
        const Icon = iconFor(s);
        return (
          <Pressable
            key={s}
            onPress={() => onPick(s)}
            accessibilityRole="button"
            accessibilityLabel={s}
            style={({ pressed }) => (pressed ? styles.pressed : null)}
          >
            <GradientFrame radius={19} innerStyle={styles.pill}>
              <Icon size={14} color={theme.colors.brand.primary} strokeWidth={2.2} />
              <Text style={styles.pillText} numberOfLines={1}>
                {s}
              </Text>
            </GradientFrame>
          </Pressable>
        );
      })}
    </ScrollView>
  );
};

/** Empty-state 2-column grid of suggestion cards. */
export const StarterGrid = ({ onPick }: { onPick: (query: string) => void }) => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <View style={styles.grid}>
      {STARTER_CARDS.map((c) => {
        const Icon = iconFor(c.title);
        return (
          <Pressable
            key={c.title}
            onPress={() => onPick(c.query)}
            accessibilityRole="button"
            accessibilityLabel={c.title}
            style={({ pressed }) => [styles.gridCell, pressed ? styles.pressed : null]}
          >
            <GradientFrame radius={18} innerStyle={styles.gridCard}>
              <View style={styles.gridIcon}>
                <Icon size={18} color={theme.colors.brand.primary} strokeWidth={2.2} />
              </View>
              <Text style={styles.gridTitle} numberOfLines={1}>
                {c.title}
              </Text>
            </GradientFrame>
          </Pressable>
        );
      })}
    </View>
  );
};

const createStyles = (theme: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    rowScroll: { flexGrow: 0 },
    row: {
      gap: theme.spacing.sm,
      paddingHorizontal: theme.layout.screenPadding,
      paddingVertical: theme.spacing.xs,
    },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      height: 36,
      paddingHorizontal: 14,
      backgroundColor: theme.colors.surface.base,
    },
    pillText: { ...theme.text.label, color: theme.colors.brand.primary },
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.lg,
      alignSelf: 'stretch',
    },
    gridCell: { width: '48%', flexGrow: 1 },
    gridCard: {
      height: 60,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      paddingHorizontal: theme.spacing.md,
      backgroundColor: theme.colors.surface.base,
    },
    gridIcon: {
      width: 36,
      height: 36,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.brand.primarySubtle,
    },
    gridTitle: { ...theme.text.label, color: theme.colors.text.primary, flexShrink: 1 },
    pressed: { opacity: 0.75, transform: [{ scale: 0.98 }] },
  });
