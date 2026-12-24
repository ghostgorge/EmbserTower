#!/bin/sh
# 打包安卓：dist/index.html → release/EmberTower.apk。不用 Gradle。
# Ubuntu/Debian：apt install aapt apksigner zipalign android-sdk-platform-23 default-jdk
# D8 编译器：设 R8_JAR 指向 r8lib.jar（https://storage.googleapis.com/r8-releases/raw/8.5.35/r8lib.jar）；没设会自动下载
# 签名：第一次会生成 release/embertower.keystore。以后更新必须用同一个文件签名，否则手机装不上新版，请自己保管好，不要提交到仓库。
set -e; cd "$(dirname "$0")"; ROOT=$(cd ../.. && pwd); B=build; OUT="$ROOT/release/EmberTower.apk"; VER=$(node -p "require('$ROOT/package.json').version"); CODE=$(node -p "'$VER'.split('.').reduce((a,b)=>a*100+ +b,0)")
JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}; [ -f "$JAR" ] || { echo "找不到 android.jar，请设 ANDROID_JAR"; exit 1; }
rm -rf $B; mkdir -p $B/assets $B/classes $B/stubs $B/dex "$ROOT/release"; cp "$ROOT/dist/index.html" $B/assets/
R8=${R8_JAR:-$B/r8.jar}; [ -f "$R8" ] || curl -fsSL -o "$R8" https://storage.googleapis.com/r8-releases/raw/8.5.35/r8lib.jar
javac -nowarn --release 8 -cp "$JAR" -d $B/stubs $(find stubs -name '*.java') 2>&1 | grep -v -i warning || true
javac -nowarn --release 8 -cp "$JAR:$B/stubs" -d $B/classes $(find java -name '*.java') 2>&1 | grep -v -i warning || true
java -cp "$R8" com.android.tools.r8.D8 --release --min-api 24 --lib "$JAR" --classpath $B/stubs --output $B/dex $(find $B/classes -name '*.class')
aapt package -f -M AndroidManifest.xml -S res -A $B/assets -I "$JAR" -F $B/raw.apk --min-sdk-version 24 --target-sdk-version 34 --version-code "$CODE" --version-name "$VER" --auto-add-overlay
(cd $B/dex && aapt add ../raw.apk classes.dex > /dev/null); zipalign -f -p 4 $B/raw.apk $B/aligned.apk
KS=${KEYSTORE:-$ROOT/release/embertower.keystore}; PASS=${KEYSTORE_PASS:-embertower}
[ -f "$KS" ] || keytool -genkeypair -keystore "$KS" -alias ember -keyalg RSA -keysize 2048 -validity 20000 -storepass "$PASS" -keypass "$PASS" -dname "CN=EmberTower" 2>/dev/null
apksigner sign --ks "$KS" --ks-pass "pass:$PASS" --out "$OUT" $B/aligned.apk; rm -f "$OUT.idsig"; apksigner verify --verbose "$OUT" | head -4; ls -l "$OUT"
