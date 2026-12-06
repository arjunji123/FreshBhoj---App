import { useEffect } from 'react';
import { navigationRef } from '@app/navigation/navigationRef';
import { getPushProvider, type PushAudience } from '../push/pushProvider';
import { handleTokenRefresh, syncPushToken } from '../push/pushRegistration';
import { resolvePushTarget } from '../push/pushLinks';

/**
 * Mounted once per signed-in tree (customer / kitchen). Registers the device token, follows token rotation and opens
 * the screen a tapped notification points at. A complete no-op while no native push provider is installed.
 */
export function usePushRegistration(audience: PushAudience, enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return undefined;
    const provider = getPushProvider();
    if (!provider.isAvailable) return undefined;
    let alive = true;
    void syncPushToken(audience);
    const offRefresh = provider.onTokenRefresh((token) => {
      if (alive) void handleTokenRefresh(audience, token);
    });
    const offOpen = provider.onNotificationOpened(async ({ deepLink }) => {
      const target = await resolvePushTarget(audience, deepLink);
      if (!alive || !target || !navigationRef.isReady()) return;
      (navigationRef.navigate as (name: string, params?: unknown) => void)(target.name, target.params);
    });
    return () => {
      alive = false;
      offRefresh();
      offOpen();
    };
  }, [audience, enabled]);
}
