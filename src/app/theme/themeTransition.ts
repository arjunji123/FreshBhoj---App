import { create } from 'zustand';
import { commitThemeMode } from './commitThemeMode';
import { resolveScheme, useThemeStore, type ResolvedScheme, type ThemeMode } from './themeStore';

interface TransitionState {
  active: boolean;
  mode: ThemeMode;
  to: ResolvedScheme;
  /** Where the wave starts (window coordinates) — usually the switch that was tapped. */
  x: number;
  y: number;
}

export const useThemeTransition = create<TransitionState>(() => ({
  active: false,
  mode: 'system',
  to: 'light',
  x: 0,
  y: 0,
}));

/**
 * Change the theme with the animated wave (`ThemeTransitionOverlay`): a circle of the new theme's
 * colour grows from `origin`, the palette flips underneath it, then it fades away. When the visible
 * scheme would not change (e.g. System -> Dark while already dark) it just commits.
 */
export function switchThemeAnimated(mode: ThemeMode, origin?: { x: number; y: number }) {
  const current = useThemeStore.getState().resolvedScheme;
  const next = resolveScheme(mode);
  if (next === current || useThemeTransition.getState().active) {
    commitThemeMode(mode);
    return;
  }
  useThemeTransition.setState({ active: true, mode, to: next, x: origin?.x ?? 0, y: origin?.y ?? 0 });
}
