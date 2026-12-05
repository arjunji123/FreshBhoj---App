import React from 'react';
import { Text, TextProps } from 'react-native';
import { theme as staticTheme } from '@app/theme/index';

const BHOJU = /(Bhoju)/g;

/** Renders a string with every "Bhoju" in the Mochiy Pop One display font. */
const BrandText: React.FC<TextProps & { children: string }> = ({ children, ...rest }) => (
  <Text {...rest}>
    {children.split(BHOJU).map((part, i) =>
      part === 'Bhoju' ? (
        <Text key={i} style={{ fontFamily: staticTheme.typography.fontFamilies.mochiyPopOne, fontWeight: 'normal' }}>
          {part}
        </Text>
      ) : (
        part
      ),
    )}
  </Text>
);

export default BrandText;
