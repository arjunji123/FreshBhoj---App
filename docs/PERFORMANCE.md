# Performance

Owner's rule: the app must feel smooth, every image is already there when the screen shows (or a branded
placeholder is), and reels never show a loading screen while scrolling.

## Budgets (release build, Android)

| Metric | Budget |
|---|---|
| Janky frames while scrolling Home / Feed / Reels | < 5 % on a real device (emulator numbers are worse, compare before/after only) |
| Cold start (`am start -W` TotalTime) | < 1.5 s on mid-range hardware |
| Reel switch | never a spinner or blank frame: poster is visible instantly, video fades in over it |
| Players alive in the reel viewer | at most 4 (active + 2 hot ahead + 1 kept behind), constant over any scroll length |
| Memory over a long reel scroll | no growth trend (PSS after N swipes within a few MB of the start) |
| Remote image without a picture | never a blank box: branded tile |

Debug builds are 5-10x slower than release; never judge performance on them.

## Measuring (repeatable)

```bash
# 1. Build a release-like variant of the dev flavour (Hermes, minified, local backend via .env.e2e)
export JAVA_HOME=~/.gradle/jdks/eclipse_adoptium-17-aarch64-os_x.2/jdk-17.0.20.1+1/Contents/Home ANDROID_HOME=~/Library/Android/sdk
cd android && ENVFILE=.env.e2e ./gradlew app:assembleDevRelease -PreactNativeArchitectures=arm64-v8a
adb install -r app/build/outputs/apk/dev/release/app-dev-release.apk
# ALWAYS pass ENVFILE: without it the build points at the live API.

# 2. Navigate to the screen under test, then
scripts/perf-android.sh start 3            # cold/warm start
scripts/perf-android.sh scroll "Home" 14 up 300
scripts/perf-android.sh reels 50 180       # reel viewer swipes + PSS samples
scripts/perf-android.sh mem 60 10          # PSS over time
node scripts/check-media-urls.mjs          # HEAD every media URL the dev API returns
adb shell cmd netd / emulator console: `network speed edge|gsm|umts`, `network delay umts` for throttling
```

A dev-flavour release build needs cleartext HTTP to 10.0.2.2; `android/app/src/devRelease/AndroidManifest.xml`
provides it (the merged manifest otherwise came out `usesCleartextTraffic=false`).

## What changed

### Images
* `src/utils/imageUrl.ts` `imageUrl(url, {width,height,fit})`: Cloudinary URLs get `c_fill,g_auto,w,h` merged into the stored
  `f_auto,q_auto` component (idempotent, widths bucketed, dpr capped at 3, max 1440 px). Non-Cloudinary, local and `file://` URLs pass
  through. SVG / dicebear placeholders count as "no picture" (Fresco cannot draw SVG).
* `src/components/OptimizedImage.tsx`: the only way to render a remote picture (a jest guard fails on raw `<Image source={{uri}}>`).
  Instant brand-wash background, native `fadeDuration`, one retry after 700 ms, then a branded fallback tile (or custom fallback).
  Null/empty URLs go straight to the fallback. ~50 call sites converted, with explicit width/height where the style is a percentage.
* `src/utils/imagePrefetch.ts`: deduped `Image.prefetch` using the same URL builder, so prefetched bytes are the exact cache entry the
  visible image requests. Used for Home warm-up (`useWarmHomeImages`), the next feed rows, the next 5 reel posters and the next 3
  story frames.
* Backend additive fields are used: `thumbnailUrl` (meals, 400 px), `logoThumbUrl`, `coverThumbUrl`, reel `posterUrl` / `streamUrl`.
* Caching library decision: no react-native-fast-image / expo-image. RN `Image` on Android is Fresco with a disk cache and Cloudinary
  sends `immutable, max-age=2592000`; a native dependency would add build risk for no measurable gain.
* Reel placeholder root cause: reels uploaded while Cloudinary is off (dev) have `thumbnailUrl: null` and a dicebear `.svg` video URL.
  `reelPosterUri()` falls through posterUrl, thumbnailUrl, video first frame, dish photo, kitchen logo, branded tile.

### Reels
* `react-native-video@6.20.0` added (there was no player before; reels were posters with a fake progress bar).
* `src/features/foodfeed/preloadWindow.ts` (pure, unit tested): active plays; next 2 are mounted paused (hot, buffering); previous 1 kept;
  posters prefetched for the next 5; next page requested when 5 remain. Everything else has no player.
* `ReelVideo.tsx`: `bufferConfig` for fast start (500 ms to play, 8 s max ahead, no back buffer, 200 MB disk cache), textureView, poster stays
  under the video until `onReadyForDisplay`, silent fallback to the poster on error. Plays `streamUrl` (720 px) when the API sends it.
* `ReelCard` memoised with stable handlers, decoder-driven progress (no 100 ms setState timer), mute button; `ReelViewer` pauses on app
  background / blur, FlatList `windowSize=5`, `getItemLayout`, `minimumViewTime`, `removeClippedSubviews`.
* Pagination uses the server cursor (`meta.nextCursor`) for reels and meals with page-number fallback (`src/api/pagination.ts`).
  Stories rail asks for `limit=60`.

### JS thread and network
* Metro `inlineRequires`, babel strips `console.log/info/debug` in production.
* React Query `focusManager` wired to `AppState`: polling (orders, chat, notifications, partner dashboard) now pauses in the background.
* Food Feed rows memoised; handlers stable; FlatList tuned.
* Already good (kept): persisted query cache (stale-while-revalidate), 4xx-aware retry, optimistic likes/cart.

## Results

Emulator `FreshBhoj_API37` (arm64, software GPU, slower than a phone), release-like `devRelease` build, guest mode, local backend,
`scripts/perf-scenario.sh`. Baseline = HEAD before this work; "after" = this work.

| Scenario (gfxinfo) | Before | After |
|---|---|---|
| Home scroll up, janky frames | 15.1 % (p90 44 ms, p99 81 ms) | 15.8 % (p90 34 ms, p99 77 ms) |
| Home scroll down, janky frames | 66.7 % (p90 150 ms, p99 250 ms, 62 missed vsync) | 9.4 % (p90 32 ms, p99 61 ms, 1 missed vsync) |
| Food Feed scroll up / down / up, direct to Feed (4) | 38.6 % / 2.4 % / 76.3 % (p90 20 / 25 / 77 ms, p99 28 / 32 / 85 ms) | 22.4 % / 0 % / 4.5 % (p90 18 / 18 / 23 ms, p99 19 / 19 / 26 ms) |
| Food Feed after scrolling Home first (full `perf-scenario.sh`) | did not finish: emulator graphics hung at the Feed in 3 of 3 runs | 21.0 % / 0 % / 5.8 % (p99 19 ms) |
| Reel viewer, 112 swipes ping-pong over 16 reels (5) | 5.6 % janky, p90 21 ms, p99 29 ms (**posters only, no video**) | 22.1 % and 24.4 % janky (2 runs), p90 23-24 ms, p99 48 ms (real video playing) |
| PSS over the reel run | 498 MB, then 540, 565, 573, 578 MB; 575 MB at the end | 520 MB, then 549, 572, 573, 586 MB; 597 MB at the end |
| Release APK size (arm64) | 47.93 MB | 47.98 MB (+react-native-video); 46.17 MB after removing the duplicate/unused fonts |

(4) Install, skip onboarding, open Food Feed without scrolling Home, wait 45 s, then 10 swipes per pass (`perf-android.sh scroll`, 400 ms).
Same steps and same emulator boot for both builds, one run each. In the "before" build the first reel's poster was still a dark box after
45 s. Baseline = commit `2853b1d` (parent of the perf commit) plus only the `devRelease` cleartext manifest, without which it cannot
reach the local API.
(5) The viewer is opened from the Feed, then 4 rounds of 14 swipes up + 14 down. This is **not like for like**: the old viewer drew a still
poster with a fake progress bar, the new one decodes video on the emulator. The higher jank is the price measured here and needs a check
on a physical phone. PSS was still rising slightly at the end (about 10 MB in the last round), so a longer soak is worth doing. An earlier
figure of 1.55 % for this row is withdrawn as unreliable: the scripted tap can land while the Feed is still flinging, and the swipes then
scroll the Feed instead of the viewer (a run where that happened measured 0.75 %). `perf-scenario.sh` now waits before tapping.
Home rows were re-run on 2026-12-07 and agree in direction (Home down: before 84-87 %, after 6.5 %).

Notes: the first scroll after launch includes JIT/cache warm-up, so "up" numbers are noisier than "down". Emulator numbers are worse than
a phone; the budgets above apply to devices. Cold start `am start -W` was 0.3-1.1 s in both (it measures to first activity, not first JS paint).
The reel viewer was measured on the dev DB with only 16 reels, so the 100-reel scroll is simulated by ping-pong (players are created and
released on each pass, which is what a long scroll does); `preloadWindow.test.ts` proves the player count is bounded for any index.

Not measured / not achievable here: throttled-network runs (emulator hung repeatedly under host memory pressure), a physical device, iOS. Dark mode was checked on Food Feed (live switch, images present).

## Known follow-ups
* Backend: create eager 720p renditions at upload (an on-the-fly `w_720,vc_h264` derivative took 3.7 s on first request, `no-store`).
  The new `streamUrl` should be pre-generated for the same reason.
* APK: about 15 MB of fonts are linked, some unused (MochiyPopOne 5 MB, ABeeZee, 16 PlusJakartaSans files).
* Partner-dashboard polling still runs while its tab is blurred (only background pause is done).
* `android/app/freshbhoj.keystore` and its passwords in `gradle.properties` are in the repo (security).
