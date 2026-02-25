#!/usr/bin/env sh
# 鸿蒙分支：用 package.harmony.json 替换 package.json 并安装依赖（阶段 2 使用）
# 使用前请备份或确认当前在 harmony-rnoh 分支
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
if [ ! -f package.harmony.json ]; then
  echo "package.harmony.json not found"
  exit 1
fi
echo "Backing up package.json to package.json.bak"
cp package.json package.json.bak
echo "Using package.harmony.json as package.json"
cp package.harmony.json package.json
# 鸿蒙依赖是 RN 0.72，与主分支 RN 0.81 冲突，必须清空 node_modules 再安装
if [ -d node_modules ]; then
  echo "Removing node_modules for clean install (RN 0.72 vs 0.81 conflict)"
  rm -rf node_modules
fi
if [ -f package-lock.json ]; then
  echo "Removing package-lock.json for clean install"
  rm -f package-lock.json
fi
npm install
if [ -f babel.config.harmony.js ] && [ ! -f babel.config.js ]; then
  cp babel.config.harmony.js babel.config.js
  echo "Copied babel.config.harmony.js -> babel.config.js for Metro."
fi
echo "Done. Restore main deps with: mv package.json.bak package.json && npm install"
