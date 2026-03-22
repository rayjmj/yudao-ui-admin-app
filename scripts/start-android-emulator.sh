#!/usr/bin/env bash
# 若无已连接设备/模拟器，则自动启动第一个 AVD，再执行 npm run android

set -e
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$PROJECT_DIR"

# 解析 Android SDK 路径：ANDROID_HOME > android/local.properties > 默认
if [ -n "$ANDROID_HOME" ] && [ -d "$ANDROID_HOME" ]; then
  SDK="$ANDROID_HOME"
elif [ -f "android/local.properties" ]; then
  SDK=$(grep 'sdk.dir=' android/local.properties | sed 's|sdk.dir=||' | tr -d '\r')
  if [ -z "$SDK" ] || ! [ -d "$SDK" ]; then
    SDK=""
  fi
fi
if [ -z "$SDK" ] || ! [ -d "$SDK" ]; then
  SDK="$HOME/Library/Android/sdk"
fi
if ! [ -d "$SDK" ]; then
  echo "Android SDK 未找到。请设置 ANDROID_HOME 或配置 android/local.properties 中的 sdk.dir"
  exit 1
fi

# 关键：把脚本解析到的 SDK 路径显式传给后续 Gradle/Expo 进程
# 避免在 local.properties 缺失时出现 "SDK location not found"
export ANDROID_HOME="$SDK"
export ANDROID_SDK_ROOT="$SDK"

ADB="$SDK/platform-tools/adb"
EMULATOR="$SDK/emulator/emulator"

# 是否已有可用设备（过滤掉无法连接的僵尸 emulator）
LIVE_DEVICES=0
while IFS= read -r dev; do
  [ -z "$dev" ] && continue
  if "$ADB" -s "$dev" shell echo ok 2>/dev/null | grep -q ok; then
    LIVE_DEVICES=$((LIVE_DEVICES + 1))
  fi
done < <("$ADB" devices 2>/dev/null | grep -E 'device$' | awk '{print $1}')

if [ "$LIVE_DEVICES" -gt 0 ]; then
  echo "已检测到设备/模拟器，直接运行 Android 构建..."
  exec npx expo run:android
fi

# 列出 AVD
AVDS=$("$EMULATOR" -list-avds 2>/dev/null)
if [ -z "$AVDS" ]; then
  echo "未找到 AVD。请在 Android Studio 的 Device Manager 中创建一个模拟器。"
  exit 1
fi

AVD=$(echo "$AVDS" | head -1)
echo "未检测到已启动的模拟器，正在启动: $AVD"
"$EMULATOR" -avd "$AVD" &
EMU_PID=$!

# 等待设备出现
echo "等待模拟器就绪..."
"$ADB" wait-for-device

# 等待启动完成（boot_completed）
while [ "$("$ADB" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" != "1" ]; do
  sleep 2
done
echo "模拟器已就绪，开始构建并安装..."
disown $EMU_PID 2>/dev/null || true

exec npx expo run:android
