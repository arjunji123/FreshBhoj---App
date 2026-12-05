import React, { useEffect, useMemo, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PressableScale from '@animations/PressableScale';
import { MINI_CART_BAR_CLEARANCE } from '@components/MiniCartBar';
import { useTabBarFootprint } from '@app/navigation/private/tabBarVisibility';
import type { PrivateNavigation } from '@app/navigation/navigation.types';
import { useTheme } from '@app/theme/useTheme';
import { useCart } from '@features/cart/hooks/useCart';
import GradientBorder from '@components/ui/GradientBorder';
import BhojuAvatar from './BhojuAvatar';

const SIZE = 46;

/** Floating Bhoju button for Home. Sits above the tab bar and, when the cart has items, above the mini cart bar. */
const BhojuFab = ({ extraBottom = 0 }: { extraBottom?: number }) => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<PrivateNavigation>();
  const tabBarFootprint = useTabBarFootprint();
  const insets = useSafeAreaInsets();
  const { data: cart } = useCart();
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  if (keyboardOpen) return null;

  const cartVisible = Boolean(cart && !cart.isEmpty);
  const bottom = tabBarFootprint + theme.spacing.md + (cartVisible ? MINI_CART_BAR_CLEARANCE - theme.spacing.lg : 0) + extraBottom;

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom, right: Math.max(insets.right, 0) + theme.layout.screenPadding }]}>
      <PressableScale
        onPress={() => navigation.navigate('BhojuChat')}
        accessibilityRole="button"
        accessibilityLabel="Ask Bhoju, your food buddy"
        style={styles.button}
      >
        <GradientBorder radius={SIZE / 2} width={2} style={{ width: SIZE, height: SIZE }} innerStyle={styles.inner}>
          <BhojuAvatar size={SIZE - 10} />
        </GradientBorder>
      </PressableScale>
    </View>
  );
};

export default BhojuFab;

const createStyles = (theme: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    wrap: { position: 'absolute' },
    button: {
      width: SIZE,
      height: SIZE,
      borderRadius: SIZE / 2,
      shadowColor: theme.colors.primary[900],
      shadowOpacity: 0.22,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
      elevation: 6,
    },
    inner: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  });
