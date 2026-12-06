# FreshBhoj app - Testing

One codebase, two apps: the **customer app** and the **kitchen-partner app** (kitchen accounts sign in through the same Login screen and land in `KitchenPartnerStack`). This document covers (1) automated suites, (2) the manual device QA plan, (3) the release checklist and (4) the regression matrix.

---

## 1. Automated suites

| Command | What it does | Needs |
|---|---|---|
| `npm test` | Jest: 83 tests / 11 suites, ~3 s. Pure logic + a full-tree render smoke test. | nothing (no device, no network) |
| `npm run typecheck` | `tsc --noEmit` (app + tests). Must be 0 errors. | nothing |
| `npm run lint` | ESLint. 0 errors required; ~40 `no-inline-styles` warnings are known. | nothing |
| `npm run test:ci` | typecheck + lint + jest, in that order. Run before every PR. | nothing |
| `npm run test:contract` | Logs in with the dev OTP and hits every GET the app calls; asserts 200 and field shapes. | a running **test** backend |

### 1.1 Jest suites (`__tests__/`)

| File | Covers |
|---|---|
| `App.test.tsx` | Splash then navigator renders (native modules mocked in `jest.setup.js`). |
| `api/client.test.ts` | `ApiError` flags; envelope unwrapping (`data: null` stays `null`); bearer/skipAuth/FormData headers; array query serialisation; validation errors joined (first two); 5xx/HTML/empty fallbacks; offline vs timeout copy; 401 -> single shared refresh -> retry; rejected refresh clears tokens + calls the session-expired handler with the ban/suspension reason; unreachable refresh keeps the session; guests are never force-logged-out. |
| `api/kitchenClient.test.ts` | Same for the partner client, plus the documented `json.data ?? json` behaviour (an envelope with `data: null` is returned as the whole envelope, unlike `apiClient`), legacy `message[]` errors, partner-only token isolation. |
| `stores/authStores.test.ts` | Customer store (sign-in, new-user/PENDING_PROFILE routing, location restore, sign-out clears cache, guest mode, session-expired alert only when there is a reason) and kitchen store (token separation, sign-out, suspension alert). |
| `auth/resolveLoginFlow.test.ts` | `/auth/identify` login logic: new customer, customer, kitchen, both -> chooser, blocked, blocked-but-both, 404 fallback to `/auth/account-type`, other errors propagate. |
| `utils/format.test.ts` | Currency (en-IN, no paise), compact counts, phone/E.164, initials, relative time, `friendlyApiError` (429 lock-out copy). |
| `utils/directUpload.test.ts` | Direct-to-Cloudinary upload helper with a fake `XMLHttpRequest`: sign -> signed multipart POST (api_key, signature, params, file part) -> confirm, progress 0..100, `{mode:'server'}` multipart fallback, empty/oversize rejected before any request, network / size / format / expired errors map to readable messages, confirm retried once on a network blip only. |
| `utils/errorReporter.test.ts` | JS crash reporter (no native Sentry): scrubs phones/emails/JWTs/OTPs, never sends an Authorization header, dedupes, max 5 per session, stops after the server says `{enabled:false}`, survives network errors, chains the previous global error handler. |
| `stores/subscriptionAndCart.test.ts` | Setup-Plan wizard state (accumulate, reset), guest cart (merge, remove, story attribution, `buildGuestCart` totals). |
| `data/legalDocs.test.ts` | Refund & Cancellation Policy fallback copy, screen registered/typed/linked from Settings, copy matches the backend `legal.constants.ts` (skipped if the backend repo is not next to the app). Also: `ApiError.isCouponUnavailable` (client test) and guest-cart reel attribution (store test). |
| `data/whatsNew.test.ts` | What's New entries complete + newest-first, and **byte-identical to `../Freshbhoj-website/lib/whatsNew.ts`** (skipped if the website repo is not checked out next to the app). |
| `push/push.test.ts` | Push adapter (37): no-op without a native provider; permission denied / no token / API failure never throws and is not cached; register once, skip unchanged tokens for 12 h, re-register on rotation; one `deviceId` per install; kitchen vs customer endpoints and token slots; sign-out (both stores) unregisters with the still-valid session; deep-link whitelist (`/orders/<id>`, `/k/<slug>` resolved to the id, external/`//host`/junk rejected); Offers tab API (`category=BROADCAST`, `broadcast:<id>` encoded when marking read). Setup + native step: `docs/PUSH_NOTIFICATIONS.md`. |
| `theme/palette.test.ts` | Light/dark token parity, neutral ramp inverts, CTA is `#12865F`, brand scales are green, **no orange** (EGG food-type indicator exempt). |
| `static/navigation.test.ts` | Static scan: every `navigate/push/replace('X')` in `src` is a registered `<Stack.Screen name="X">`; no duplicate names per stack; every screen has a ParamList entry. |
| `static/configGuard.test.ts` | No `console.log`/`debug`; no console call mentions tokens/otp/Authorization; no live host or API keys in `src`; no hard-coded `123456`; fallback base URL is the emulator host; prod flavour has cleartext off; release is signed with the release config; `.env*`/keystores are git-ignored. |

Helpers live in `__tests__/helpers/` (fetch fake). Native modules without a JS implementation (maps, webview, geolocation, document/image picker, charts, blur, slider, keychain) are mocked in `jest.setup.js`; add new native deps there or the render test will fail with `TurboModuleRegistry ... could not be found`.

Not installed: React Native Testing Library (not in `node_modules`; adding it needs network). Component tests use `react-test-renderer` if/when needed.

### 1.2 Contract test (`scripts/contract-test.mjs`)

```bash
# default: http://localhost:4021/api/v1, phone 9876543210, OTP 123456
npm run test:contract
API_URL=http://localhost:4021/api/v1 CONTRACT_PHONE=9876543210 CONTRACT_OTP=123456 npm run test:contract
```

* The GET list is **derived** by scanning `src/api/endpoints/*.api.ts` (62 today). A new GET with no entry in the script's `SHAPES` table FAILS the run, so new endpoints cannot ship unchecked.
* Parameterised paths (`/meals/:id` ...) are resolved from the first record of the matching list; if the seed DB has none the endpoint is `SKIP`ped.
* Read-only: the only writes are `POST /auth/otp/send` and `/auth/otp/verify` (dev login).
* Safety: refuses to run against `:4000`, `vercel.app` or `freshbhoj.com/.in` unless `CONTRACT_ALLOW_LIVE=1`.
* Exit code 1 on any FAIL, 2 on setup failure (backend down / login failed).
* Last run: 62 pass, 0 fail, 1 skip (`/catalog/serviceability` needs query params).
* Known drift it tolerates: `rating` is `null` (not a number) for unrated meals/kitchens although `types.ts` says `number`. UI guards with `> 0`, but tighten `types.ts` (`number | null`) when convenient.

---

## 2. Manual device QA plan

Run on a real device or emulator you own. Use the dev backend with OTP `123456`. Record device/OS/build in the regression matrix (section 4). Mark `[x]` when passed; file a bug with a screen recording otherwise.

### 2.0 Setup
- [ ] Build flavour is `dev`/`stage`, `API_BASE_URL` points to the **test** backend (not live)
- [ ] Test accounts ready: new phone, existing customer with orders, kitchen (APPROVED), kitchen (PENDING/UNDER_REVIEW), kitchen (SUSPENDED), banned customer, phone that is both customer and kitchen
- [ ] Fresh install and "upgrade-over-previous-build" install both prepared

### 2.1 Customer app

**Onboarding**
- [ ] Slides swipe, Skip and Next work, last slide leads to Login; shown only on first launch
- [ ] Copy is English, no Hinglish; images/illustrations load; no layout clipping

**Login (single phone screen)**
- [ ] Continue disabled until 10 valid digits; non-digits stripped; max 10
- [ ] "Remember me" unchecked: kill and reopen app -> signed out; checked -> stays signed in
- [ ] "Skip" opens guest mode; guest can browse, protected actions show the login gate sheet
- [ ] Unknown number -> OTP -> Personal Details -> location -> Home
- [ ] Existing customer -> OTP -> Home directly
- [ ] Kitchen-only number -> OTP -> kitchen app
- [ ] Number that is both -> "Sign in as" chooser (Customer / Kitchen / Cancel); each path works; Cancel sends nothing
- [ ] Banned customer / suspended kitchen -> inline suspended message, **no OTP sent**
- [ ] Wrong OTP shows error; resend cooldown counts down; 5+ bad tries -> rate-limit message with wait time
- [ ] Backend without `/auth/identify` (404) still logs in (fallback)
- [ ] Offline on Continue -> "No internet connection" message, button recovers
- [ ] Terms/Privacy links open the legal sheet

**Home**
- [ ] Greeting + current meal slot correct; location chip shows the saved address
- [ ] Banners, categories, goal tags, trending reels, stories rail, active-order strip render
- [ ] Pull-to-refresh; skeletons while loading; empty/error states with Retry
- [ ] Story viewer: tap next/prev, pause on hold, close on swipe down, "Order Now" adds the meal
- [ ] Change location (map picker): GPS fix, drag pin, reverse-geocode text, out-of-area message

**Explore / Search / Fit**
- [ ] Search overlay: suggestions, query results, goal-tag + category filters, empty state
- [ ] Bhoj Fit tab: protein champions, light and lean, streak widget; name is "Bhoj Fit" (two words, never all caps)
- [ ] Food Feed (reels): vertical swipe, like/save/share, mute, kitchen link, sponsored badge, view counts compact (12.4K)
- [ ] Favorites hub, followed kitchens

**Kitchen & Meal**
- [ ] Kitchen profile: gallery, menu, reviews, follow/unfollow, open/closed badge, FSSAI/verified badge
- [ ] Meal detail: images, nutrition, customisations, similar meals, reviews, favourite toggle, unavailable meal cannot be added
- [ ] Rating shows "New" (not 0.0) when no reviews

**Cart & Checkout**
- [ ] Add, +/-, remove; cart badge updates; items from another kitchen -> conflict dialog (replace/keep)
- [ ] Guest cart persists across restart and merges into the account after login (no empty-cart flash)
- [ ] Coupon apply/invalid/remove; coins apply and cap; delivery fee and free-delivery threshold; taxes; totals add up to the rupee
- [ ] Address select/add/edit; delivery slot picker (past slots disabled)
- [ ] Payment: COD works; online methods show "payments not live" cleanly when disabled
- [ ] Place order -> confirmation; double-tap Place Order does not create two orders
- [ ] Kitchen closed / meal sold out between cart and checkout -> clear error

**Orders, tracking, chat**
- [ ] Orders list: Active vs Past, status labels, reorder
- [ ] Tracking updates (poll ~15 s) through PLACED -> ACCEPTED -> PREPARING -> OUT_FOR_DELIVERY -> DELIVERED; stepper correct
- [ ] Call kitchen opens dialer (and alert fallback on tablets / no-SIM devices)
- [ ] Order chat: send/receive, keyboard does not cover the input, unread state
- [ ] Cancel order (allowed vs not-allowed states); refund text
- [ ] Review prompt after delivery; submit rating with/without photo

**Subscriptions**
- [ ] Hub lists plans by status; empty state
- [ ] Wizard: kitchen -> plan -> delivery/schedule -> review & pay; back keeps answers; kill app -> wizard resets (by design)
- [ ] Start date cannot be in the past (IST); delivery days required; coins/wallet applied correctly
- [ ] Pause / resume / cancel; paused-until date shown; skip-a-day
- [ ] Day boundaries: test near midnight IST and with the device set to another time zone

**Wallet, referral, notifications**
- [ ] Wallet: balance, credits, this-month spent, transactions, withdrawals; empty states
- [ ] Referral: code copy/share, deep link `freshbhoj://refer` and `https://freshbhoj.com/refer` open the app, redeem own code rejected, redeem once only, history totals
- [ ] Notifications inbox, unread count, mark read, preferences toggles persist

**Profile**
- [ ] Edit name/email/photo; HEIC and large photos upload; stats (orders, favourites, following, addresses)
- [ ] Addresses CRUD + default; saved cards/UPI list
- [ ] Support / FAQs / contact; What's New lists newest month first; Terms/Privacy
- [ ] Register your Kitchen from Profile does **not** sign the customer out
- [ ] Delete account: OTP-confirmed; afterwards login behaves as a new user; Play-Store-visible link works (see section 3)
- [ ] Logout returns to Login and clears cart/orders cache; no data from the previous user is visible

**Dark mode (live toggle)**
- [ ] Toggle in Settings switches **instantly** with no restart or flash on every screen visited so far
- [ ] Follows system setting when "System" chosen; persists across restart
- [ ] Check: Home, Meal, Cart, Checkout, Orders, Wallet, bottom sheets, alerts (AppAlert), map picker, keyboard, status bar colour
- [ ] No pure-white cards or unreadable text in dark; no orange anywhere (brand is green)

**Offline / slow network**
- [ ] Airplane mode on launch: cached screens render (persisted queries), banners say offline, no crash
- [ ] Airplane mode mid-action (add to cart, place order): friendly error, no duplicate side effects
- [ ] Throttled 2G/3G: skeletons not spinners forever; 20 s timeout message; retry works
- [ ] Token expiry on flaky connection does **not** log the user out (refresh "unreachable" keeps session)
- [ ] Server 500 shows friendly text, never raw HTML or stack

**Permissions**
- [ ] Location: allow / deny / "only this time" / deny-permanently -> sensible fallback (manual address) and a way to open Settings; GPS off
- [ ] Notifications: allow/deny (Android 13+ prompt, iOS prompt), toggling in system settings
- [ ] Gallery picker: JPEG, PNG, **HEIC** (iPhone), very large image, cancel picker, denied access
- [ ] Microphone (Bhoju voice input): allow/deny; iOS usage strings present (see gaps)

**Deep links**
- [ ] `freshbhoj://refer?...` and `https://freshbhoj.com/refer...` from a cold start, warm start, and while logged out
- [ ] Notification tap opens the right order/screen
- [ ] Invalid/unknown link does not crash

**Screen sizes**
- [ ] 320 dp wide (small Android / iPhone SE): no clipped buttons, text wrapping OK, bottom bar usable
- [ ] Large phones, foldables (both states), tablet portrait + landscape: layouts not stretched, modals centred
- [ ] Font scale 100 / 130 / 200 %: no overlap; display size large
- [ ] Notch / punch-hole / gesture-nav safe areas; keyboard avoidance on every form

**Android vs iOS differences**
- [ ] Hardware Back (Android) on every screen and sheet; iOS swipe-back
- [ ] Checkbox look, status bar, haptics, blur, date/number formatting (en-IN)
- [ ] Maps: Google on Android (key restricted, see section 3), Apple Maps on iOS
- [ ] Keyboard: numeric pad for phone/OTP; OTP autofill from SMS
- [ ] Cleartext traffic only in dev/stage builds

**Upgrade & session persistence**
- [ ] Install previous release, log in, add guest cart / wizard data, upgrade -> still signed in, no migration crash
- [ ] Kill app during checkout, reopen -> consistent state
- [ ] Revoke session server-side -> next request signs out, with a reason alert only for ban/suspension
- [ ] Two accounts back to back (customer then kitchen): storage fully separate (no cross-contamination)

### 2.2 Kitchen-partner app

**Onboarding / registration**
- [ ] "Register your Kitchen" from Login and from Profile; OTP; multi-step form with validation per field
- [ ] Document upload (FSSAI, ID, photos): gallery picker, PDF picker, HEIC, size limit errors, retry
- [ ] Draft survives backgrounding; submit shows "under review" state

**FSSAI**
- [ ] FSSAI number format validation; verified badge only after approval
- [ ] FSSAI assistance gate: request help, upload documents, status tracking

**Account states**
- [ ] PENDING / UNDER_REVIEW: dashboard gated with clear explanation, no menu publish
- [ ] REJECTED: reason shown + re-submit path
- [ ] SUSPENDED (before login): blocked at Login, no OTP
- [ ] SUSPENDED / banned mid-session: next request signs out and shows the reason alert; re-login blocked
- [ ] Deactivated then reactivated account

**Menu**
- [ ] Add/edit meal (modal): photo, price, MRP, food type, nutrition, goal tags, slots, availability toggle, delete
- [ ] Validation errors read well (joined messages); decimals; very long names
- [ ] Sold-out toggle reflects instantly in the customer app

**Orders lifecycle**
- [ ] New order arrives (poll/notification) -> accept / reject with reason
- [ ] PREPARING -> READY -> OUT_FOR_DELIVERY -> DELIVERED transitions; invalid jumps blocked
- [ ] Customer cancellation while preparing; call customer; order chat both ways
- [ ] Timings screen: open/closed hours, "closed now" reflected to customers
- [ ] Dashboard numbers (today, all-time, rating) match orders; "New" instead of 0.0 rating

**Reels & stories**
- [ ] Upload reel from gallery (video), progress, cancel, failure retry, large file, caption/hashtags
- [ ] Upload story (image/video), 24 h expiry, shoppable story linking a meal
- [ ] Delete, hide like count setting; ads/promote a reel (sponsored badge in customer app)

**Wallet / payouts / subscriptions**
- [ ] Earnings, commission %, payout request, bank details validation, payout history, empty states
- [ ] Incoming subscription requests: approve / reject; active subscribers; delivery schedule for today
- [ ] Premium / plan purchase flows, BhojAI chat, notifications

**Kitchen logout / delete**
- [ ] Logout clears cached dashboard/orders/menu; customer session on the same phone untouched
- [ ] Kitchen delete-account flow (OTP) works

---

## 2b. Running the app on the emulator

Verified working on macOS (Apple silicon), Android emulator `FreshBhoj_API37` (1080x2400, 420 dpi). Do not use port 4000 (another project) and never point at live/neon/Vercel.

```bash
# 1. Throwaway database + backend on :4050 (demo kitchens, dev OTP 123456, no Cloudinary -> multipart upload fallback)
createdb freshbhoj_dev_device
cd "freshbhoj backend"
DATABASE_URL='postgresql://<user>@localhost:5432/freshbhoj_dev_device?schema=public' npx prisma migrate deploy
DATABASE_URL='postgresql://<user>@localhost:5432/freshbhoj_dev_device?schema=public' npm run seed:demo
PORT=4050 SHOW_DEMO_DATA=true OTP_DEV_MODE=true CLOUDINARY_URL= SENTRY_DSN= BROADCAST_MAX_PER_DAY=1000 \
  ADMIN_ACCESS_CODE=<any 30+ char dev code> DATABASE_URL='postgresql://<user>@localhost:5432/freshbhoj_dev_device?schema=public' npm run start:dev

# 2. App env: copy .env.local to .env.e2e (gitignored) and set API URL to http://10.0.2.2:4050/api/v1 (10.0.2.2 = host from the emulator)

# 3. Metro + emulator
cd "freshbhoj app" && npx react-native start --port 8081 &
~/Library/Android/sdk/emulator/emulator -avd FreshBhoj_API37 &
adb reverse tcp:8081 tcp:8081

# 4. Build + install (JDK 17; the Gradle-downloaded one works)
export JAVA_HOME=~/.gradle/jdks/eclipse_adoptium-17-aarch64-os_x.2/jdk-17.0.20.1+1/Contents/Home ANDROID_HOME=~/Library/Android/sdk
ENVFILE=.env.e2e npx react-native run-android --mode devDebug --no-packager

# 5. Launch by hand (the CLI's own launch fails because the dev flavour's applicationId is freshbhoj.com.dev)
adb shell am start -n freshbhoj.com.dev/com.freshbhoj.MainActivity
```

Tips and quirks:
* Logins: any phone + OTP `123456`. Demo kitchens are `+919999900101` to `+919999900105`. A number that is both customer and kitchen shows the "Sign in as" chooser.
* Small-screen pass: `adb shell wm size 720x1280; adb shell wm density 320` (this kills the app, relaunch it). Undo with `adb shell wm size reset; adb shell wm density reset`.
* Dark mode: in-app Profile > App Preferences > Appearance, or `adb shell cmd uimode night yes|no`.
* `adb shell uiautomator dump` fails with "could not get idle state" on screens with a running animation (Login, splash); it works on most others. Delete `/sdcard/u.xml` first or you read a stale dump.
* `adb shell input text` needs `%s` for spaces and can drop characters on the phone field; send digits with `input keyevent KEYCODE_<n>` instead. Back (keyevent 4) hides the keyboard.
* After hook-order edits do `adb shell am force-stop freshbhoj.com.dev` then `am start`. Metro cold-bundles for about 25 s the first time.
* Gate testing: `PUT /admin/platform/app-availability` (versions must look like `1.2.3` or be `null`; each platform needs `updateMode` SOFT/FORCE and an https `storeUrl`). `/config/app-status` is cached about 15 s on the server and 30 s by HTTP headers, so wait before tapping Try again.
* Admin API for state changes: kitchen suspend/unsuspend `POST /admin/kitchens/:id/(un)suspend`, customer ban/unban `POST /admin/users/:id/(un)ban`, wallet adjust `POST /admin/users/:id/wallet-adjust`, broadcast `POST /admin/broadcasts`.
* Closure dates are stored one day early by design (see the IST `@db.Date` note); the API and app read them back correctly.

### Emulator verification status (2026-12-06, emulator, dev backend)

Verified on the emulator:
* Login: fresh-install onboarding, phone entry, "Sign in as" chooser, wrong-OTP message, banned customer inline message (no OTP sent), suspended kitchen: OTP screen shows reason + support contact, a live session is signed out with "This partner account has been suspended".
* Customer: Home (demo kitchens, stories, Bhoj Fit), search, kitchen page (reviews with kitchen reply, "Closed until 8 Dec" notice), add to cart from search, cart, coupon apply, exhausted-coupon 409 at Place order ("Coupon no longer available", cart updated), checkout with tip picker and Deliver later slot picker, scheduled order confirmation, order list/detail (timeline, bill, Invoice, Reorder), Get help thread (ticket + message), notifications inbox with Offers tab and a broadcast, wallet with "Admin adjustment" label, Settings footer (Refund Policy renders server text), saved addresses.
* App availability gate: maintenance screen, force-update screen, recovery after turning both off. Dark theme.
* Kitchen: login, dashboard, orders tabs incl. Scheduled (with tip), accept/prepare/out-for-delivery, new-order banner, Invoice, menu Select mode + bulk bar + Pause/Show, meal edit, Operating Hours (overnight toggle, validation error, closures), reviews reply/delete, coupons create/toggle, Payouts + earnings export share sheet, Profile GSTIN validation, Stories upload (photo) and Reels upload (video, multipart fallback) end to end.
* Light + dark, 1080x2400 and 720x1280 (customer home/kitchen/cart/checkout/confirmation, kitchen dashboard/orders/reels).

Not verified on the emulator (and why):
* Real push notifications (no FCM on this setup; only that the push adapter does not crash without the native lib, which jest covers).
* Real online payments (Razorpay disabled in dev), real Cloudinary uploads and reel/story thumbnails (CLOUDINARY_URL blank).
* iOS (no Xcode on this machine).
* New-order vibration needs a physical device (not testable on the emulator).

Also verified on the emulator (2026-12-06 round 2):
* Kitchen dark mode is now live: toggling `cmd uimode night yes|no` with the kitchen app open flips dashboard, orders, menu, profile, operating hours, reviews, coupons and payouts instantly (all kitchen screens use `useTheme()` + `createStyles(theme)`).
* Customer throwaway account: Privacy / Terms / Refund screens, What's New, meal-plan wizard end to end (kitchen approves via `POST /partner/subscriptions/:id/approve`), detail, Pause, Resume, Cancel, delete account (OTP, then signed out; user gone in admin).
* Order detail polling: PLACED, ACCEPTED, PREPARING, OUT_FOR_DELIVERY, DELIVERED via `POST /customer/orders/:id/simulate/:status`; the stepper updates within the 15 s poll.
* Kitchen throwaway account (create via `/partner/auth/otp/*` + onboarding API + `POST /partner/onboarding/simulate/approve`): meal create with photo, edit and save, bulk Delete, suspension signs the live session out with "This partner account has been suspended", PAUSED/deactivated kitchen shows the dashboard moderation banner (status, reason, support contact), KITCHENS broadcast arrives in the kitchen notification inbox, delete account.
* Cosmetic fixes verified: Login Continue stays above the keyboard, OTP error clears on edit, onboarding Skip clear of the "Verified kitchens" pill at 720 wide, dashboard chart has no overshoot below zero, review header shows half stars.
* Dev-only limit: uploaded photos come back as a dicebear SVG placeholder (no storage configured), so the thumbnail is a grey square; the upload itself succeeds.

Known remaining issues (not fixed): none known. The ghost search pill could not be reproduced with rapid taps; a likely cause (a second Search screen pushed by a double tap) is guarded in `Home.tsx`. Note: a second `/auth/otp/verify` for the same account signs the app session out (single session), so do not run API logins for the account the emulator is using.

---

## 3. Release checklist

**Versioning**
- [ ] Android: bump `versionCode` (currently 4) and `versionName` in `android/app/build.gradle` (must be higher than the last upload)
- [ ] iOS: `MARKETING_VERSION` / `CURRENT_PROJECT_VERSION` in Xcode project (currently 1.0 / 1; build number must increase per upload)
- [ ] `package.json` version aligned; git tag `vX.Y.Z`
- [ ] **What's New**: customer-visible changes added to `src/features/profile/data/whatsNew.ts` **and** mirrored to `../Freshbhoj-website/lib/whatsNew.ts` (the `whatsNew` jest test enforces identical files)

**Environment / API**
- [ ] `API_BASE_URL` of the build is the intended production API with `https://` and `/api/v1`; not `localhost`, `10.0.2.2`, a `:4000` dev server or a preview host
- [ ] **Flavour mapping**: `android/app/build.gradle` maps every variant (including `prodrelease`) to plain `.env`; the tracked `.env` currently has `APP_ENV=dev`. Create real `.env.prod` and point `prodrelease` at it, or confirm `.env` holds production values before building
- [ ] `.env.local` (dev) never used for a release build
- [ ] `usesCleartextTraffic` is `false` for prod (guarded by jest)
- [ ] No `devOtp` auto-fill/log; backend `NODE_ENV=production` returns no `devOtp`
- [ ] `npm run test:ci` green; `npm run test:contract` green against **staging** backend with prod-like data

**Maps / third-party keys**
- [ ] Google Maps key (`GOOGLE_MAPS_API_KEY`) is **restricted**: Android app restriction (package `freshbhoj.com` + release **and** Play App Signing SHA-1), API restriction to Maps SDK for Android + Geocoding only; separate key from dev
- [ ] Geocoding calls from the client are quota-limited / billed alert set
- [ ] Firebase/FCM config files present for the release package; push test sent

**Signing**
- [ ] Release keystore (`freshbhoj.keystore`) credentials come from `~/.gradle/gradle.properties` (MYAPP_UPLOAD_*), not committed; AAB signed with upload key; Play App Signing enabled
- [ ] ProGuard/R8 on for release; smoke-test the release build (not just debug): login, order, maps, reels

**Google Play**
- [ ] Data safety form matches reality (phone, name, email, precise + approximate location, photos/videos, purchase history, device id/push token)
- [ ] Privacy policy URL live and linked in-app and in the listing
- [ ] **Account deletion**: in-app flow exists (Profile -> Delete account, OTP-confirmed) **and** a web URL for deletion requests is entered in the Play Console data-deletion section
- [ ] Target API level meets current Play requirement; 64-bit; permissions justified (`RECORD_AUDIO` for voice input, location only when in use)
- [ ] Content rating questionnaire, ads declaration, food-safety/FSSAI claims accurate, support email

**App Store**
- [ ] `NSLocationWhenInUseUsageDescription` present (yes); add `NSMicrophoneUsageDescription` + `NSSpeechRecognitionUsageDescription` if voice input ships on iOS; `NSPhotoLibraryUsageDescription` if any picker path needs it
- [ ] Privacy nutrition labels match data collected; App Tracking Transparency only if tracking
- [ ] In-app **account deletion** is easy to find (guideline 5.1.1(v)); sign-in demo account + OTP bypass notes in App Review notes (a reviewer cannot receive SMS: provide a test number/OTP on the production backend or review mode)
- [ ] Payments: COD/physical goods are exempt from IAP; no digital-goods purchases without IAP
- [ ] Screenshots for 6.7"/6.5"/5.5" and iPad if supported; age rating

**Post-release**
- [ ] Phased/staged rollout (Play 10 %, App Store phased); watch crash-free rate and `401`/`5xx` rates for 24 h
- [ ] Rollback plan: previous AAB/IPA retained, server feature flags

---

## 4. Regression matrix

Fill one row per device/OS pass. `P` pass, `F` fail (bug id), `-` not run. Minimum release bar: every cell in the **bold** rows, all P.

| Device | OS | Build | Fresh install + login | Browse -> cart -> order (COD) | Tracking + chat | Subscription wizard | Wallet/referral | Dark mode live toggle | Offline/slow | Permissions (loc/notif/gallery) | Deep link | Kitchen app: order lifecycle | Kitchen uploads | Logout / re-login |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **Pixel / stock Android, mid-range** | **Android 14** | | | | | | | | | | | | | |
| **Small 320 dp Android (e.g. Moto E)** | **Android 10-11** | | | | | | | | | | | | | |
| Samsung One UI (aggressive battery mgmt) | Android 13 | | | | | | | | | | | | | |
| Android 8-9 (minSdk edge) | Android 8/9 | | | | | | | | | | | | | |
| Android 15 (edge-to-edge) | Android 15 | | | | | | | | | | | | | |
| Android tablet / foldable | Android 13+ | | | | | | | | | | | | | |
| **iPhone (current)** | **iOS 18** | | | | | | | | | | | | | |
| **iPhone SE / small** | **iOS 16-17** | | | | | | | | | | | | | |
| iPhone with Dynamic Island + large text | iOS 17-18 | | | | | | | | | | | | | |
| iPad (if supported) | iPadOS 17 | | | | | | | | | | | | | |

Scenario extras to repeat on the bold rows: both-account phone chooser; banned/suspended login; token-expiry while offline; app upgrade from previous build; time zone != IST around midnight (subscription start date, IST day boundaries); font scale 200 %.

---

## 5. Known gaps (as of this document)

* No component/interaction tests (RNTL not installed). Screens are covered only by the render smoke test and by this manual plan.
* No end-to-end test runner (Detox/Maestro); manual plan stands in.
* Contract test checks GETs only; mutations (cart, orders, subscriptions) are untested automatically.
* Release flavours all read `.env` (see 3. Environment).
* iOS Info.plist has no microphone / speech usage strings; verify before shipping voice input on iOS.

## App status gate
`__tests__/appStatus/appStatus.test.ts` covers maintenance, minimum/latest version, soft-prompt-once and fail-open logic. The gate UI (`src/features/appStatus/AppStatusGate.tsx`) needs a manual device check: turn maintenance on in admin Settings > App availability, background and reopen the app.

## Kitchen feature batch
`__tests__/utils/kitchenW1b.test.ts` (timing validation parity with backend, new-order detection, export range check, ACCOUNT_SUSPENDED message) and `__tests__/api/kitchenClient.test.ts` (reason + support passed to the sign-out handler). The screens (review reply, closures, menu select/bulk bar, new-order banner, Share export, customer "Closed until"/reply) need a manual device check; no emulator was driven for this work.

## Push notifications and Offers
`__tests__/push/push.test.ts` covers the JS adapter. The native push library is not installed (see `docs/PUSH_NOTIFICATIONS.md`), so phone push is a manual check after the owner's native step. Without it, verify on a device: Admin > Broadcasts sends an offer, the Home bell badge updates within a minute, Notifications > Offers shows it (dark mode too), tapping opens the linked screen, and it turns read. The 5-tab segmented control must not truncate at 360 dp.

## Checkout features batch (W2F)

`__tests__/utils/checkoutW2f.test.ts`: tip parsing and bounds, tracking-poll backoff (10 s x1.5, doubles on failure, 60 s cap, stops at DELIVERED/CANCELLED), order-help form validation, GSTIN parity with the backend pattern, kitchen coupon form bounds and request body (IST day edges), What's New entry. The screens (tip chips, delivery-later day/time picker, Get help, tracking timeline/refund/ETA text, kitchen Coupons, Scheduled tab, GSTIN field, Invoice button) need a manual device check; no emulator was driven for this work.

### Performance runs
See `docs/PERFORMANCE.md`. A dev-flavour release build (`assembleDevRelease`, always with `ENVFILE=.env.e2e`) works against the local backend; run `scripts/perf-scenario.sh <label> <apk>`.
