import React from 'react';
import { StyleSheet } from 'react-native';
import AppGradient from './AppGradient';
import { useTheme } from '@app/theme/useTheme';

/**
 * Fills its (overflow-hidden, rounded) parent with the website-hero green:
 * the brand gradient plus the minty corner glow. Use it as the FIRST child of
 * any button / tab / chip that used to be a flat green.
 */
const BrandFill: React.FC = () => {
  const theme = useTheme();
  return (
    <AppGradient
      colors={theme.colors.gradients.brand}
      locations={theme.colors.gradients.brandLocations}
      direction="diagonal"
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
    />
  );
};

export default BrandFill;
