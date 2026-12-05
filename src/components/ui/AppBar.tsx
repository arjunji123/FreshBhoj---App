import React, { useMemo } from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PressableScale from '@animations/PressableScale';
import { useTheme } from "@app/theme/useTheme";

export interface AppBarProps {
  title?: string;
  subtitle?: string;
  onBack?: () => void;
  /** Actions rendered on the right, usually icon buttons. */
  right?: React.ReactNode;
  /** Transparent sits over a hero image; `surface` is the default white bar. */
  variant?: 'surface' | 'transparent';
  centerTitle?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Standard top bar. Handles the safe-area inset so screens never do it twice. */
const AppBar: React.FC<AppBarProps> = ({
  title,
  subtitle,
  onBack,
  right,
  variant = 'surface',
  centerTitle = false,
  style,
}) => {
    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const isTransparent = variant === 'transparent';

  return (
    <View
      style={[
        styles.container,
        { paddingTop: insets.top + theme.spacing.sm },
        isTransparent ? styles.transparent : styles.surface,
        style,
      ]}
    >
      <View style={styles.row}>
        <View style={onBack ? styles.sideBack : styles.side}>
          {onBack ? (
            <PressableScale
              onPress={onBack}
              haptic={false}
              scaleTo={0.92}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              hitSlop={theme.layout.hitSlop}
              style={[styles.iconButton, isTransparent ? styles.iconButtonFloating : null]}
            >
              <ChevronLeft size={26} color={theme.colors.text.primary} strokeWidth={2.4} />
            </PressableScale>
          ) : null}
        </View>

        <View style={[styles.titleWrap, centerTitle ? styles.titleCenter : styles.titleLeft]}>
          {title ? (
            <Text style={[theme.text.h3, styles.title]} numberOfLines={1}>
              {title}
            </Text>
          ) : null}
          {subtitle ? (
            <Text
              style={[theme.text.caption, { color: theme.colors.text.secondary }]}
              numberOfLines={1}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>

        <View style={[styles.side, styles.sideRight]}>{right}</View>
      </View>
    </View>
  );
};

/** Circular icon button matching the app bar's back button. */
export const AppBarAction: React.FC<{
  children: React.ReactNode;
  onPress?: () => void;
  floating?: boolean;
  accessibilityLabel?: string;
}> = ({ children, onPress, floating = false, accessibilityLabel }) => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <PressableScale
      onPress={onPress}
      haptic={false}
      scaleTo={0.92}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={theme.layout.hitSlop}
      style={[styles.actionButton, floating ? styles.iconButtonFloating : null]}
    >
      {children}
    </PressableScale>
  );
};

export default AppBar;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  container: {
    paddingBottom: theme.spacing.md,
    paddingHorizontal: theme.layout.screenPadding,
  },
  surface: {
    backgroundColor: theme.colors.surface.base,
  },
  transparent: {
    backgroundColor: 'transparent',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
  },
  sideBack: {
    width: 34,
    justifyContent: 'center',
  },
  side: {
    minWidth: 8,
    justifyContent: 'center',
  },
  sideRight: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  title: {
    color: theme.colors.text.primary,
  },
  titleWrap: {
    flex: 1,
  },
  titleCenter: {
    alignItems: 'center',
  },
  titleLeft: {
    alignItems: 'flex-start',
    paddingLeft: 2,
  },
  // Back chevron: no border or fill, just a small touch target.
  iconButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -6,
  },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.surface.brandWash,
  },
  iconButtonFloating: {
    backgroundColor: theme.colors.surface.base,
    ...theme.elevation.sm,
  },
});
