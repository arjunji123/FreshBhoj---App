import { apiClient } from '../client';

export type DevicePlatform = 'ANDROID' | 'IOS' | 'WEB';

export interface RegisterDeviceInput {
  token: string;
  platform: DevicePlatform;
  /** Stable per-install id: a new token with the same id replaces the old one (FCM rotates tokens). */
  deviceId: string;
  appVersion?: string;
}

/** Push-token registration for a signed-in customer. Both calls are idempotent. */
export const devicesApi = {
  register: (input: RegisterDeviceInput) => apiClient.post<{ id: string; registered: boolean }>('/customer/devices', input),
  unregister: (token: string) => apiClient.post<{ removed: number }>('/customer/devices/unregister', { token }),
};
