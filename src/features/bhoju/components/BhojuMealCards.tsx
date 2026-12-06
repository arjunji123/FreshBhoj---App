import React, { useMemo } from 'react';
import OptimizedImage from '@components/OptimizedImage';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Flame, Beef, Utensils } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import type { BhojuMealCard } from '@api/endpoints/bhoju.api';
import { FoodTypeDot } from '@components/ui';
import type { PrivateNavigation } from '@app/navigation/navigation.types';
import { useTheme } from '@app/theme/useTheme';
import { formatCurrency } from '@utils/format';

interface Props {
  meals: BhojuMealCard[];
}

/** Horizontal rail of real dishes under a Bhoju reply; tap opens the meal. */
const BhojuMealCards = ({ meals }: Props) => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<PrivateNavigation>();
  const { width } = useWindowDimensions();
  const pad = theme.layout.screenPadding;
  const gap = theme.spacing.sm;
  // Compact horizontal cards: wide enough to read, narrow enough to peek the next one.
  const cardWidth = Math.min(300, Math.round(width * 0.78));

  return (
    <ScrollView
      horizontal
      contentOffset={{ x: 0, y: 0 }}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[styles.rail, { paddingHorizontal: pad, gap }]}
      snapToInterval={cardWidth + gap}
      snapToAlignment="start"
      decelerationRate="fast"
      disableIntervalMomentum
      keyboardShouldPersistTaps="handled"
    >
      {meals.map((m) => (
        <Pressable
          key={m.id}
          onPress={() => navigation.navigate('MealDetail', { mealId: m.id, mealName: m.name })}
          accessibilityRole="button"
          accessibilityLabel={`${m.name}, ${formatCurrency(m.price)}`}
          style={({ pressed }) => [styles.card, { width: cardWidth }, pressed ? styles.pressed : null]}
        >
          <View style={styles.imageWrap}>
            {m.imageUrl ? (
              <OptimizedImage uri={m.imageUrl} style={styles.image} width={72} height={72} />
            ) : (
              <View style={[styles.image, styles.placeholder]}>
                <Utensils size={26} color={theme.colors.text.brand} strokeWidth={2} />
              </View>
            )}
            <View style={styles.dotWrap}>
              <FoodTypeDot type={m.isVeg ? 'VEG' : 'NON_VEG'} size={11} />
            </View>
          </View>
          <View style={styles.body}>
            <Text style={styles.name} numberOfLines={1}>
              {m.name}
            </Text>
            <Text style={styles.kitchen} numberOfLines={1}>
              {m.kitchenName}
            </Text>
            <View style={styles.metaRow}>
              <Text style={styles.price}>{formatCurrency(m.price)}</Text>
              {m.calories != null ? (
                <View style={styles.chip}>
                  <Flame size={11} color={theme.colors.brand.primary} strokeWidth={2.5} />
                  <Text style={styles.chipText}>{m.calories}</Text>
                </View>
              ) : null}
              {m.protein != null ? (
                <View style={styles.chip}>
                  <Beef size={11} color={theme.colors.brand.primary} strokeWidth={2.5} />
                  <Text style={styles.chipText}>{m.protein}g</Text>
                </View>
              ) : null}
            </View>
          </View>
        </Pressable>
      ))}
    </ScrollView>
  );
};

export default BhojuMealCards;

const createStyles = (theme: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    rail: { paddingVertical: 4 },
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      padding: 8,
      borderRadius: 16,
      overflow: 'hidden',
      backgroundColor: theme.colors.surface.base,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.borders.subtle,
      ...theme.elevation.sm,
    },
    imageWrap: { width: 72, height: 72, borderRadius: 12, overflow: 'hidden' },
    image: { width: '100%', height: '100%' },
    placeholder: {
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.primary[100],
    },
    dotWrap: {
      position: 'absolute',
      top: 4,
      left: 4,
      padding: 2,
      borderRadius: 4,
      backgroundColor: theme.colors.surface.base,
    },
    body: { flex: 1, minWidth: 0, gap: 2 },
    name: { ...theme.text.label, color: theme.colors.text.primary },
    kitchen: { ...theme.text.caption, color: theme.colors.text.secondary },
    metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, flexWrap: 'wrap' },
    price: { ...theme.text.label, color: theme.colors.text.primary, marginRight: 2 },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 999,
      backgroundColor: theme.colors.brand.primarySubtle,
    },
    chipText: { ...theme.text.caption, color: theme.colors.brand.primary, fontWeight: '600' },
    pressed: { opacity: 0.8 },
  });
