#!/bin/sh
# 在模拟器里装上、打开、点进游戏、截图。由 CI 调用。
mkdir -p shots; adb install -r release/EmberTower.apk || exit 1; adb logcat -c; adb shell am start -W -n com.ghostgorge.embertower/.MainActivity; sleep 35; adb exec-out screencap -p > shots/android.png
S=$(adb shell wm size | grep -o '[0-9]*x[0-9]*' | tail -1); W=${S%x*}; H=${S#*x}; adb shell input tap $((W/5)) $((H*72/100)); sleep 6; adb exec-out screencap -p > shots/android2.png
adb shell pidof com.ghostgorge.embertower > shots/android.txt || exit 1; adb logcat -d | grep -iE "chromium|AndroidRuntime" | tail -40 >> shots/android.txt; adb shell dumpsys package com.google.android.webview | grep versionName >> shots/android.txt; exit 0
