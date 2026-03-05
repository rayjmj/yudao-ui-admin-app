#!/usr/bin/env sh
# 鸿蒙 .hap 构建脚本（阶段 5）
# 1. 使用 Metro 打出 JS bundle（供鸿蒙加载）
# 2. 调用 DevEco/Hvigor 构建 .hap（需已配置 harmony/ 工程）
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "[1/2] 确保使用鸿蒙依赖..."
if [ ! -f package.harmony.json ]; then
  echo "package.harmony.json not found"
  exit 1
fi
if [ "x$(node -p "require('./package.json').main")" != "xentry-harmony.js" ]; then
  echo "当前 package.json 的 main 不是 entry-harmony.js，请先执行: ./scripts/install-harmony-deps.sh"
  exit 1
fi

echo "[2/2] 打 Metro bundle（离线包）..."
# RNOH 通常由 DevEco 侧指定 bundle 路径或通过 Metro 服务加载；此处仅生成离线 bundle 示例
BUNDLE_OUT="${BUNDLE_OUT:-$ROOT/harmony/entry/src/main/resources/rawfile/bundle.harmony.js}"
FONT_DIR="$(dirname "$BUNDLE_OUT")/font"
mkdir -p "$(dirname "$BUNDLE_OUT")" "$FONT_DIR"
# 确保图标字体在 rawfile/font/，供 Index.ets 中 @ohos.font 注册
for f in FontAwesome.ttf Ionicons.ttf; do
  SRC="$ROOT/node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/$f"
  [ -f "$SRC" ] && cp "$SRC" "$FONT_DIR/" || true
done
npx react-native bundle \
  --platform harmony \
  --dev false \
  --entry-file entry-harmony.js \
  --bundle-output "$BUNDLE_OUT" \
  --assets-dest "$(dirname "$BUNDLE_OUT")" \
  || true
# index.bundle 为旧输出名，保留兼容
if [ -f "$ROOT/harmony/entry/src/main/resources/rawfile/index.bundle" ] && [ ! -f "$BUNDLE_OUT" ]; then
  cp "$ROOT/harmony/entry/src/main/resources/rawfile/index.bundle" "$BUNDLE_OUT"
fi

echo "Bundle 输出（若支持）: $BUNDLE_OUT"
echo "请使用 DevEco Studio 打开 harmony/ 工程，配置签名后执行 Hvigor 构建 .hap。"
