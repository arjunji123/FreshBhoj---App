import React from 'react';
import { Text, TextProps } from 'react-native';
import { useTheme } from '@app/theme/useTheme';

/** Brand names ("Bhoju", "Bhoj Fit") get their display fonts automatically via
 * applyGlobalFont. The default colour follows the theme so it stays readable in dark mode;
 * pass your own `color` in `style` to override. */
const BrandText: React.FC<TextProps & { children: string }> = ({ children, style, ...rest }) => {
  const theme = useTheme();
  return (
    <Text {...rest} style={[{ color: theme.colors.text.primary }, style]}>
      {children}
    </Text>
  );
};

export default BrandText;
