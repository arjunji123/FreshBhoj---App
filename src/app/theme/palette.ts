/**
 * FreshBhoj colour scales — the single source of truth for every colour in the app.
 *
 * Brand: a light-green → emerald → deep-forest gradient (#34C98A → #12865F → #0C4A38),
 * shared with the website. `primary[600]` (#12865F) is the CTA fill — it keeps
 * white text at WCAG AA. Marigold (`amber`) is the single warm accent.
 *
 * Rule for every screen built after this file: reference a token here.
 * No new hex literals in feature code.
 */

/** Green — brand primary. Logo, CTAs, active states, gradients. */
export const primary = {
  50: '#EEFBF4',
  100: '#D5F5E4',
  200: '#AAEACB',
  300: '#72DAAA',
  400: '#2BBE82', // brand gradient stop 1 — same as the website hero's top stop
  500: '#17A672',
  600: '#12865F', // primary CTA fill (white text passes AA)
  700: '#0F6F50',
  800: '#0D5C43',
  900: '#0C4A38', // brand gradient stop 3
} as const;

/** Emerald — health, nutrition, "verified kitchen", success. Never a CTA colour. */
export const accent = {
  50: '#EEFBF4',
  100: '#D5F5E4',
  200: '#AAEACB',
  300: '#72DAAA',
  400: '#34C98A',
  500: '#17A672',
  600: '#12865F', // verified badge, healthy tags
  700: '#0F6F50',
  800: '#0D5C43',
  900: '#0C4A38',
} as const;

/** Teal-tinted ink ramp for text, borders and surfaces. */
export const neutral = {
  0: '#FFFFFF',
  50: '#F3F8F8',
  100: '#E9F1F1',
  200: '#DCE6E7',
  300: '#C3D1D3',
  400: '#8FA69F',
  500: '#5F776F',
  600: '#475D56',
  700: '#2F4640',
  800: '#1C312A',
  900: '#0D1E19',
} as const;

/** Marigold for offers, ratings and "bestseller" flags. */
export const amber = {
  50: '#FFF8E1',
  100: '#FFEFB3',
  300: '#FFD866',
  500: '#FFC21A', // marigold accent
  600: '#E6A700',
  700: '#8A5E00',
} as const;

/**
 * Indian food-app convention for the veg/non-veg square indicator.
 * These are regulated visual signals — do not restyle them per screen.
 */
export const foodType = {
  VEG: '#0F8A3D',
  VEGAN: '#16A34A',
  EGG: '#F59E0B',
  NON_VEG: '#C0392B',
} as const;

/** Semantic states. */
export const semantic = {
  success: accent[600],
  successBg: accent[50],
  warning: amber[500],
  warningBg: amber[50],
  error: '#DC2626',
  errorBg: '#FEF2F2',
  info: '#1E7BD8',
  infoBg: '#EAF3FD',
} as const;

/** Overlays and scrims, mostly for image treatments. */
export const overlay = {
  scrim: 'rgba(13, 30, 25, 0.55)',
  scrimSoft: 'rgba(13, 30, 25, 0.28)',
  /** Bottom-up fade that keeps text legible over a food photo. */
  imageFade: ['rgba(13, 30, 25,0)', 'rgba(13, 30, 25,0.78)'] as [string, string],
  glass: 'rgba(255, 255, 255, 0.2)',
  glassStrong: 'rgba(255, 255, 255, 0.35)',
  primaryWash: 'rgba(18, 134, 95, 0.07)',
  primaryBorder: 'rgba(18, 134, 95, 0.22)',
  accentWash: 'rgba(15, 157, 107, 0.09)',
} as const;

/** Named gradients. Every gradient in the app comes from here. */
export const gradients = {
  /** The brand gradient — splash, headers, primary CTAs. */
  brand: [primary[400], primary[600], primary[900]] as string[],
  brandLocations: [0, 0.42, 1] as [number, number, number],
  /** Flatter two-stop version for small surfaces (chips, pills, icons). */
  brandSoft: [primary[400], primary[600]] as string[],
  /** Border ring used on chat chips, search and the mic. Same stops as the website's Bhoju chips. */
  ring: ['#34C98A', '#12865F', '#C6F432'] as string[],
  /** Tinted background wash for hero/highlight sections. */
  blush: [primary[50], neutral[0]] as string[],
  accent: [accent[400], accent[600]] as string[],
  /** Dark fade for text over photography. */
  imageScrim: overlay.imageFade as unknown as string[],
} as const;
