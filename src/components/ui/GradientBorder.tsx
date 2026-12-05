import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import AppGradient from '@components/AppGradient';
import { useTheme } from '@app/theme/useTheme';
import { gradients } from '@app/theme/palette';

interface Props {
  /** Outer corner radius. The inner surface gets `radius - width`. */
  radius: number;
  width?: number;
  /** Soft green glow around the ring. */
  glow?: boolean;
  style?: StyleProp<ViewStyle>;
  innerStyle?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/** The brand ring (green -> deep green -> lime, diagonal) around a surface-coloured inner view. */
const GradientBorder = ({ radius, width = 1.5, glow = false, style, innerStyle, children }: Props) => {
  const theme = useTheme();
  return (
    <AppGradient
      colors={gradients.ring}
      direction="diagonal"
      style={[
        { borderRadius: radius, padding: width },
        glow
          ? {
              shadowColor: theme.colors.primary[500],
              shadowOpacity: 0.35,
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 0 },
              elevation: 6,
            }
          : null,
        style,
      ]}
    >
      <View
        style={[
          { borderRadius: radius - width, backgroundColor: theme.colors.surface.base, overflow: 'hidden' },
          innerStyle,
        ]}
      >
        {children}
      </View>
    </AppGradient>
  );
};

export default GradientBorder;
