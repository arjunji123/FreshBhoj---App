import React from 'react';
import { Text, TextProps } from 'react-native';

/** Brand names ("Bhoju", "Bhoj Fit") get their display fonts automatically via
 * applyGlobalFont, so this is just a plain Text kept for existing call sites. */
const BrandText: React.FC<TextProps & { children: string }> = ({ children, ...rest }) => (
  <Text {...rest}>{children}</Text>
);

export default BrandText;
