#!/usr/bin/env sh
# 鸿蒙分支：用 package.harmony.json 替换 package.json 并安装依赖（阶段 2 使用）
# 使用前请备份或确认当前在 harmony-rnoh 分支
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [ ! -f package.harmony.json ]; then
  echo "❌ package.harmony.json not found"
  exit 1
fi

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
rm -rf "$ROOT/node_modules/.cache" 2>/dev/null || true
rm -rf "$ROOT/.expo" 2>/dev/null || true
watchman watch-del "$ROOT" 2>/dev/null || true

# ---------- 3. 替换 package.json ----------
echo "Backing up package.json to package.json.bak"
cp package.json package.json.bak
echo "Using package.harmony.json as package.json"
cp package.harmony.json package.json

# ---------- 4. 清理旧依赖（RN 0.72 vs 0.81 冲突，必须全清） ----------
if [ -d node_modules ]; then
  echo "Removing node_modules for clean install (RN 0.72 vs 0.81 conflict)"
  rm -rf node_modules
fi
if [ -f package-lock.json ]; then
  echo "Removing package-lock.json for clean install"
  rm -f package-lock.json
fi

# ---------- 5. 安装依赖 ----------
echo "Running npm install..."
npm install

# ---------- 6. 再次清理 Metro 缓存（npm install 可能触发旧缓存写入） ----------
rm -rf "${TMPDIR:-/tmp}/metro-cache"
find "${TMPDIR:-/tmp}" -maxdepth 1 -name "metro-file-map-*" -exec rm -rf {} + 2>/dev/null || true

# ---------- 7. Babel 配置 ----------
if [ -f babel.config.harmony.js ] && [ ! -f babel.config.js ]; then
  cp babel.config.harmony.js babel.config.js
  echo "Copied babel.config.harmony.js -> babel.config.js for Metro."
fi

echo ""
echo "========================================="
echo "  鸿蒙 RNOH 依赖安装完成"
echo "========================================="
echo ""
echo "Restore main deps with: ./scripts/restore-main-deps.sh"
echo ""

# ---------- 8. 端口转发（Metro 8082，设备 8888→主机 8082，避开 8081 占用） ----------
echo "Setting up port forwarding (hdc rport tcp:8888 tcp:8082)..."
hdc rport tcp:8888 tcp:8082 2>/dev/null && echo "  Port forwarding OK" || echo "  (无设备时忽略，连接设备后另开终端执行 hdc rport tcp:8888 tcp:8082)"

# ---------- 9. 启动 Metro（8082 端口，避免与 hdc 冲突） ----------
echo "Starting Metro bundler (port 8082, --reset-cache)..."
exec npm run start -- --port 8082 --reset-cache
