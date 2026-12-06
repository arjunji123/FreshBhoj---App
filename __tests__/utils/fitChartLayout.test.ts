import { fitChartLayout } from '../../src/features/kitchenPartner/components/FitLineChart';

describe('fitChartLayout', () => {
  it('returns a safe default spacing before the card has been measured', () => {
    expect(fitChartLayout(0, 7)).toMatchObject({ chartWidth: 0, spacing: 40 });
  });

  it('spreads the points across the measured card width minus the axis gutter', () => {
    const { chartWidth, spacing, initial, end } = fitChartLayout(324, 7);
    expect(chartWidth).toBe(300);
    // first point sits `initial` px in, last point `end` px before the right edge
    expect(initial + spacing * 6 + end).toBeCloseTo(chartWidth);
  });

  it('never packs points tighter than 24px, even on a very narrow card', () => {
    expect(fitChartLayout(150, 12).spacing).toBe(24);
  });

  it('treats a one-point series as two so it does not divide by zero', () => {
    expect(Number.isFinite(fitChartLayout(324, 1).spacing)).toBe(true);
  });
});
