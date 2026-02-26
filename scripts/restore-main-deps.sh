#!/usr/bin/env sh
# 从鸿蒙分支恢复主分支（Expo SDK 54 + RN 0.81）依赖
# 与 install-harmony-deps.sh 对称：一键切回 iOS/Android 开发环境
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# ---------- 1. 恢复 package.json ----------
if [ -f package.json.bak ]; then
  echo "Restoring package.json from package.json.bak"
  mv package.json.bak package.json
elif git diff --name-only HEAD -- package.json | grep -q package.json 2>/dev/null; then
  echo "No package.json.bak found, restoring from git HEAD"
  git checkout HEAD -- package.json
else
  echo "package.json already appears to be the main branch version, skipping restore"
fi

# ---------- 2. 清理旧依赖（RN 0.72 vs 0.81 冲突，必须全清） ----------
echo "Removing node_modules for clean install"
rm -rf node_modules
if [ -f package-lock.json ]; then
  echo "Removing package-lock.json"
  rm -f package-lock.json
fi

# ---------- 3. 清理构建缓存 ----------
echo "Clearing build caches (.expo, build, metro/watchman)"
rm -rf .expo build
watchman watch-del "$ROOT" 2>/dev/null || true

# ---------- 4. 安装依赖 ----------
echo "Running npm install..."
npm install

# ---------- 5. 可选：重建 iOS 原生壳 ----------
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
fi

echo ""
echo "========================================="
echo "  Main branch deps restored successfully"
echo "========================================="
echo ""
echo "Next steps:"
echo "  npm start          # 启动 Metro"
echo "  npm run ios        # 运行 iOS 模拟器"
echo "  npm run android    # 运行 Android"
echo ""
if [ "$REBUILD_IOS" = false ]; then
  echo "若需重建 iOS 原生壳: ./scripts/restore-main-deps.sh --ios"
fi
