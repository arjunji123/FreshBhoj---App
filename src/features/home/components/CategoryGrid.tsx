import React, { useMemo } from 'react';
import OptimizedImage from '@components/OptimizedImage';
import { StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { Skeleton } from '@components/ui';
import PressableScale from '@animations/PressableScale';
import type { MealCategory } from '@api/types';
import { categoryArt } from '../categoryArt';
import { useThemeStore } from '@app/theme/themeStore';
import { useTheme } from '@app/theme/useTheme';

interface CategoryGridProps {
  categories: MealCategory[];
  activeSlug?: string;
  onSelect: (category: MealCategory) => void;
  isLoading?: boolean;
}

/** Breakfast / Lunch / Dinner / Healthy Snacks in a single row: an admin photo if set, else our illustration. */
const CategoryGrid: React.FC<CategoryGridProps> = ({ categories, activeSlug, onSelect, isLoading }) => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const isDark = useThemeStore((s) => s.resolvedScheme) === 'dark';

  if (isLoading) {
    return (
      <View style={styles.grid}>
        {Array.from({ length: 4 }).map((_, index) => (
          <View key={index} style={[styles.tile, styles.skeletonTile]}>
            <Skeleton height={72} radius={theme.radius.xl} style={styles.skeletonPhoto} />
            <Skeleton width="50%" height={12} />
          </View>
        ))}
      </View>
    );
  }

  if (!categories.length) return null;

  return (
    <View style={styles.grid}>
      {categories.map((category) => {
        const isActive = category.slug === activeSlug;

        return (
          <PressableScale
            key={category.id}
            onPress={() => onSelect(category)}
            scaleTo={0.97}
            haptic={false}
            accessibilityRole="button"
            accessibilityState={{ selected: isActive }}
            style={[styles.tile, isActive ? styles.tileActive : null]}
          >
            <View style={styles.iconWrap}>
              {category.iconUrl ? (
                <OptimizedImage uri={category.iconUrl} style={styles.icon} width={96} height={96} resizeMode="cover" />
              ) : (
                <SvgXml xml={categoryArt(category.slug, isDark)} width="100%" height="100%" />
              )}
            </View>
            <Text
              style={[
                theme.text.caption,
                styles.label,
                { color: isActive ? theme.colors.text.brand : theme.colors.text.primary },
              ]}
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              {category.name}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );
};

export default CategoryGrid;

const createStyles = (theme: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    grid: {
      flexDirection: 'row',
      paddingHorizontal: theme.layout.screenPadding,
      gap: theme.spacing.sm,
    },
    tile: {
      flex: 1,
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    skeletonTile: {
      minHeight: 104,
    },
    skeletonPhoto: {
      alignSelf: 'stretch',
    },
    tileActive: {
      opacity: 0.75,
    },
    iconWrap: {
      width: '100%',
      aspectRatio: 1,
      borderRadius: theme.radius.xl,
      overflow: 'hidden',
      backgroundColor: theme.colors.surface.brandWash,
      alignItems: 'center',
      justifyContent: 'center',
    },
    icon: {
      width: '100%',
      height: '100%',
    },
    label: {
      textAlign: 'center',
      fontWeight: '700',
      minHeight: 32,
    },
  });
