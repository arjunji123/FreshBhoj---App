/** Same pattern the backend enforces (kitchen-profile.dto.ts): 2-digit state, 5 letters, 4 digits, letter, entity, Z, check char. */
export const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

/** Keeps only what a GSTIN can contain, uppercased and capped at 15 characters. */
export const cleanGstin = (value: string) => value.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 15);

/** null = fine (a GSTIN is optional); otherwise the message to show. */
export function gstinError(value: string): string | null {
  return value === '' || GSTIN_RE.test(value) ? null : 'Enter a valid 15-character GSTIN, or leave it empty.';
}
