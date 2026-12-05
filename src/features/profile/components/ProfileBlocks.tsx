import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@components/ui';
import PressableScale from '@animations/PressableScale';
import { useTheme } from '@app/theme/useTheme';
import { useThemeStore } from '@app/theme/themeStore';
import { ChevronRightIcon, IconProps } from '@components/icons';

type Theme = ReturnType<typeof useTheme>;
type IconComponent = React.ComponentType<IconProps>;
export type Tone = 'brand' | 'marigold' | 'danger';

/** Resolves the badge background, icon stroke and icon fill for a tone. */
export const useTone = (tone: Tone) => {
  const theme = useTheme();
  const isDark = useThemeStore((st) => st.resolvedScheme) === 'dark';
  return useMemo(() => {
    let base;
    if (tone === 'marigold') {
      base = {
        bg: `${theme.colors.amber[500]}29`,
        ink: theme.colors.amber[500],
        tint: `${theme.colors.amber[500]}55`,
      };
    } else if (tone === 'danger') {
      base = {
        bg: `${theme.colors.state.error}1A`,
        ink: theme.colors.state.error,
        tint: `${theme.colors.state.error}33`,
      };
    } else {
      base = {
        bg: theme.colors.brand.primarySubtle,
        ink: theme.colors.text.brand,
        tint: theme.colors.brand.primarySubtle,
      };
    }
    // On the dark surface the icon's own fill layer stacks on top of the tinted badge and shows up as a
    // second, blotchy shape. Drop it there so the icon reads as a clean line icon on its badge.
    return isDark ? { ...base, tint: 'transparent' } : base;
  }, [theme, tone, isDark]);
};

/** Icon sitting in a soft tinted rounded square. */
export const IconBadge: React.FC<{ icon: IconComponent; tone?: Tone; size?: number }> = ({
  icon: Icon,
  tone = 'brand',
  size = 40,
}) => {
  const t = useTone(tone);
  const box = useMemo(
    () => ({ width: size, height: size, borderRadius: size * 0.32, backgroundColor: t.bg }),
    [size, t.bg],
  );
  return (
    <View style={[styles.badge, box]}>
      <Icon size={size * 0.58} color={t.ink} tint={t.tint} />
    </View>
  );
};

interface RowProps {
  icon: IconComponent;
  title: string;
  subtitle?: string;
  tone?: Tone;
  showChevron?: boolean;
  /** Replaces the chevron (e.g. a Switch). */
  right?: React.ReactNode;
  onPress: () => void;
}

/** One settings row: badge, title, subtitle, chevron. */
export const SettingsRow: React.FC<RowProps> = ({ icon, title, subtitle, tone = 'brand', showChevron = true, right, onPress }) => {
  const theme = useTheme();
  const s = useMemo(() => createStyles(theme), [theme]);
  return (
    <PressableScale onPress={onPress} haptic={false} scaleTo={0.985} accessibilityRole="button" style={s.row}>
      <IconBadge icon={icon} tone={tone} />
      <View style={s.rowText}>
        <Text
          style={[theme.text.h4, tone === 'danger' ? s.danger : s.title]}
          numberOfLines={1}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text style={[theme.text.bodySmall, s.subtitle]} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ?? (showChevron ? <ChevronRightIcon size={20} color={theme.colors.text.tertiary} /> : null)}
    </PressableScale>
  );
};

/** Compact balance tile (Wallet / Coins). */
export const BalanceTile: React.FC<{
  icon: IconComponent;
  tone: Tone;
  label: string;
  value: string;
  onPress: () => void;
}> = ({ icon, tone, label, value, onPress }) => {
  const theme = useTheme();
  const s = useMemo(() => createStyles(theme), [theme]);
  return (
    <PressableScale onPress={onPress} haptic={false} scaleTo={0.97} accessibilityRole="button" style={[s.tile, theme.elevation.xs]}>
      <IconBadge icon={icon} tone={tone} size={38} />
      <View style={s.tileText}>
        <Text style={[theme.text.caption, s.subtitle]} numberOfLines={1}>{label}</Text>
        <Text style={[theme.text.h3, s.title]} numberOfLines={1}>{value}</Text>
      </View>
    </PressableScale>
  );
};

/** Quick-action tile for the 2x2 grid. */
export const QuickAction: React.FC<{
  icon: IconComponent;
  label: string;
  count?: number;
  onPress: () => void;
}> = ({ icon, label, count, onPress }) => {
  const theme = useTheme();
  const s = useMemo(() => createStyles(theme), [theme]);
  return (
    <PressableScale onPress={onPress} haptic={false} scaleTo={0.96} accessibilityRole="button" style={[s.action, theme.elevation.xs]}>
      <View>
        <IconBadge icon={icon} size={38} />
        {count !== undefined && count > 0 ? (
          <View style={s.countBubble}>
            <Text style={s.countText}>{count > 99 ? '99+' : count}</Text>
          </View>
        ) : null}
      </View>
      <Text style={[theme.text.caption, s.actionLabel]} numberOfLines={1}>{label}</Text>
    </PressableScale>
  );
};

/** Glass stat chip on the hero gradient. */
export const GlassStat: React.FC<{ value: number; label: string }> = ({ value, label }) => {
  const theme = useTheme();
  const s = useMemo(() => createStyles(theme), [theme]);
  return (
    <View style={s.glass}>
      <Text style={[theme.text.h3, s.glassValue]}>{value}</Text>
      <Text style={[theme.text.caption, s.glassLabel]}>{label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: { alignItems: 'center', justifyContent: 'center' },
});

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
    },
    rowText: { flex: 1 },
    title: { color: theme.colors.text.primary },
    danger: { color: theme.colors.state.error },
    subtitle: { color: theme.colors.text.secondary, marginTop: 1 },
    tile: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
      padding: theme.spacing.md,
      borderRadius: theme.radius.card,
      backgroundColor: theme.colors.surface.raised,
    },
    tileText: { flex: 1 },
    // Four compact tiles side by side: icon, a small count bubble, and the label underneath.
    action: {
      flex: 1,
      alignItems: 'center',
      gap: 6,
      paddingVertical: theme.spacing.md,
      paddingHorizontal: 4,
      borderRadius: theme.radius.card,
      backgroundColor: theme.colors.surface.raised,
    },
    actionLabel: { color: theme.colors.text.primary, fontWeight: '600' },
    // A true circle for 1-2 digits (wider pill only for "99+"); the text is centred on its own line box.
    countBubble: {
      position: 'absolute',
      top: -7,
      right: -9,
      minWidth: 20,
      height: 20,
      paddingHorizontal: 3,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.primary[600],
      borderWidth: 2,
      borderColor: theme.colors.surface.raised,
    },
    countText: {
      color: '#FFFFFF',
      fontSize: 10,
      lineHeight: 12,
      fontWeight: '700',
      textAlign: 'center',
      includeFontPadding: false,
    },
    glass: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: theme.spacing.md,
      borderRadius: theme.radius.xl,
      backgroundColor: 'rgba(255,255,255,0.16)',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.22)',
    },
    glassValue: { color: theme.colors.palette.white },
    glassLabel: { color: 'rgba(255,255,255,0.82)', marginTop: 1 },
  });
