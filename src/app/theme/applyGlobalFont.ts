import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { fontFamilies } from './typography';

/**
 * Global typography rules, applied once at startup:
 *  1. Body font: any Text/TextInput without its own fontFamily gets the
 *     Figtree file matching its fontWeight / fontStyle.
 *  2. Brand names: every "Bhoju" is set in Mochiy Pop One, and every "Bhoj Fit"
 *     is a two-font wordmark (solid "Bhoj" + slanted condensed "Fit"). This
 *     works on any string rendered through <Text>, including chat replies.
 * ("FreshBhoj" is rendered by the Logo component in Paytone One.)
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

/** Relative luminance of a CSS colour string, or null if we can't parse it. */
const luminance = (c: unknown): number | null => {
  if (typeof c !== 'string') return null;
  let r: number, g: number, b: number;
  const s = c.trim().toLowerCase();
  if (s === 'white') return 1;
  if (s === 'black') return 0;
  const hex = /^#([0-9a-f]{3,8})$/.exec(s);
  if (hex) {
    let h = hex[1];
    if (h.length === 3 || h.length === 4) h = h.split('').map((x) => x + x).join('');
    r = parseInt(h.slice(0, 2), 16); g = parseInt(h.slice(2, 4), 16); b = parseInt(h.slice(4, 6), 16);
  } else {
    const m = /^rgba?\(([^)]+)\)/.exec(s);
    if (!m) return null;
    [r, g, b] = m[1].split(',').map((x) => parseFloat(x));
  }
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};

const BRAND = /(Bhoj Fit|Bhoju)/g;

const brandify = (children: unknown, flat: Record<string, unknown>): unknown => {
  const one = (node: unknown, k: number): unknown => {
    if (typeof node !== 'string' || !BRAND.test(node)) { BRAND.lastIndex = 0; return node; }
    BRAND.lastIndex = 0;
    const size = typeof flat.fontSize === 'number' ? flat.fontSize : undefined;
    const lum = luminance(flat.color);
    const fitColor = lum == null ? undefined : lum > 0.6 ? '#C6F432' : '#12865F';
    return node.split(BRAND).map((part, i) => {
      const key = `${k}-${i}`;
      if (part === 'Bhoju') {
        return React.createElement(Text, { key, __brand: true, style: { fontFamily: fontFamilies.mochiyPopOne, fontWeight: 'normal' } } as any, part);
      }
      if (part === 'Bhoj Fit') {
        return React.createElement(
          Text,
          { key, __brand: true } as any,
          React.createElement(Text, { __brand: true, style: { fontFamily: fontFamilies.bhojFitBhoj, fontWeight: 'normal', fontSize: size ? size * 0.94 : undefined } } as any, 'Bhoj '),
          React.createElement(Text, { __brand: true, style: { fontFamily: fontFamilies.bhojFitFit, fontWeight: 'normal', fontStyle: 'normal', fontSize: size ? size * 1.14 : undefined, color: fitColor, letterSpacing: 0.3 } } as any, 'Fit'),
        );
      }
      return part;
    });
  };
  if (Array.isArray(children)) return children.map(one);
  return one(children, 0);
};

const fixProps = (props: any, nested = false) => {
  const { __brand, ...rest } = props;
  const clean = rest.maxFontSizeMultiplier == null ? { ...rest, maxFontSizeMultiplier: 1.2 } : rest;
  const flat = (StyleSheet.flatten(clean.style) || {}) as Record<string, unknown>;
  let next = clean;
  if (!__brand && clean.children != null) next = { ...clean, children: brandify(clean.children, flat) };
  if (flat.fontFamily) return next;
  // Nested <Text> with no weight/style of its own inherits the parent's font.
  if (nested && flat.fontWeight == null && flat.fontStyle == null) return next;
  const w = NAMES[weightOf(flat.fontWeight)];
  const italic = flat.fontStyle === 'italic';
  const family = italic ? (w === 'Regular' ? 'Figtree-Italic' : `Figtree-${w}Italic`) : `Figtree-${w}`;
  return { ...next, style: [clean.style, { fontFamily: family, fontWeight: 'normal' }] };
};

// RN's Text is a plain function component (no `.render` to patch), so we swap
// the `Text` / `TextInput` exports of 'react-native' for thin wrappers. Every
// `import { Text } from 'react-native'` resolves through these getters.
const RN = require('react-native');
const OrigText = RN.Text;
const OrigTextInput = RN.TextInput;

const AncestorContext = RN.unstable_TextAncestorContext as React.Context<boolean>;
const GlobalText = React.forwardRef<any, any>((props, ref) => {
  const nested = React.useContext(AncestorContext);
  return React.createElement(OrigText, { ...fixProps(props, nested), ref });
});
GlobalText.displayName = 'Text';

const GlobalTextInput = React.forwardRef<any, any>((props, ref) =>
  React.createElement(OrigTextInput, { ...fixProps(props), ref }));
GlobalTextInput.displayName = 'TextInput';

Object.defineProperty(RN, 'Text', { get: () => GlobalText, configurable: true });
Object.defineProperty(RN, 'TextInput', { get: () => GlobalTextInput, configurable: true });
