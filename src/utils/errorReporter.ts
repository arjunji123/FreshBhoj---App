/**
 * Tiny JS crash reporter (no native linking: @sentry/react-native needs native modules, which we cannot add here).
 * Catches uncaught JS errors via React Native's global handler and POSTs a scrubbed report to
 * `POST /telemetry/client-error`, which relays it to Sentry only when the backend has a SENTRY_DSN. The backend
 * answers `{enabled:false}` otherwise and the app then stops sending for the rest of the session.
 *
 * Privacy: no auth header, no user id, no phone/OTP/token text (scrubbed here AND on the server), capped lengths,
 * at most 5 reports per session and identical errors are sent once.
 */
import { Platform } from 'react-native';
import { APP_VERSION } from './appInfo';

export type ErrorSource = 'app-user' | 'app-kitchen';
type Kind = 'js' | 'promise' | 'render' | 'native';

const MAX_REPORTS = 5;
let source: ErrorSource = 'app-user';
let sent = 0;
let disabled = false;
const seen = new Set<string>();
let endpoint: string | null = null;

export function setErrorReporterSource(next: ErrorSource): void {
  source = next;
}

const JWT = /eyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]*/g;
const BEARER = /\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi;
const KV = /("?\b(?:otp|code|pin|password|token|secret|authorization|refreshToken|accessToken)\b"?\s*[:=]\s*)("?)[^\s",&}]+/gi;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const PHONE = /(?<![\w.])(?:\+?91[\s-]?)?[6-9]\d{9}(?!\w)/g;

export function scrubText(s: string): string {
  return s
    .replace(JWT, '[token]')
    .replace(BEARER, 'Bearer [token]')
    .replace(KV, '$1$2[redacted]')
    .replace(EMAIL, '[email]')
    .replace(PHONE, '[phone]');
}

/** Test seam + lazy so the module can be imported before the API client is configured. */
export function configureErrorReporter(url: string): void {
  endpoint = url;
}

export async function reportError(error: unknown, opts: { kind?: Kind; fatal?: boolean; screen?: string } = {}): Promise<boolean> {
  try {
    if (disabled || !endpoint || sent >= MAX_REPORTS) return false;
    const err = error instanceof Error ? error : new Error(String(error));
    const message = scrubText(String(err.message || err.name || 'Error')).slice(0, 300);
    const key = `${err.name}:${message}`;
    if (seen.has(key)) return false;
    seen.add(key);
    sent += 1;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        source,
        message,
        stack: err.stack ? scrubText(err.stack).slice(0, 6000) : undefined,
        appVersion: APP_VERSION.slice(0, 40) || undefined,
        platform: Platform.OS,
        kind: opts.kind ?? 'js',
        fatal: opts.fatal ?? false,
        screen: opts.screen ? scrubText(opts.screen).slice(0, 200) : undefined,
      }),
    });
    const json = await res.json().catch(() => null);
    if (json?.data?.enabled === false) disabled = true;
    return res.ok;
  } catch {
    return false; // reporting must never throw or crash the app
  }
}

/** Install once at startup (index.js). Chains the previous global handler so RedBox / native crash behaviour is kept. */
export function installErrorReporter(baseUrl: string): void {
  configureErrorReporter(`${baseUrl.replace(/\/$/, '')}/telemetry/client-error`);
  const g = globalThis as unknown as {
    ErrorUtils?: {
      getGlobalHandler?: () => (e: unknown, fatal?: boolean) => void;
      setGlobalHandler?: (h: (e: unknown, fatal?: boolean) => void) => void;
    };
  };
  const utils = g.ErrorUtils;
  if (!utils?.setGlobalHandler) return;
  const previous = utils.getGlobalHandler?.();
  utils.setGlobalHandler((e, fatal) => {
    void reportError(e, { kind: 'js', fatal: !!fatal });
    previous?.(e, fatal);
  });
}

/** Test helper. */
export function __resetErrorReporterForTests(): void {
  sent = 0;
  disabled = false;
  seen.clear();
  endpoint = null;
  source = 'app-user';
}
