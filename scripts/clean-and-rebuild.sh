#!/bin/sh
# 全量清理并重建：适用于「清各种缓存再运行也不报错」的完整流程
# 执行：sh scripts/clean-and-rebuild.sh
# 或：npm run clean:full

set -e
cd "$(dirname "$0")/.."
ROOT="$PWD"

echo "=== 1/6 清理 Metro 缓存 ==="
rm -rf "$ROOT/.expo" 2>/dev/null || true
rm -rf "$ROOT/node_modules/.cache" 2>/dev/null || true

echo "=== 2/6 清理 iOS 构建产物 ==="
rm -rf "$ROOT/ios/build" 2>/dev/null || true
rm -rf "$HOME/Library/Developer/Xcode/DerivedData/App-"* 2>/dev/null || true

echo "=== 3/6 清理并重新 prebuild iOS ==="
rm -rf "$ROOT/ios"
npx expo prebuild --platform ios --clean

echo "=== 4/6 安装 Pods ==="
cd "$ROOT/ios" && pod install && cd "$ROOT"

echo "=== 5/6 完成 ==="
echo "可执行 npm run ios 启动模拟器，或 npx expo start --clear 启动 Metro"
