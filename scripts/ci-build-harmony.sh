#!/usr/bin/env sh
# 鸿蒙 CI 构建脚本 — 供 CodeArts / GitHub Actions / 本地使用
# 完整流程：切换依赖 → 打 JS bundle → hvigorw 构建 .hap
# 用法：
#   HARMONY_SIGNING_MATERIAL=/path/to/signing ./scripts/ci-build-harmony.sh
#   或在 CI 环境中通过环境变量注入签名材料
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "============================================"
echo "  鸿蒙 CI 构建"
echo "============================================"

# ---------- 0. 环境检查 ----------
if [ ! -f package.harmony.json ]; then
  echo "❌ package.harmony.json not found"
  exit 1
fi

# 检查 Node.js
node --version || { echo "❌ Node.js not found"; exit 1; }

# ---------- 1. 切换到鸿蒙依赖 ----------
echo "[1/5] 切换到鸿蒙依赖..."
cp package.json package.json.bak 2>/dev/null || true
cp package.harmony.json package.json
rm -rf node_modules package-lock.json
npm install --prefer-offline

# ---------- 2. 打 JS Bundle ----------
echo "[2/5] 生成 Metro JS bundle..."
BUNDLE_OUT="$ROOT/harmony/entry/src/main/resources/rawfile/bundle.harmony.js"
FONT_DIR="$(dirname "$BUNDLE_OUT")/font"
mkdir -p "$(dirname "$BUNDLE_OUT")" "$FONT_DIR"

# 复制图标字体
for f in FontAwesome.ttf Ionicons.ttf; do
  SRC="$ROOT/node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/$f"
  [ -f "$SRC" ] && cp "$SRC" "$FONT_DIR/" || true
done

npx react-native bundle \
  --platform harmony \
  --dev false \
  --entry-file entry-harmony.js \
  --bundle-output "$BUNDLE_OUT" \
  --assets-dest "$(dirname "$BUNDLE_OUT")"

# 兼容旧输出名
if [ -f "$ROOT/harmony/entry/src/main/resources/rawfile/index.bundle" ] && [ ! -f "$BUNDLE_OUT" ]; then
  cp "$ROOT/harmony/entry/src/main/resources/rawfile/index.bundle" "$BUNDLE_OUT"
fi

echo "  Bundle: $BUNDLE_OUT"
ls -lh "$BUNDLE_OUT" 2>/dev/null || echo "  ⚠️ Bundle 文件未生成"

# ---------- 3. 注入签名材料（CI 环境） ----------
echo "[3/5] 配置签名..."
if [ -n "$HARMONY_CERT_BASE64" ]; then
  echo "  从环境变量解码签名材料..."
  SIGN_DIR="$ROOT/harmony/.signing"
  mkdir -p "$SIGN_DIR"
  echo "$HARMONY_CERT_BASE64" | base64 -d > "$SIGN_DIR/cert.cer"
  echo "$HARMONY_P12_BASE64" | base64 -d > "$SIGN_DIR/key.p12"
  echo "$HARMONY_PROFILE_BASE64" | base64 -d > "$SIGN_DIR/profile.p7b"

  # 用 node 更新 build-profile.json5 中的签名路径
  node -e "
    const fs = require('fs');
    const p = '$ROOT/harmony/build-profile.json5';
    let c = fs.readFileSync(p, 'utf8');
    // 去掉 json5 注释
    const clean = c.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    const obj = JSON.parse(clean);
    obj.app.signingConfigs = [{
      name: 'default',
      material: {
        certpath: '$SIGN_DIR/cert.cer',
        keyAlias: '${HARMONY_KEY_ALIAS:-debugKey}',
        keyPassword: '${HARMONY_KEY_PASSWORD:-}',
        profile: '$SIGN_DIR/profile.p7b',
        signAlg: 'SHA256withECDSA',
        storeFile: '$SIGN_DIR/key.p12',
        storePassword: '${HARMONY_STORE_PASSWORD:-}'
      }
    }];
    fs.writeFileSync(p, JSON.stringify(obj, null, 2));
  "
  echo "  签名配置已注入"
elif [ -n "$HARMONY_SIGNING_MATERIAL" ] && [ -d "$HARMONY_SIGNING_MATERIAL" ]; then
  echo "  使用本地签名目录: $HARMONY_SIGNING_MATERIAL"
else
  echo "  ⚠️ 未配置签名材料，将使用 build-profile.json5 中的默认配置"
fi

# ---------- 4. OHPM 安装 ----------
echo "[4/5] 安装 OHPM 依赖..."
cd "$ROOT/harmony"
if command -v ohpm >/dev/null 2>&1; then
  ohpm install
  echo "  OHPM 依赖安装完成"
else
  echo "  ⚠️ ohpm 未找到，跳过（确保 oh_modules 已存在或在 DevEco 中安装）"
fi

# ---------- 5. Hvigor 构建 ----------
echo "[5/5] 执行 Hvigor 构建..."
if command -v hvigorw >/dev/null 2>&1; then
  hvigorw assembleHap --mode release --no-daemon
  echo "  ✅ .hap 构建完成"
  # 查找输出
  find "$ROOT/harmony" -name "*.hap" -newer "$BUNDLE_OUT" 2>/dev/null | head -5
elif [ -f "$ROOT/harmony/hvigorw" ]; then
  chmod +x "$ROOT/harmony/hvigorw"
  "$ROOT/harmony/hvigorw" assembleHap --mode release --no-daemon
  echo "  ✅ .hap 构建完成"
  find "$ROOT/harmony" -name "*.hap" -newer "$BUNDLE_OUT" 2>/dev/null | head -5
else
  echo "  ⚠️ hvigorw 未找到，仅完成 JS bundle 打包"
  echo "  请在 DevEco Studio 中打开 harmony/ 工程手动构建"
fi

# ---------- 6. 恢复 ----------
cd "$ROOT"
if [ -f package.json.bak ]; then
  cp package.json.bak package.json
  rm -f package.json.bak
  echo "  已恢复 package.json"
fi

echo ""
echo "============================================"
echo "  鸿蒙构建完成"
echo "============================================"
