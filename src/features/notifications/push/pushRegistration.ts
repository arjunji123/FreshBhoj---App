import { Platform } from 'react-native';
import { devicesApi } from '@api';
import { kitchenDevicesApi } from '@features/kitchenPartner/api/kitchenPortal.api';
import { mmkv } from '@utils/mmkvStorage';
import { getPushProvider, type PushAudience } from './pushProvider';

export type PushSyncResult = 'registered' | 'unchanged' | 'unavailable' | 'denied' | 'no-token' | 'failed';

/** Re-registering an unchanged token is only worth a request this often (it refreshes `lastSeen` server-side). */
export const REREGISTER_AFTER_MS = 12 * 3_600_000;

const key = (audience: PushAudience, what: 'token' | 'at') => `push.${audience}.${what}`;
const DEVICE_ID_KEY = 'push.deviceId';

/** Stable id of this install (random, created once). Lets the server replace a rotated token instead of piling up. */
export function getDeviceId(): string {
  let id = mmkv.getString(DEVICE_ID_KEY);
  if (!id) {
    const rnd = () => Math.random().toString(36).slice(2, 10);
    id = `${Platform.OS}-${Date.now().toString(36)}-${rnd()}${rnd()}`;
    mmkv.set(DEVICE_ID_KEY, id);
  }
  return id;
}

const api = (audience: PushAudience) => (audience === 'kitchen' ? kitchenDevicesApi : devicesApi);
const platform = () => (Platform.OS === 'ios' ? 'IOS' : 'ANDROID') as 'IOS' | 'ANDROID';

async function registerToken(audience: PushAudience, token: string, force: boolean): Promise<PushSyncResult> {
  const last = mmkv.getString(key(audience, 'token'));
  const at = Number(mmkv.getString(key(audience, 'at')) ?? 0);
  if (!force && last === token && Date.now() - at < REREGISTER_AFTER_MS) return 'unchanged';
  try {
    await api(audience).register({ token, platform: platform(), deviceId: getDeviceId() });
  } catch {
    return 'failed';
  }
  mmkv.set(key(audience, 'token'), token);
  mmkv.set(key(audience, 'at'), String(Date.now()));
  return 'registered';
}

/**
 * Asks for permission, reads the FCM token and registers it for the signed-in account. Safe to call on every app
 * start / sign-in. Never throws. With no native push library (the placeholder provider) it resolves 'unavailable'.
 */
export async function syncPushToken(audience: PushAudience): Promise<PushSyncResult> {
  const provider = getPushProvider();
  if (!provider.isAvailable) return 'unavailable';
  try {
    if ((await provider.requestPermission()) !== 'granted') return 'denied';
    const token = await provider.getToken();
    if (!token) return 'no-token';
    return await registerToken(audience, token, false);
  } catch {
    return 'failed';
  }
}

/** Handler for `provider.onTokenRefresh`: always registers (the token really changed). */
export function handleTokenRefresh(audience: PushAudience, token: string): Promise<PushSyncResult> {
  return registerToken(audience, token, true);
}

/**
 * Removes this device's token from the server and forgets it locally. Call it right BEFORE the session tokens are
 * cleared on sign-out: the stored token is read synchronously, so the request is built while the session is still valid.
 * Never throws; if the request fails the server drops the dead token itself on its next failed send.
 */
export function removePushToken(audience: PushAudience): Promise<void> {
  const token = mmkv.getString(key(audience, 'token'));
  if (!token) return Promise.resolve();
  mmkv.remove(key(audience, 'token'));
  mmkv.remove(key(audience, 'at'));
  return api(audience).unregister(token).then(
    () => undefined,
    () => undefined,
  );
}
