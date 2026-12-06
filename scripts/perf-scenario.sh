#!/usr/bin/env bash
# Guest-mode scenario: install APK, skip onboarding, scroll Home, Food Feed, reel viewer ping-pong, sample PSS. Usage: scripts/perf-scenario.sh <label> <apk>
ADB=~/Library/Android/sdk/platform-tools/adb
S="$(cd "$(dirname "$0")" && pwd)/perf-android.sh"
label=$1; apk=$2
$ADB uninstall freshbhoj.com.dev >/dev/null 2>&1
$ADB install -r "$apk" | tail -1
$ADB reverse tcp:8081 tcp:8081 >/dev/null
$ADB shell am start -n freshbhoj.com.dev/com.freshbhoj.MainActivity >/dev/null; sleep 6
$ADB shell input tap 977 141; sleep 3; $ADB shell input tap 947 176; sleep 12
"$S" scroll "$label Home up" 14 up 300
"$S" scroll "$label Home down" 14 down 300
$ADB shell input tap 540 2225; sleep 8
"$S" scroll "$label FoodFeed up" 10 up 400
"$S" scroll "$label FoodFeed down" 10 down 400
"$S" scroll "$label FoodFeed up2" 10 up 400
sleep 3; $ADB shell input tap 540 1000; sleep 6   # wait out the fling first, or the tap only stops the list
echo "--- reel viewer ping-pong"
$ADB shell dumpsys gfxinfo freshbhoj.com.dev reset >/dev/null
echo -n "mem start: "; "$S" mem 0 1 | tail -1
for round in 1 2 3 4; do
  for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14; do $ADB shell input swipe 540 1800 540 600 120; sleep 0.3; done
  echo -n "mem up round $round: "; "$S" mem 0 1 | tail -1
  for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14; do $ADB shell input swipe 540 600 540 1800 120; sleep 0.3; done
done
$ADB shell dumpsys gfxinfo freshbhoj.com.dev | awk '/Total frames rendered/ {t=$4} /Janky frames:/ {j=$3; gsub(/[()%]/,"",$4); jp=$4} /50th percentile/ {p50=$3} /90th percentile/ {p90=$3} /95th percentile/ {p95=$3} /99th percentile/ {p99=$3} END {print "'$label' reel pingpong ~168 swipes: frames=" t " janky=" j " (" jp "%) p50=" p50 " p90=" p90 " p95=" p95 " p99=" p99}'
echo -n "mem end: "; "$S" mem 0 1 | tail -1
