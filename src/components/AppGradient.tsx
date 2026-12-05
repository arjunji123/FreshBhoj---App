import React from 'react';
import { StyleSheet, ViewStyle, StyleProp } from 'react-native';
import BrandGlow from './BrandGlow';
import LinearGradient, { LinearGradientProps } from 'react-native-linear-gradient';
import { theme as staticTheme } from '@app/theme/index';

type GradientDirection = 'vertical' | 'horizontal' | 'diagonal';

interface AppGradientProps extends Omit<LinearGradientProps, 'colors'> {
  colors?: string[];
  direction?: GradientDirection;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Add the website hero's minty corner glow. On by default for the brand gradient. */
  glow?: boolean;
}

// Default Colors of the gradient (can be overriden by props)
const DEFAULT_COLORS = staticTheme.colors.defaultColor;

const AppGradient: React.FC<AppGradientProps> = ({ children, style, colors = DEFAULT_COLORS, direction = 'diagonal', glow, ...props }) => {

  // Handlers
  const getCoordinates = (dir: GradientDirection): { start: { x: number; y: number }; end: { x: number; y: number } } => {
    switch (dir) {
      case 'horizontal':
        return { start: { x: 0, y: 0 }, end: { x: 1, y: 0 } };
      case 'diagonal':
        return { start: { x: 0, y: 0 }, end: { x: 1, y: 1 } };
      case 'vertical':
      default:
        return { start: { x: 0, y: 0 }, end: { x: 0, y: 1 } };
    }
  };

  const { start, end } = getCoordinates(direction);
  const showGlow = glow ?? colors[0] === staticTheme.colors.gradients.brand[0];
  const radius = (StyleSheet.flatten(style) as ViewStyle | undefined)?.borderRadius;

  return (
    <LinearGradient
      colors={colors}
      start={start}
      end={end}
      style={style}
      {...props}
    >
      {showGlow ? <BrandGlow radius={typeof radius === 'number' ? radius : 0} /> : null}
      {children}
    </LinearGradient>
  );
};

export default AppGradient;