#!/bin/sh
# 一键构建并启动 iOS 模拟器：自动启动 Metro（热更新）+ xcodebuild 构建 + simctl 安装
# 使用前请先：xcrun simctl list devices available 确认有模拟器

set -e
cd "$(dirname "$0")/.."
ROOT="$PWD"
IOS="$ROOT/ios"
BUNDLE_ID="com.yudao.uiadmin.app"

# 若 Metro 未运行则后台启动（端口 8081）
if ! lsof -i :8081 2>/dev/null | grep -q LISTEN; then
  echo "启动 Metro..."
  nohup npm start > /tmp/metro-ios.log 2>&1 &
  sleep 6
fi

# 取第一个可用的 iPhone 模拟器 UDID
DEVICE_UDID=$(xcrun simctl list devices available | grep 'iPhone' | head -1 | sed -n 's/.*(\([A-F0-9-]\{8\}-[A-F0-9-]\{4\}-[A-F0-9-]\{4\}-[A-F0-9-]\{4\}-[A-F0-9-]\{12\}\)).*/\1/p')
if [ -z "$DEVICE_UDID" ]; then
  echo "未找到可用 iPhone 模拟器，请执行: xcrun simctl list devices available"
  exit 1
fi
echo "使用模拟器 UDID: $DEVICE_UDID"

# 若模拟器未启动则启动
xcrun simctl boot "$DEVICE_UDID" 2>/dev/null || true
open -a Simulator

# 使用 generic destination 构建（避免 xcodebuild 报找不到具体设备）
# EXCLUDED_ARCHS 由 Podfile post_install 统一处理（WechatOpenSDK 模拟器兼容）
echo "正在构建 (generic/platform=iOS Simulator)..."
export ENTERPRISE_REPOSITORY="${ENTERPRISE_REPOSITORY:-https://maven.aliyun.com/repository/central}"
# 自动检测 scheme 名（prebuild 可能生成 App 或 app）
SCHEME=$(xcodebuild -workspace "$IOS/App.xcworkspace" -list 2>/dev/null | grep -E '^\s+(App|app)$' | head -1 | xargs)
SCHEME="${SCHEME:-app}"
xcodebuild -workspace "$IOS/App.xcworkspace" -configuration Debug -scheme "$SCHEME" \
  -destination 'generic/platform=iOS Simulator' build \
  -quiet 2>/dev/null || xcodebuild -workspace "$IOS/App.xcworkspace" -configuration Debug -scheme "$SCHEME" \
  -destination 'generic/platform=iOS Simulator' build

# 查找构建产物 .app（取最近一次构建，兼容 App.app 或 app.app）
APP_PATH=$(find "$HOME/Library/Developer/Xcode/DerivedData" -path "*/Debug-iphonesimulator/*.app" -name "*.app" -not -name "*.dSYM" -maxdepth 5 -type d 2>/dev/null | xargs ls -td 2>/dev/null | head -1)
if [ -z "$APP_PATH" ] || [ ! -d "$APP_PATH" ]; then
  echo "未找到构建产物 .app，请检查 DerivedData"
  exit 1
fi
echo "安装到模拟器: $APP_PATH"
xcrun simctl install "$DEVICE_UDID" "$APP_PATH"
xcrun simctl launch "$DEVICE_UDID" "$BUNDLE_ID"
echo "已启动。Metro 已运行，支持热更新。"
