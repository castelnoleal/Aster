#!/usr/bin/env bash
set -euo pipefail
mkdir -p smoke-results
pkg=com.castelnoleal.asterai
capture() {
  adb logcat -d -v threadtime > smoke-results/logcat.txt 2>&1 || true
  adb logcat -b crash -d -v threadtime > smoke-results/crash.txt 2>&1 || true
  adb shell dumpsys activity activities > smoke-results/activities.txt 2>&1 || true
  adb exec-out screencap -p > smoke-results/screen.png 2>/dev/null || true
  cat smoke-results/crash.txt
  grep -E 'ReactNativeJS|FATAL EXCEPTION|AndroidRuntime|Fatal signal|Unable to instantiate|UnsatisfiedLinkError' smoke-results/logcat.txt | tail -120 || true
}
trap capture EXIT
mapfile -t apks < <(find preview-artifact -type f -name '*.apk')
if [[ "${#apks[@]}" != 1 ]]; then
  printf 'Expected one standalone APK; found %s\n' "${#apks[@]}"
  exit 1
fi
adb install "${apks[0]}"
adb shell pm clear "$pkg"
adb logcat -c
component="$(adb shell cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER "$pkg" | tr -d '\r' | tail -1)"
echo "Resolved launcher: $component"
[[ "$component" == "$pkg/"* ]]
adb shell am start -W -n "$component" | tee smoke-results/launch.txt
for i in {1..6}; do
  sleep 5
  if ! adb shell pidof "$pkg" | grep -Eq '[0-9]'; then
    echo "::error::Aster process terminated during cold launch"
    exit 1
  fi
done
adb shell dumpsys activity activities | grep -E 'mResumedActivity|topResumedActivity' | tee smoke-results/resumed.txt
grep -F "$pkg" smoke-results/resumed.txt
adb logcat -b crash -d > smoke-results/crash.txt
if grep -E 'FATAL EXCEPTION|Fatal signal' smoke-results/crash.txt; then
  echo "::error::Crash detected during launch"
  exit 1
fi
echo "Aster remained alive and foregrounded for 30 seconds."
