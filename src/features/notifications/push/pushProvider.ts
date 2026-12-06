/**
 * The push "adapter". The app does not ship a native push library yet (no @react-native-firebase/messaging, no
 * notifee), and adding one needs native linking (pods / Gradle / google-services files). Everything on the JS side is
 * therefore written against this small interface, and the default provider is a no-op: until the owner completes the
 * native step in docs/PUSH_NOTIFICATIONS.md, the app simply has no phone push, while the in-app notification list,
 * unread badge and polling work for every broadcast.
 *
 * To enable push later: implement `PushProvider` over @react-native-firebase/messaging (see the doc) and call
 * `setPushProvider(provider)` once at startup (src/App.tsx). Nothing else changes.
 */
/** Which app tree a token belongs to: the customer app or the kitchen-partner app. */
export type PushAudience = 'customer' | 'kitchen';

export type PushPermission = 'granted' | 'denied' | 'undetermined';

export interface PushProvider {
  /** False for the placeholder provider (no native library linked). */
  readonly isAvailable: boolean;
  /** Asks the OS for permission when needed (iOS prompt, Android 13+). Resolves with the resulting state. */
  requestPermission(): Promise<PushPermission>;
  /** Current FCM registration token, or null when unavailable. */
  getToken(): Promise<string | null>;
  /** Called with the new token whenever FCM rotates it. Returns an unsubscribe function. */
  onTokenRefresh(listener: (token: string) => void): () => void;
  /**
   * Called when the user taps a notification (app in background) or the app was opened from one (cold start).
   * `deepLink` is the in-app path from the payload (`/orders/<id>`), if any.
   */
  onNotificationOpened(listener: (payload: { deepLink?: string; data?: Record<string, string> }) => void): () => void;
}

export const noopPushProvider: PushProvider = {
  isAvailable: false,
  requestPermission: async () => 'undetermined',
  getToken: async () => null,
  onTokenRefresh: () => () => undefined,
  onNotificationOpened: () => () => undefined,
};

let provider: PushProvider = noopPushProvider;

export function setPushProvider(next: PushProvider | null): void {
  provider = next ?? noopPushProvider;
}

export function getPushProvider(): PushProvider {
  return provider;
}
