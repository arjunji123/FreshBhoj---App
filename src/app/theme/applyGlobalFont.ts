import { StyleSheet, Text, TextInput } from 'react-native';

/**
 * One body font for the whole app (Figtree). Any Text/TextInput that doesn't
 * name its own fontFamily gets the Figtree file matching its fontWeight /
 * fontStyle, so plain `fontWeight: '700'` styles are handled everywhere.
 * Display fonts (FreshBhoj = Paytone One, Bhoju = Mochiy Pop One) set their
 * own fontFamily and are left alone.
 */
const NAMES: Record<number, string> = {
  300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold',
};

const weightOf = (w: unknown): number => {
  if (w === 'bold') return 700;
  if (w === 'normal' || w == null) return 400;
  const n = Number(w);
  if (!Number.isFinite(n)) return 400;
  if (n <= 300) return 300;
  return Math.min(800, Math.round(n / 100) * 100);
};

const patch = (Component: unknown) => {
  const C = Component as { render?: (props: any, ref: any) => unknown };
  const orig = C.render;
  if (typeof orig !== 'function') return;
  C.render = function (props: any, ref: any) {
    const flat = (StyleSheet.flatten(props.style) || {}) as Record<string, unknown>;
    if (flat.fontFamily) return orig.call(this, props, ref);
    const w = NAMES[weightOf(flat.fontWeight)];
    const italic = flat.fontStyle === 'italic';
    const family = italic ? (w === 'Regular' ? 'Figtree-Italic' : `Figtree-${w}Italic`) : `Figtree-${w}`;
    return orig.call(this, { ...props, style: [props.style, { fontFamily: family, fontWeight: 'normal' }] }, ref);
  };
};

patch(Text);
patch(TextInput);
