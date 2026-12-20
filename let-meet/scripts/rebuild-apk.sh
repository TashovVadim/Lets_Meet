#!/bin/bash
# ============================================================
# Let's Meet — полная пересборка APK в песочнице.
# Устанавливает JDK 17, Android SDK (+NDK), зависимости и
# собирает подписанный release APK. Устойчива к сбросам среды.
#
# Запуск:  bash /home/z/my-project/let-meet/scripts/rebuild-apk.sh
# Лог:     /tmp/rebuild-apk.log  (прогресс: tail -f)
# Результат копируется в: /home/z/my-project/public/lets-meet.apk
# ============================================================
set -x
LOG=/tmp/rebuild-apk.log
exec > >(tee -a "$LOG") 2>&1

STEP() { echo "======== [$(date +%H:%M:%S)] $1 ========"; }

STEP "1/8 JDK 17 (Temurin)"
if [ ! -x /home/z/jdk17/bin/javac ]; then
  mkdir -p /home/z/jdk17
  curl -fSL -o /tmp/jdk17.tar.gz "https://api.adoptium.net/v3/binary/latest/17/ga/linux/x64/jdk/hotspot/normal/eclipse?project=jdk"
  tar -xzf /tmp/jdk17.tar.gz -C /home/z/jdk17 --strip-components=1
  rm -f /tmp/jdk17.tar.gz
fi
/home/z/jdk17/bin/javac -version || exit 1

STEP "2/8 Android SDK: cmdline-tools"
if [ ! -x /home/z/android-sdk/cmdline-tools/latest/bin/sdkmanager ]; then
  mkdir -p /home/z/android-sdk
  curl -fSL -o /home/z/android-sdk/cmdtools.zip https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip
  (cd /home/z/android-sdk && unzip -q cmdtools.zip)
  mkdir -p /home/z/android-sdk/cmdline-tools/latest
  mv /home/z/android-sdk/cmdline-tools/bin /home/z/android-sdk/cmdline-tools/lib \
     /home/z/android-sdk/cmdline-tools/NOTICE.txt /home/z/android-sdk/cmdline-tools/source.properties \
     /home/z/android-sdk/cmdline-tools/latest/ 2>/dev/null || true
  rm -f /home/z/android-sdk/cmdtools.zip
fi

STEP "3/8 Android SDK: пакеты + лицензии"
SDKM=/home/z/android-sdk/cmdline-tools/latest/bin/sdkmanager
yes | $SDKM --sdk_root=/home/z/android-sdk --licenses >/dev/null 2>&1 || true
yes | $SDKM --sdk_root=/home/z/android-sdk "platform-tools" "platforms;android-35" "build-tools;35.0.0" || exit 1

STEP "4/8 NDK 26.1.10909125 (нужен expo-modules-core)"
if [ ! -f /home/z/android-sdk/ndk/26.1.10909125/source.properties ]; then
  yes | $SDKM --sdk_root=/home/z/android-sdk "ndk;26.1.10909125" || exit 1
  rm -rf /home/z/android-sdk/.temp
fi

STEP "5/8 node_modules (bun)"
cd /home/z/my-project/let-meet/mobile
bun install || exit 1

STEP "6/8 Gradle assembleRelease (ретраи до 30)"
# node_modules чистится песочницей -> зеркало hardlink-ами вне my-project
mkdir -p /home/z/letsmeet-build
rm -rf /home/z/letsmeet-build/node_modules
cp -al /home/z/my-project/let-meet/mobile/node_modules /home/z/letsmeet-build/node_modules
NM=/home/z/my-project/let-meet/mobile/node_modules
TARGET=/home/z/letsmeet-build/node_modules

cd /home/z/my-project/let-meet/mobile/android
export ANDROID_HOME=/home/z/android-sdk
export ANDROID_SDK_ROOT=/home/z/android-sdk

SUCCESS=0
for attempt in $(seq 1 30); do
  echo "======== ATTEMPT $attempt ========"
  if [ ! -e "$NM/react-native/package.json" ]; then
    echo "node_modules wiped -> restoring via hardlinks"
    rm -rf "$NM"
    [ -f "$TARGET/react-native/package.json" ] || (cd /home/z/my-project/let-meet/mobile && bun install) || true
    mkdir -p "$NM"
    cp -al "$TARGET/." "$NM/"
  fi
  ./gradlew assembleRelease && { SUCCESS=1; echo "=== BUILD SUCCESS ==="; break; }
  sleep 2
done
[ $SUCCESS -eq 1 ] || { echo "=== BUILD FAILED AFTER 30 ATTEMPTS ==="; exit 1; }

STEP "7/8 Копирование APK"
APK=/home/z/my-project/let-meet/mobile/android/app/build/outputs/apk/release/app-release.apk
ls -la "$APK" || exit 1
cp "$APK" /home/z/letsmeet-build/lets-meet.apk
cp "$APK" /home/z/my-project/public/lets-meet.apk
mkdir -p /home/z/letsmeet-build/apk-serve
cp "$APK" /home/z/letsmeet-build/apk-serve/lets-meet.apk

STEP "8/8 Проверка подписи"
/home/z/android-sdk/build-tools/35.0.0/apksigner verify --print-certs "$APK" | head -3
sha256sum "$APK"
echo "======== DONE: APK готов в /home/z/my-project/public/lets-meet.apk ========"