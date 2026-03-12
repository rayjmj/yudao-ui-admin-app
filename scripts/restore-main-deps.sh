#!/usr/bin/env sh
# 从鸿蒙分支恢复主分支（Expo SDK 54 + RN 0.81）依赖
# 与 install-harmony-deps.sh 对称：一键切回 iOS/Android 开发环境
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# ---------- 1. 停止运行中的 Metro / react-native 进程 ----------
echo "Stopping any running Metro bundler..."
pkill -f "react-native.*start" 2>/dev/null || true
pkill -f "metro" 2>/dev/null || true
sleep 1

# ---------- 2. 清理 Metro / Watchman / Bundler 缓存 ----------
echo "Clearing Metro bundler caches..."
rm -rf "${TMPDIR:-/tmp}/metro-cache"
find "${TMPDIR:-/tmp}" -maxdepth 1 -name "metro-file-map-*" -exec rm -rf {} + 2>/dev/null || true
find "${TMPDIR:-/tmp}" -maxdepth 1 -name "haste-map-*" -exec rm -rf {} + 2>/dev/null || true
watchman watch-del "$ROOT" 2>/dev/null || true

# ---------- 3. 恢复 package.json ----------
if [ ! -f package.main.json ]; then
  echo "❌ package.main.json not found"
  exit 1
fi
echo "Using package.main.json as package.json"
cp package.main.json package.json
rm -f package.json.bak 2>/dev/null || true

# ---------- 4. 清理旧依赖（RN 0.72 vs 0.81 冲突，必须全清） ----------
echo "Removing node_modules for clean install"
rm -rf node_modules
if [ -f package-lock.json ]; then
  echo "Removing package-lock.json"
  rm -f package-lock.json
fi

# ---------- 5. 清理构建缓存 ----------
echo "Clearing build caches (.expo, build, node_modules/.cache)"
rm -rf .expo build
rm -rf node_modules/.cache 2>/dev/null || true

# ---------- 6. 安装依赖 ----------
echo "Running npm install..."
npm install

# ---------- 7. 再次清理 Metro 缓存（npm install 可能触发旧缓存写入） ----------
rm -rf "${TMPDIR:-/tmp}/metro-cache"
find "${TMPDIR:-/tmp}" -maxdepth 1 -name "metro-file-map-*" -exec rm -rf {} + 2>/dev/null || true

# ---------- 8. iOS 原生依赖处理 ----------
REBUILD_IOS=false
for arg in "$@"; do
  case "$arg" in
    --ios) REBUILD_IOS=true ;;
  esac
done

if [ "$REBUILD_IOS" = true ]; then
  echo "Regenerating iOS native project (prebuild --clean)..."
  rm -rf ios
  npx expo prebuild --clean --platform ios
  echo "iOS shell regenerated."
elif [ -f ios/Podfile ] && [ ! -d ios/Pods ]; then
  echo "ios/Pods missing, running pod install..."
  cd ios
  pod install
  cd "$ROOT"
  echo "CocoaPods dependencies installed."
fi

echo ""
echo "========================================="
echo "  Main branch deps restored successfully"
echo "========================================="
echo ""
echo "若需完整重建 iOS 原生壳: ./scripts/restore-main-deps.sh --ios"
echo "通话等原生功能需用开发构建: 新开终端执行 npm run ios（模拟器，无需签名），用启动的 App 连本机 Metro（勿用 Expo Go）"
echo ""

# ---------- 9. 启动 Metro ----------
echo "Starting Metro bundler..."
exec npm run start
