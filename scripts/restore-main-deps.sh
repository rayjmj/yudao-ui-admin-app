#!/usr/bin/env bash
# 从鸿蒙分支恢复主分支（Expo SDK 54 + RN 0.81）依赖
# 与 install-harmony-deps.sh 对称：一键切回 iOS/Android 开发环境
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# ---------- 1. 停止运行中的 Metro（按端口精确清理） ----------
echo "⏳ 停止 Metro bundler..."
for port in 8081 8082; do
  PIDS=$(lsof -ti :"$port" 2>/dev/null || true)
  if [ -n "$PIDS" ]; then
    echo "   终止端口 $port 的进程 (PID: $PIDS)"
    echo "$PIDS" | xargs kill 2>/dev/null || true
  fi
done
sleep 1

# ---------- 2. 清理 Metro / Watchman 缓存 ----------
echo "🧹 清理 Metro 缓存..."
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
elif [ -f ios/Podfile ]; then
  # 上面已全删 node_modules 并重装：Pods 目录往往仍存在（鸿蒙脚本不会删 ios/），
  # 但「仅当 ! -d ios/Pods 才 pod install」会错误地跳过。expo-sqlite 等 pod 在 install 时
  # 会把 vendor 里的文件拷进 node_modules/.../ios/，不跑 pod install 会缺 sqlite3.c 等，Xcode 编译失败。
  echo "Running pod install (sync Pods with fresh node_modules)..."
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
