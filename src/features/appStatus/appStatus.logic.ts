import type { AppStatus, PlatformVersionInfo } from '@api/endpoints/appStatus.api';

/** Compare dotted numeric versions ("1.10.2" > "1.9"). Missing parts count as 0. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d < 0 ? -1 : 1;
  }
  return 0;
}

export type GateState =
  | { kind: 'ok' }
  | { kind: 'maintenance'; message: string; endsAt: string | null }
  | { kind: 'update-required'; storeUrl: string | null; latestVersion: string | null }
  | { kind: 'update-available'; storeUrl: string | null; latestVersion: string };

/**
 * What the app should show. Priority: maintenance, then a blocking update (older than the minimum, or older than
 * latest when the owner chose FORCE), then a dismissible prompt once per version. An empty/unknown app version
 * (should never happen) never blocks.
 */
export function evaluateAppStatus(
  status: AppStatus | null,
  platform: 'android' | 'ios',
  appVersion: string,
  dismissedVersion: string | null,
  now: number = Date.now(),
): GateState {
  if (!status) return { kind: 'ok' }; // fail open
  const m = status.maintenance;
  if (m?.active && !(m.endsAt && new Date(m.endsAt).getTime() <= now)) {
    return { kind: 'maintenance', message: m.message || 'FreshBhoj is getting a quick upgrade. We will be back shortly.', endsAt: m.endsAt };
  }
  const p: PlatformVersionInfo | undefined = status.platforms?.[platform];
  if (!p || !appVersion) return { kind: 'ok' };
  if (p.minVersion && compareVersions(appVersion, p.minVersion) < 0) {
    return { kind: 'update-required', storeUrl: p.storeUrl, latestVersion: p.latestVersion };
  }
  if (p.latestVersion && compareVersions(appVersion, p.latestVersion) < 0) {
    if (p.updateMode === 'FORCE') return { kind: 'update-required', storeUrl: p.storeUrl, latestVersion: p.latestVersion };
    if (dismissedVersion !== p.latestVersion) return { kind: 'update-available', storeUrl: p.storeUrl, latestVersion: p.latestVersion };
  }
  return { kind: 'ok' };
}
