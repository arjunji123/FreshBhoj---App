import React from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useThemeStore } from '@app/theme/themeStore';
import { useResponsive } from '@utils/responsive';
import { LOGO_RATIO, logoSvgs, type LogoSvgKey } from './logoSvgs';

export type LogoSize = 'sm' | 'md' | 'lg';
export type LogoVariant = 'gradient' | 'solid' | 'inverse';

interface LogoProps {
  size?: LogoSize;
  /** `gradient` = the two-tone brand logo (swaps to the white+lime version in dark mode),
   * `solid` = single brand green, `inverse` = all white for the green header / photos. */
  variant?: LogoVariant;
  /** Explicit width in dp; overrides `size`. */
  width?: number;
  style?: StyleProp<ViewStyle>;
}

// Roughly the width the old Paytone wordmark took at these font sizes (5.05em per char run).
const WIDTHS: Record<LogoSize, number> = { sm: 22 * 5.05, md: 28 * 5.05, lg: 38 * 5.05 };

/** The FreshBhoj logo (Paytone wordmark with the leaf). Vector, so it stays sharp at any size. */
const Logo: React.FC<LogoProps> = ({ size = 'md', variant = 'gradient', width, style }) => {
  const { scale } = useResponsive();
  const isDark = useThemeStore((s) => s.resolvedScheme) === 'dark';
  const w = width ?? scale(WIDTHS[size]);
  const key: LogoSvgKey =
    variant === 'inverse' ? 'white' : isDark ? 'onDark' : variant === 'solid' ? 'green' : 'color';
  return (
    <SvgXml
      xml={logoSvgs[key]}
      width={w}
      height={w / LOGO_RATIO}
      style={style}
      accessibilityLabel="FreshBhoj"
    />
  );
};

export default Logo;
