#!/bin/sh
# Builds dist/biu-nav.apk without Gradle. Ubuntu/Debian:
#   apt install openjdk-17-jdk-headless aapt apksigner zipalign dalvik-exchange libandroid-23-java
set -e
cd "$(dirname "$0")"
JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
B=build; rm -rf $B; mkdir -p $B/assets $B/classes ../dist
for f in index.html rubik.css campus.js i18n.js map.webp area.webp ground.webp tree.webp engine.js street.js app.js icon.svg manifest.webmanifest voice-he.bin voice-he.json voice-en.bin voice-en.json voice-ar.bin voice-ar.json voice-am.bin voice-am.json; do cp ../public/$f $B/assets/; done
javac -nowarn -source 8 -target 8 -bootclasspath "$JAR" -d $B/classes $(find src -name '*.java')
dalvik-exchange --dex --min-sdk-version=24 --output=$B/classes.dex $B/classes
aapt package -f -M AndroidManifest.xml -S res -A $B/assets -I "$JAR" -F $B/raw.apk
(cd $B && aapt add raw.apk classes.dex >/dev/null)
zipalign -f 4 $B/raw.apk $B/aligned.apk
# Test key. For Google Play, or any real distribution, sign with a private key of your own.
[ -f test.keystore ] || keytool -genkeypair -keystore test.keystore -storepass android -keypass android -alias test -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=biu-nav test"
apksigner sign --ks test.keystore --ks-pass pass:android --min-sdk-version 24 --out ../dist/biu-nav.apk $B/aligned.apk
rm -rf $B ../dist/biu-nav.apk.idsig; ls -l ../dist/biu-nav.apk
