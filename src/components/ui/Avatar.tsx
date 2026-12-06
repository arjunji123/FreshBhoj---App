import React, { useMemo } from 'react';
import OptimizedImage from '@components/OptimizedImage';
import { ImageStyle, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { getInitials } from '@utils/format';
import { useTheme } from "@app/theme/useTheme";

interface AvatarProps {
  uri?: string | null;
  name?: string | null;
  size?: number;
  style?: StyleProp<ViewStyle | ImageStyle>;
}

/** Profile picture with an initials fallback — never an empty grey circle. */
const Avatar: React.FC<AvatarProps> = ({ uri, name, size = 44, style }) => {
    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
  const dimension = { width: size, height: size, borderRadius: size / 2 };

  if (uri) {
    return <OptimizedImage uri={uri} style={[dimension, styles.image, style as StyleProp<ImageStyle>]} />;
  }

  return (
    <View style={[dimension, styles.fallback, style as StyleProp<ViewStyle>]}>
      <Text
        style={[theme.text.label, styles.initials, { fontSize: size * 0.36, lineHeight: size * 0.48 }]}
        numberOfLines={1}
        maxFontSizeMultiplier={1}
      >
        {getInitials(name)}
      </Text>
    </View>
  );
};

export default Avatar;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  image: {
    backgroundColor: theme.colors.neutral[100],
  },
  fallback: {
    backgroundColor: theme.colors.surface.brandWash,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    color: theme.colors.text.brand,
    textAlign: 'center',
    includeFontPadding: false,
  },
});
