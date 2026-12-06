import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Image, ImageResizeMode, ImageStyle, StyleProp, StyleSheet, View } from 'react-native';
import { Utensils } from 'lucide-react-native';
import { useTheme } from '@app/theme/useTheme';
import { imageUrl, type ImageFit } from '@utils/imageUrl';

export interface OptimizedImageProps {
  /** Remote or local URI. Null / empty renders the branded fallback straight away. */
  uri: string | null | undefined;
  style?: StyleProp<ImageStyle>;
  /** Rendered size in dp. Defaults to numeric width/height found in `style`. */
  width?: number;
  height?: number;
  fit?: ImageFit;
  resizeMode?: ImageResizeMode;
  /** Native fade-in (ms) when the bitmap is not already in memory. */
  fadeMs?: number;
  /** Hide the utensil glyph in the fallback (tiny avatars etc.). */
  hideFallbackIcon?: boolean;
  accessibilityLabel?: string;
  blurRadius?: number;
  /** Fully custom fallback (e.g. initials). Replaces the default branded tile. */
  fallback?: React.ReactNode;
}

const RETRY_DELAY_MS = 700;

/**
 * The one image component for remote pictures.
 *
 *  - Cloudinary URLs are resized to the rendered box (see `imageUrl`).
 *  - A solid brand-wash background shows instantly, so the box never looks blank.
 *  - Native fade-in (`fadeDuration`, no JS animation).
 *  - One automatic retry on error, then a branded fallback tile — never a broken box.
 *  - Null/empty URLs go straight to the same fallback.
 */
const OptimizedImage: React.FC<OptimizedImageProps> = ({
  uri,
  style,
  width,
  height,
  fit,
  resizeMode = 'cover',
  fadeMs = 180,
  hideFallbackIcon,
  accessibilityLabel,
  blurRadius,
  fallback,
}) => {
  const theme = useTheme();
  const flat = StyleSheet.flatten(style) as ImageStyle | undefined;
  const w = width ?? (typeof flat?.width === 'number' ? flat.width : undefined);
  const h = height ?? (typeof flat?.height === 'number' ? flat.height : undefined);
  const resolved = imageUrl(uri, { width: w, height: h, fit });

  // Failure bookkeeping is keyed by URL so a recycled row showing a new picture starts clean.
  const [state, setState] = useState<{ url: string; attempt: number }>({ url: resolved, attempt: 0 });
  const attempt = state.url === resolved ? state.attempt : 0; // 0 first try, 0.5 waiting, 1 retry, 2 failed
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const onError = useCallback(() => {
    if (attempt === 0) {
      setState({ url: resolved, attempt: 0.5 });
      timer.current = setTimeout(() => setState({ url: resolved, attempt: 1 }), RETRY_DELAY_MS);
    } else if (attempt === 1) {
      setState({ url: resolved, attempt: 2 });
    }
  }, [attempt, resolved]);

  const background = { backgroundColor: theme.colors.surface.brandWash };

  if (!resolved || attempt === 2) {
    if (fallback) return <>{fallback}</>;
    const size = Math.min(w ?? 64, h ?? 64);
    return (
      <View style={[style as StyleProp<any>, background, styles.center]} accessibilityLabel={accessibilityLabel}>
        {hideFallbackIcon || size < 28 ? null : (
          <Utensils size={Math.min(Math.round(size * 0.32), 44)} color={theme.colors.primary[300]} strokeWidth={1.8} />
        )}
      </View>
    );
  }

  return (
    <Image
      // The retry swaps the key so Fresco starts a fresh request instead of reusing the failed one.
      key={attempt >= 1 ? 'retry' : 'first'}
      source={{ uri: resolved }}
      style={[background, style]}
      resizeMode={resizeMode}
      fadeDuration={fadeMs}
      onError={onError}
      accessibilityLabel={accessibilityLabel}
      blurRadius={blurRadius}
    />
  );
};

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});

export default memo(OptimizedImage);
