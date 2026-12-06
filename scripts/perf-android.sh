#!/usr/bin/env bash
# Repeatable Android perf measurements for FreshBhoj (emulator or device).
#
#   scripts/perf-android.sh start [runs]            cold + warm start (am start -W)
#   scripts/perf-android.sh scroll <label> [n] [dir] [ms]
#         reset gfxinfo, swipe the CURRENT screen n times (dir: up|down|left|right), print janky %/percentiles
#   scripts/perf-android.sh mem [seconds] [interval]    sample PSS (TOTAL, Graphics, Native Heap) while you scroll
#   scripts/perf-android.sh reels <n> [ms]          fast vertical swipes on the reel viewer + mem before/after
#
# Env: APP_ID (default freshbhoj.com.dev), ACTIVITY (com.freshbhoj.MainActivity), ADB.
# Navigate to the screen under test first (see docs/PERFORMANCE.md); the script never taps UI.
set -euo pipefail
ADB="${ADB:-$HOME/Library/Android/sdk/platform-tools/adb}"
APP_ID="${APP_ID:-freshbhoj.com.dev}"
ACTIVITY="${ACTIVITY:-com.freshbhoj.MainActivity}"
cmd="${1:-help}"; shift || true

size() { "$ADB" shell wm size | tail -1 | sed 's/.*: //'; }
W=$(size | cut -dx -f1); H=$(size | cut -dx -f2)

stats() { # label
  "$ADB" shell dumpsys gfxinfo "$APP_ID" | awk -v label="$1" '
    /Total frames rendered/ {tot=$4}
    /Janky frames:/ {j=$3; gsub(/[()%]/,"",$4); jp=$4}
    /50th percentile/ {p50=$3} /90th percentile/ {p90=$3} /95th percentile/ {p95=$3} /99th percentile/ {p99=$3}
    /Number Missed Vsync/ {mv=$4} /Number Slow UI thread/ {ui=$5}
    END {printf "%-22s frames=%s janky=%s (%s%%) p50=%s p90=%s p95=%s p99=%s slowUI=%s missedVsync=%s\n", label, tot, j, jp, p50, p90, p95, p99, ui, mv}'
}

pss() { "$ADB" shell dumpsys meminfo "$APP_ID" | awk '/TOTAL PSS:/ {print "totalPss_kb=" $3} /Graphics:/ {print "graphics_kb=" $2} /Native Heap:/ {print "native_kb=" $3}' | tr '\n' ' '; echo; }

case "$cmd" in
  start)
    runs="${1:-5}"
    for i in $(seq 1 "$runs"); do
      "$ADB" shell am force-stop "$APP_ID"; sleep 1
      echo -n "cold $i: "; "$ADB" shell am start -W -n "$APP_ID/$ACTIVITY" | awk '/TotalTime/ {t=$2} /WaitTime/ {w=$2} END {print "TotalTime=" t "ms WaitTime=" w "ms"}'
      sleep 4
      "$ADB" shell input keyevent KEYCODE_HOME; sleep 1
      echo -n "warm $i: "; "$ADB" shell am start -W -n "$APP_ID/$ACTIVITY" | awk '/TotalTime/ {t=$2} /ThisTime/ {th=$2} END {print "TotalTime=" t "ms ThisTime=" th "ms"}'
      sleep 2
    done ;;
  scroll)
    label="${1:?label}"; n="${2:-20}"; dir="${3:-up}"; ms="${4:-350}"
    cx=$((W/2)); cy=$((H/2)); d=$((H/3)); dx=$((W/3))
    "$ADB" shell dumpsys gfxinfo "$APP_ID" reset >/dev/null
    for i in $(seq 1 "$n"); do
      case "$dir" in
        up)    "$ADB" shell input swipe $cx $((cy+d)) $cx $((cy-d)) "$ms" ;;
        down)  "$ADB" shell input swipe $cx $((cy-d)) $cx $((cy+d)) "$ms" ;;
        left)  "$ADB" shell input swipe $((cx+dx)) $cy $((cx-dx)) $cy "$ms" ;;
        right) "$ADB" shell input swipe $((cx-dx)) $cy $((cx+dx)) $cy "$ms" ;;
      esac
    done
    stats "$label" ;;
  mem)
    secs="${1:-30}"; every="${2:-5}"
    for t in $(seq 0 "$every" "$secs"); do echo -n "t=${t}s "; pss; sleep "$every"; done ;;
  reels)
    n="${1:-50}"; ms="${2:-180}"
    cx=$((W/2)); echo -n "before: "; pss
    "$ADB" shell dumpsys gfxinfo "$APP_ID" reset >/dev/null
    for i in $(seq 1 "$n"); do
      "$ADB" shell input swipe $cx $((H*3/4)) $cx $((H/4)) "$ms"; sleep 0.25
      if [ $((i % 25)) -eq 0 ]; then echo -n "after $i: "; pss; fi
    done
    stats "reels x$n" ;;
  *) sed -n 2,12p "$0" ;;
esac
