import React from 'react';
import { StyleProp, Text, TextStyle } from 'react-native';
import { theme as staticTheme } from '@app/theme/index';
import { useThemeStore } from '@app/theme/themeStore';
import GradientText from './GradientText';
import { useResponsive } from '@utils/responsive';

export type LogoSize = 'sm' | 'md' | 'lg';
export type LogoVariant = 'gradient' | 'solid' | 'inverse';

interface LogoProps {
  size?: LogoSize;
  /** `gradient` (brand red, for light backgrounds) is the default; `inverse`
   * is plain white for use over the brand-red header/gradient surfaces. */
  variant?: LogoVariant;
  style?: StyleProp<TextStyle>;
}

const SIZES: Record<LogoSize, number> = { sm: 22, md: 28, lg: 38 };

/** The FreshBhoj wordmark — the same Paytone One text wordmark (no image logo). Size is per-placement
 * (`sm`/`md`/`lg`) and scaled to the device width. */
const Logo: React.FC<LogoProps> = ({ size = 'md', variant = 'gradient', style }) => {
  const { scale } = useResponsive();
  const isDark = useThemeStore((s) => s.resolvedScheme) === 'dark';
  const textStyle: TextStyle = {
    fontFamily: staticTheme.typography.fontFamilies.paytoneOne,
    fontSize: scale(SIZES[size]),
    letterSpacing: 0.3,
  };

  if (variant === 'gradient') {
    return (
      <GradientText
        colors={
          isDark
            ? [staticTheme.colors.primary[300], staticTheme.colors.primary[400], staticTheme.colors.primary[500]]
            : staticTheme.colors.gradients.brand
        }
        direction="diagonal"
        style={[textStyle, style]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.5}
        maxFontSizeMultiplier={1}
      >
        FreshBhoj
      </GradientText>
    );
  }

  return (
    <Text
      style={[
        textStyle,
        { color: variant === 'inverse' ? staticTheme.colors.palette.white : isDark ? staticTheme.colors.primary[400] : staticTheme.colors.primary[600] },
        style,
      ]}
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.5}
      maxFontSizeMultiplier={1}
    >
      FreshBhoj
    </Text>
  );
};

export default Logo;
