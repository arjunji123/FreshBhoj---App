import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { useTheme } from '@app/theme/useTheme';

const BHOJU = require('../../../../assets/images/bhoju.png');

/** Bhoju's face in a soft green disc - used in the header, bubbles and the home button. */
const BhojuAvatar = ({ size = 32 }: { size?: number }) => {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.disc,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: theme.colors.brand.primarySubtle },
      ]}
    >
      <Image source={BHOJU} style={{ width: size * 0.9, height: size * 0.9 }} resizeMode="contain" />
    </View>
  );
};

export default BhojuAvatar;

const styles = StyleSheet.create({
  disc: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
