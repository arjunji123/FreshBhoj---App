import React, { useMemo } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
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
  // One meal spans the chat width; several leave a ~24px peek of the next card.
  const cardWidth = meals.length > 1 ? width - pad * 2 - 24 : width - pad * 2;

  return (
    <ScrollView
      horizontal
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
              <Image source={{ uri: m.imageUrl }} style={styles.image} />
            ) : (
              <View style={[styles.image, styles.placeholder]}>
                <Utensils size={26} color={theme.colors.brand.primary} strokeWidth={2} />
              </View>
            )}
            <View style={styles.dotWrap}>
              <FoodTypeDot type={m.isVeg ? 'VEG' : 'NON_VEG'} size={14} />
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
      borderRadius: 16,
      overflow: 'hidden',
      backgroundColor: theme.colors.surface.base,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.borders.subtle,
      ...theme.elevation.sm,
    },
    imageWrap: { height: 140 },
    image: { width: '100%', height: 140 },
    placeholder: {
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.brand.primarySubtle,
    },
    dotWrap: {
      position: 'absolute',
      top: 8,
      left: 8,
      padding: 2,
      borderRadius: 4,
      backgroundColor: theme.colors.surface.base,
    },
    body: { padding: theme.spacing.sm, gap: 2 },
    name: { ...theme.text.label, color: theme.colors.text.primary },
    kitchen: { ...theme.text.caption, color: theme.colors.text.secondary },
    metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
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
