import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

let uid = 0;

/**
 * The soft, minty-white bloom in the corner of the website hero (#5EE6D0 @ ~35%,
 * top-left). Drop it inside any green surface to get the same lit-from-a-corner
 * look. Non-interactive; clipped to the parent's rounded corners.
 */
const BrandGlow: React.FC<{ radius?: number; strength?: number; style?: StyleProp<ViewStyle> }> = ({
  radius = 0,
  strength = 0.5,
  style,
}) => {
  const id = React.useRef(`bg${uid++}`).current;
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }, style]}
    >
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id={id} cx="0%" cy="0%" rx="85%" ry="95%" fx="0%" fy="0%" gradientUnits="objectBoundingBox">
            <Stop offset="0" stopColor="#5EE6D0" stopOpacity={strength} />
            <Stop offset="0.55" stopColor="#5EE6D0" stopOpacity={strength * 0.35} />
            <Stop offset="1" stopColor="#5EE6D0" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
};

export default BrandGlow;
