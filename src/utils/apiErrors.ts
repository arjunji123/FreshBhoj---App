/**
 * Turns any API failure (customer `ApiError` or kitchen `KitchenApiError`)
 * into text a person can act on. A `429 RATE_LIMITED` becomes a friendly
 * lockout message that says how long to wait when the server tells us.
 */
function waitPhrase(seconds: number): string {
  if (seconds < 60) return `${Math.ceil(seconds)} seconds`;
  const minutes = Math.ceil(seconds / 60);
  return minutes === 1 ? '1 minute' : `${minutes} minutes`;
}

export function friendlyApiError(error: unknown, fallback: string): string {
  const e = error as { statusCode?: number; code?: string; message?: string; payload?: any } | null;
  if (!e || typeof e !== 'object' || typeof e.statusCode !== 'number') return fallback;

  if (e.statusCode === 429 || e.code === 'RATE_LIMITED') {
    const secs = Number(e.payload?.retryAfterSeconds);
    return Number.isFinite(secs) && secs > 0
      ? `Too many attempts. For your security, please try again in ${waitPhrase(secs)}.`
      : 'Too many attempts. For your security, please wait a few minutes and try again.';
  }
  if (e.code === 'ACCOUNT_SUSPENDED') {
    const reason = typeof e.payload?.reason === 'string' ? e.payload.reason.trim() : '';
    const sup = e.payload?.support;
    const contact = [sup?.phone, sup?.email].filter((v) => typeof v === 'string' && v).join(' / ');
    return [e.message || 'This account is suspended.', reason && `Reason: ${reason}`, contact && `Contact support: ${contact}`]
      .filter(Boolean)
      .join('\n');
  }
  return e.message || fallback;
}
