#!/bin/sh
# 在模拟器里装上、打开、开一局、截图。由 CI 调用。
mkdir -p shots; adb shell settings put secure immersive_mode_confirmations confirmed; adb install -r release/EmberTower.apk || exit 1
adb logcat -c; adb shell am start -W -n com.ghostgorge.embertower/.MainActivity; sleep 35; adb exec-out screencap -p > shots/android.png
S=$(adb shell wm size | grep -o '[0-9]*x[0-9]*' | tail -1); W=${S%x*}; H=${S#*x}
adb shell input tap $((W/5)) $((H*735/1000)); sleep 4; adb exec-out screencap -p > shots/android2.png
adb shell input tap $((W/2)) $((H/2)); sleep 6; i=0; while [ $i -lt 45 ]; do adb shell input tap $((W/2)) $((H*88/100)); sleep 0.7; i=$((i+1)); done; sleep 5; adb exec-out screencap -p > shots/android3.png
adb shell pidof com.ghostgorge.embertower > shots/android.txt || exit 1
adb logcat -d | grep -E "CONSOLE|AndroidRuntime" | tail -40 >> shots/android.txt; adb shell dumpsys package com.google.android.webview | grep versionName >> shots/android.txt
if grep -q "Uncaught" shots/android.txt; then exit 1; fi; exit 0
