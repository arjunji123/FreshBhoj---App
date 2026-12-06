export const DEFAULT_TIP_CHIPS = [10, 20, 50];
export const DEFAULT_TIP_MAX = 200;

/**
 * Turns what the customer typed into a tip in whole rupees. `error` is set when the text is not a whole number
 * between 0 and `max`; `amount` is then 0 so nothing invalid can ever be sent.
 */
export function parseTip(text: string, max: number): { amount: number; error: string | null } {
  const trimmed = text.trim();
  if (trimmed === '') return { amount: 0, error: null };
  if (!/^\d{1,4}$/.test(trimmed)) return { amount: 0, error: `Enter a whole amount between ₹0 and ₹${max}.` };
  const value = Number(trimmed);
  if (value > max) return { amount: 0, error: `The tip can be at most ₹${max}.` };
  return { amount: value, error: null };
}
