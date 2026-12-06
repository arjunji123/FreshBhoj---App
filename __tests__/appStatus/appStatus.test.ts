import { compareVersions, evaluateAppStatus } from '@features/appStatus/appStatus.logic';
import type { AppStatus } from '@api/endpoints/appStatus.api';

const base = (over: Partial<AppStatus> = {}): AppStatus => ({
  maintenance: { active: false, message: null, endsAt: null },
  platforms: {
    android: { minVersion: null, latestVersion: null, updateMode: 'SOFT', storeUrl: 'https://play.google.com/x' },
    ios: { minVersion: null, latestVersion: null, updateMode: 'SOFT', storeUrl: 'https://apps.apple.com/x' },
  },
  ...over,
});

describe('appStatus logic', () => {
  it('compares versions numerically', () => {
    expect(compareVersions('1.10.0', '1.9.9')).toBe(1);
    expect(compareVersions('1.2', '1.2.0')).toBe(0);
    expect(compareVersions('0.9', '1.0')).toBe(-1);
  });
  it('fails open with no status or no version', () => {
    expect(evaluateAppStatus(null, 'android', '1.0.0', null).kind).toBe('ok');
    const s = base(); s.platforms.android.minVersion = '9.0.0';
    expect(evaluateAppStatus(s, 'android', '', null).kind).toBe('ok');
  });
  it('maintenance wins, with a default message, and expires at endsAt', () => {
    const s = base({ maintenance: { active: true, message: null, endsAt: null } });
    const g = evaluateAppStatus(s, 'ios', '1.0.0', null);
    expect(g.kind).toBe('maintenance');
    const ended = base({ maintenance: { active: true, message: 'x', endsAt: '2020-01-01T00:00:00Z' } });
    expect(evaluateAppStatus(ended, 'ios', '1.0.0', null).kind).toBe('ok');
  });
  it('blocks below the minimum, per platform', () => {
    const s = base(); s.platforms.android.minVersion = '1.2.0';
    expect(evaluateAppStatus(s, 'android', '1.1.9', null).kind).toBe('update-required');
    expect(evaluateAppStatus(s, 'android', '1.2.0', null).kind).toBe('ok');
    expect(evaluateAppStatus(s, 'ios', '1.1.9', null).kind).toBe('ok');
  });
  it('soft prompt once per version, FORCE blocks', () => {
    const s = base(); s.platforms.ios.latestVersion = '1.4.0';
    expect(evaluateAppStatus(s, 'ios', '1.3.0', null).kind).toBe('update-available');
    expect(evaluateAppStatus(s, 'ios', '1.3.0', '1.4.0').kind).toBe('ok');
    s.platforms.ios.latestVersion = '1.5.0';
    expect(evaluateAppStatus(s, 'ios', '1.3.0', '1.4.0').kind).toBe('update-available');
    s.platforms.ios.updateMode = 'FORCE';
    expect(evaluateAppStatus(s, 'ios', '1.3.0', '1.5.0').kind).toBe('update-required');
  });
});
