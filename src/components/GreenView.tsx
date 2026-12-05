import React from 'react';
import { View, ViewProps } from 'react-native';
import BrandFill from './BrandFill';

/** A View filled with the website-hero green (gradient + minty glow). Drop-in for a View that used to be a flat green. */
const GreenView = React.forwardRef<View, ViewProps>(({ style, children, ...rest }, ref) => (
  <View ref={ref} {...rest} style={[style, { overflow: 'hidden' }]}>
    <BrandFill />
    {children}
  </View>
));
GreenView.displayName = 'GreenView';

export default GreenView;
