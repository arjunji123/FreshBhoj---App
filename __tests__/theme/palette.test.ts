import * as light from '@app/theme/palette';
import * as dark from '@app/theme/darkPalette';
import { colors } from '@app/theme/colors';
import { darkColors } from '@app/theme/darkColors';

function keyShape(v: any): any {
  if (v === null || typeof v !== 'object') return typeof v;
  if (Array.isArray(v)) return v.map(keyShape);
  return Object.fromEntries(Object.keys(v).sort().map((k) => [k, keyShape(v[k])]));
}

function hexes(v: any, out: string[] = []): string[] {
  if (typeof v === 'string') (v.match(/#[0-9a-fA-F]{6}\b/g) ?? []).forEach((h) => out.push(h));
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => hexes(x, out));
  return out;
}

function hsl(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s, l };
}

describe('theme tokens', () => {
  it('dark palette exports the same scales as light', () => {
    expect(Object.keys(dark).sort()).toEqual(expect.arrayContaining(['primary', 'accent', 'neutral', 'amber', 'foodType', 'semantic', 'overlay', 'gradients']));
    for (const k of ['primary', 'accent', 'neutral', 'amber', 'foodType', 'semantic', 'overlay', 'gradients'] as const) {
      expect(keyShape((dark as any)[k])).toEqual(keyShape((light as any)[k]));
    }
  });

  it('colors and darkColors have identical key shape (so theme.colors.x.y never breaks in one mode)', () => {
    expect(keyShape(darkColors)).toEqual(keyShape(colors));
  });

  it('neutral ramp inverts in dark mode (page bg dark, text light)', () => {
    expect(hsl(dark.neutral[0]).l).toBeLessThan(0.2);
    expect(hsl(dark.neutral[900]).l).toBeGreaterThan(0.85);
    expect(hsl(light.neutral[0]).l).toBe(1);
    expect(hsl(light.neutral[900]).l).toBeLessThan(0.2);
  });

  it('primary CTA is the green brand (#12865F) in both modes', () => {
    expect(light.primary[600].toUpperCase()).toBe('#12865F');
    expect(dark.primary[600].toUpperCase()).toBe('#12865F');
  });

  it('brand scales are green-hued (no teal drift, no orange)', () => {
    for (const scale of [light.primary, light.accent]) {
      Object.values(scale).forEach((h) => {
        const { h: hue, s } = hsl(h as string);
        if (s > 0.15) {
          expect(hue).toBeGreaterThan(125);
          expect(hue).toBeLessThan(170);
        }
      });
    }
  });

  it('no orange anywhere in the token files (brand rejected orange; marigold amber is the only warm accent)', () => {
    // The regulated food-type EGG indicator (#F59E0B) is intentionally amber-orange.
    const all = [...hexes(light), ...hexes(dark), ...hexes(colors), ...hexes(darkColors)].filter((h) => h.toUpperCase() !== light.foodType.EGG.toUpperCase());
    const orange = all.filter((h) => {
      const { h: hue, s, l } = hsl(h);
      return hue >= 14 && hue <= 38 && s > 0.6 && l > 0.25 && l < 0.75;
    });
    expect(orange).toEqual([]);
  });
});
