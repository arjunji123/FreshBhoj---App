import React from 'react';
import { Image, StyleSheet, View } from 'react-native';

const BHOJU = require('../../../../assets/images/bhoju.png');

/** Bhoju, the 3D character. Shown as-is (no disc, no crop) wherever Bhoju appears. */
const BhojuAvatar = ({ size = 32 }: { size?: number }) => (
  <View style={[styles.box, { width: size, height: size }]}>
    <Image source={BHOJU} style={{ width: size, height: size }} resizeMode="contain" />
  </View>
);

export default BhojuAvatar;

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
});
