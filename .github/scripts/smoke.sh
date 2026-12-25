#!/usr/bin/env bash
# Install an APK on the running emulator, start it, press two buttons, and fail if it crashes, leaves the front
# or does not react. Usage: smoke.sh <apk> <output folder>
set -uo pipefail
APK=$1; OUT=$2; mkdir -p "$OUT"; RC=0
AAPT="$ANDROID_HOME/build-tools/$(ls "$ANDROID_HOME/build-tools" | sort -V | tail -1)/aapt2"
PKG=$("$AAPT" dump badging "$APK" | sed -n "s/^package: name='\([^']*\)'.*/\1/p")
[ -n "$PKG" ] || { echo "no package name in $APK"; exit 1; }
bad() { echo "::error::$1"; RC=1; }
shot() { adb exec-out screencap -p > "$OUT/$1.png"; }
ui() { adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb exec-out cat /sdcard/ui.xml > "$OUT/ui.xml"; }
# The first reading after a change can come back empty, so look up to 5 times.
has() { for _ in 1 2 3 4 5; do ui; grep -qF "$1" "$OUT/ui.xml" && return 0; sleep 2; done; return 1; }
# Press the element whose text is $1; scroll down up to 8 times to find it.
press() {
  # An open keyboard covers half the page and would catch the swipes: Back closes it.
  adb shell dumpsys input_method | grep -q "mInputShown=true" && { adb shell input keyevent 4; sleep 1; }
  for _ in 1 2 3 4 5 6 7 8; do
    ui
    XY=$(python3 - "$OUT/ui.xml" "$1" <<'PY'
import re, sys, xml.etree.ElementTree as E
try: nodes = E.parse(sys.argv[1]).iter('node')
except E.ParseError: nodes = []
for n in nodes:
    if sys.argv[2] in (n.get('text'), n.get('content-desc')):
        a, b, c, d = map(int, re.findall(r'-?\d+', n.get('bounds')))
        if d - b > 20 and c - a > 20: print((a + c) // 2, (b + d) // 2); break
PY
)
    if [ -n "$XY" ]; then adb shell input tap $XY; sleep 2; return 0; fi
    adb shell input swipe 540 1400 540 700 400; sleep 1
  done
  return 1
}
adb install -r "$APK" || exit 1
adb logcat -c
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 >/dev/null
sleep 12; shot 1-start
has "Form to Google Sheet" || bad "The page heading is not on screen"
if press "Submit sample form"; then shot 2-form-errors; has "Please enter a name." || bad "The empty form shows no error"; else bad "Submit button not found"; fi
if press "Copy n8n workflow (.json)"; then shot 3-copied; has "Workflow copied." || bad "The copy button does not work"; else bad "Copy button not found"; fi
adb logcat -d > "$OUT/logcat.txt"
if grep -q "Process: $PKG" "$OUT/logcat.txt"; then bad "The app crashed"; grep -A20 "FATAL EXCEPTION" "$OUT/logcat.txt" | sed -n 1,40p; fi
adb shell pidof "$PKG" >/dev/null || bad "The app is not running at the end"
FRONT=$(adb shell dumpsys activity activities | grep -E "ResumedActivity" || true)
[[ "$FRONT" == *"$PKG/"* ]] || bad "The app is not in front"
echo "smoke $PKG rc=$RC"; exit $RC
