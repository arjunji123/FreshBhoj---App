import { apiClient } from '../client';

export type UpdateMode = 'SOFT' | 'FORCE';
export interface PlatformVersionInfo {
  minVersion: string | null;
  latestVersion: string | null;
  updateMode: UpdateMode;
  storeUrl: string | null;
}
export interface AppStatus {
  maintenance: { active: boolean; message: string | null; endsAt: string | null };
  platforms: { android: PlatformVersionInfo; ios: PlatformVersionInfo };
  serverTime?: string;
}

/** Public, cacheable, no auth. Maintenance mode + minimum / latest app version per platform. */
export const appStatusApi = {
  get: () => apiClient.get<AppStatus>('/config/app-status', { skipAuth: true }),
};
