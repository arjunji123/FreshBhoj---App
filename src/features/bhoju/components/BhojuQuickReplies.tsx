import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  Dumbbell,
  Headphones,
  Leaf,
  MessageCircle,
  Moon,
  Salad,
  HeartPulse,
  type LucideIcon,
} from 'lucide-react-native';
import GradientBorder from '@components/ui/GradientBorder';
import { useTheme } from '@app/theme/useTheme';

const GradientFrame = ({
  radius,
  innerStyle,
  children,
}: {
  radius: number;
  innerStyle: object;
  children: React.ReactNode;
}) => (
  <GradientBorder radius={radius} innerStyle={innerStyle}>
    {children}
  </GradientBorder>
);

/** Picks a small icon from the chip wording. */
export function iconFor(label: string): LucideIcon {
  const l = label.toLowerCase();
  if (/protein|gym|muscle/.test(l)) return Dumbbell;
  if (/dinner|night|raat/.test(l)) return Moon;
  if (/fit|kcal|calorie/.test(l)) return HeartPulse;
  if (/veg/.test(l)) return Leaf;
  if (/light|salad|health/.test(l)) return Salad;
  if (/support|contact|help/.test(l)) return Headphones;
  return MessageCircle;
}

export const STARTER_CARDS = [
  { title: 'Light dinner', query: 'Light dinner under 500 kcal' },
  { title: 'High protein', query: 'High protein lunch' },
  { title: 'Veg meals', query: 'Veg dishes' },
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
      {items.filter((s) => !/deliver|fee|pay/i.test(s)).map((s) => {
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
            <GradientFrame radius={19} innerStyle={styles.gridCard}>
              <View style={styles.gridIcon}>
                <Icon size={14} color={theme.colors.brand.primary} strokeWidth={2.2} />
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
      justifyContent: 'center',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.md,
      alignSelf: 'stretch',
    },
    gridCell: {},
    gridCard: {
      height: 38,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingLeft: 8,
      paddingRight: 14,
      backgroundColor: theme.colors.surface.base,
    },
    gridIcon: {
      width: 24,
      height: 24,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.brand.primarySubtle,
    },
    gridTitle: { ...theme.text.label, color: theme.colors.text.primary, flexShrink: 1 },
    pressed: { opacity: 0.75, transform: [{ scale: 0.98 }] },
  });
