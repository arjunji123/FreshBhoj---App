# Push notifications: what exists and the one native step left

## State today
- Backend (`PushService`, FCM via firebase-admin) and the admin **Broadcasts** page are done. With no `FIREBASE_*` credentials the server only creates in-app notifications.
- The app has **no native push library installed** (no `@react-native-firebase/messaging`, no notifee). Adding one needs native linking (pods, Gradle, Firebase config files), which was deliberately not done.
- The JS side is finished and sits behind an adapter: `src/features/notifications/push/`
  - `pushProvider.ts`: the `PushProvider` interface and the default no-op provider.
  - `pushRegistration.ts`: permission, token read, register / refresh / unregister (`/customer/devices`, `/partner/devices`), stable `deviceId`, 12 h re-register throttle.
  - `pushLinks.ts`: whitelisted deep-link path -> screen (customer and kitchen apps). Unknown or external links are ignored.
  - `hooks/usePushRegistration.ts`: mounted in `AppNavigator` for both trees; no-op until a provider is set.
  - Sign-out in both auth stores calls `removePushToken` before the session is cleared.
- Offers / broadcasts are visible with **no push at all**: they appear in the Notifications list under the **Offers** tab, the Home bell badge polls every 60 s, tapping opens the deep link.

## Native step (owner, needs Xcode + Android Studio)
1. Firebase console: create the project (the same one whose service account is in the backend `FIREBASE_*` env), add an Android app (`com.freshbhoj...`, see `android/app/build.gradle`) and an iOS app. Download `google-services.json` -> `android/app/` and `GoogleService-Info.plist` -> `ios/FreshBhoj/` (add to the Xcode target). Do not commit them if the repo is public.
2. iOS: upload an APNs auth key (Firebase console > Project settings > Cloud Messaging); enable Push Notifications + Background Modes > Remote notifications in Xcode.
3. `npm i @react-native-firebase/app @react-native-firebase/messaging`, then `cd ios && pod install`. Android: add the `com.google.gms.google-services` plugin per the RN Firebase docs. Android 13+: add `<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />`.
4. Add a provider, for example `src/features/notifications/push/firebaseProvider.ts`:
```ts
import messaging from '@react-native-firebase/messaging';
import { PermissionsAndroid, Platform } from 'react-native';
import type { PushProvider } from './pushProvider';

export const firebasePushProvider: PushProvider = {
  isAvailable: true,
  async requestPermission() {
    if (Platform.OS === 'android' && Platform.Version >= 33) {
      const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
      return r === 'granted' ? 'granted' : 'denied';
    }
    const s = await messaging().requestPermission();
    return s === messaging.AuthorizationStatus.AUTHORIZED || s === messaging.AuthorizationStatus.PROVISIONAL ? 'granted' : 'denied';
  },
  getToken: () => messaging().getToken(),
  onTokenRefresh: (l) => messaging().onTokenRefresh(l),
  onNotificationOpened(listener) {
    const off = messaging().onNotificationOpenedApp((m) => listener({ deepLink: m.data?.deepLink as string | undefined, data: m.data as Record<string, string> }));
    void messaging().getInitialNotification().then((m) => m && listener({ deepLink: m.data?.deepLink as string | undefined, data: m.data as Record<string, string> }));
    return off;
  },
};
```
5. In `App.tsx`, before rendering: `setPushProvider(firebasePushProvider)`.
6. Background / quit-state messages are shown by the OS from the FCM `notification` block (the backend sends one), so no headless handler is required. For foreground display add `messaging().onMessage(...)` with a local notification (notifee) or an in-app toast if wanted. The backend uses Android channel id `freshbhoj_default`; create it natively or with notifee.
7. Backend: set `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` (already read by `firebase.config.ts`). Verify with Admin > Broadcasts > "Send a test to yourself": the result says whether a push was sent.
8. Add a What's New line ("Phone alerts for orders and offers") only after this ships, in both `whatsNew.ts` files.

## Manual QA once linked
Fresh install -> permission prompt -> row in `device_tokens` (Admin > Users > user shows device count). Place an order and advance it from the kitchen: customer phone buzzes, tap opens order tracking. Turn "Order updates" off in Notifications settings: no push, inbox entry still appears. Sign out: the token is removed. Admin test-send with a deep link: tap opens that screen. Kitchen phone: new order, order cancelled, admin broadcast.
