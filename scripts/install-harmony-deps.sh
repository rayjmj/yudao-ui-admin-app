#!/usr/bin/env bash
# 鸿蒙分支：切换 package.harmony.json、安装依赖，并可启动 Metro + hdc 端口转发
#
# 用法：
#   ./scripts/install-harmony-deps.sh                    # 安装依赖并启动 Metro（--reset-cache）
#   ./scripts/install-harmony-deps.sh --no-start         # 只安装依赖
#   ./scripts/install-harmony-deps.sh --metro-only       # 仅启动 Metro（日常，不重装依赖）
#   ./scripts/install-harmony-deps.sh --metro-only --reset-cache
#
# 环境变量：HARMONY_METRO_PORT（默认 8082）、HARMONY_DEVICE_PORT（默认 8888）
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

METRO_PORT="${HARMONY_METRO_PORT:-8082}"
DEVICE_PORT="${HARMONY_DEVICE_PORT:-8888}"

NO_START=false
METRO_ONLY=false
declare -a RN_EXTRA=()

for arg in "$@"; do
  case "$arg" in
    --no-start)   NO_START=true ;;
    --metro-only) METRO_ONLY=true ;;
    --port=*)     METRO_PORT="${arg#--port=}" ;;
    *)            RN_EXTRA+=("$arg") ;;
  esac
done

# ── Metro 启动（与 harmony/entry Index.ets 中 localhost:8888 + rport 一致）────────

kill_port() {
  local port=$1
  local pids
  pids=$(lsof -ti :"$port" 2>/dev/null || true)
  if [ -z "$pids" ]; then
    return 0
  fi
  echo "⏳ 端口 $port 被占用 (PID: $pids)，正在终止..."
  echo "$pids" | xargs kill 2>/dev/null || true
  sleep 1
  pids=$(lsof -ti :"$port" 2>/dev/null || true)
  if [ -n "$pids" ]; then
    echo "⚠️  SIGTERM 未生效，发送 SIGKILL..."
    echo "$pids" | xargs kill -9 2>/dev/null || true
    sleep 1
  fi
  pids=$(lsof -ti :"$port" 2>/dev/null || true)
  if [ -n "$pids" ]; then
    echo "❌ 无法释放端口 $port，请检查：lsof -i :$port"
    exit 1
  fi
  echo "✅ 端口 $port 已释放"
}

clean_metro_cache() {
  echo "🧹 清理 Metro 缓存..."
  rm -rf "${TMPDIR:-/tmp}/metro-cache"
  find "${TMPDIR:-/tmp}" -maxdepth 1 -name "metro-file-map-*" -exec rm -rf {} + 2>/dev/null || true
  find "${TMPDIR:-/tmp}" -maxdepth 1 -name "haste-map-*" -exec rm -rf {} + 2>/dev/null || true
  rm -rf "$ROOT/node_modules/.cache" 2>/dev/null || true
}

setup_ip_config() {
  local ip=""
  if [[ "$OSTYPE" == "darwin"* ]]; then
    ip=$(ipconfig getifaddr en0 2>/dev/null || true)
    [ -z "$ip" ] && ip=$(ipconfig getifaddr en1 2>/dev/null || true)
    [ -z "$ip" ] && ip=$(ifconfig 2>/dev/null | grep "inet " | grep -v 127.0.0.1 | head -1 | awk '{print $2}')
  elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
    ip=$(hostname -I 2>/dev/null | awk '{print $1}')
  fi
  if [ -z "$ip" ]; then
    echo "⚠️  无法自动获取本机 IP（hdc rport 模式下仍可加载 bundle）"
    return 0
  fi
  mkdir -p src/config
  cat > src/config/harmony-dev.json << EOF
{
  "hostIP": "$ip",
  "generatedAt": "$(date '+%Y-%m-%d %H:%M:%S')"
}
EOF
  echo "📡 本机 IP: $ip"
}

start_harmony_metro() {
  echo ""
  echo "🚀 鸿蒙 Metro Bundler"
  echo "   Metro 端口: $METRO_PORT | 设备端口: $DEVICE_PORT"
  echo ""

  kill_port "$METRO_PORT"

  local want_reset=false
  for a in "$@"; do
    [ "$a" = "--reset-cache" ] && want_reset=true
  done
  if [ "$want_reset" = true ]; then
    clean_metro_cache
  fi

  setup_ip_config

  # 设备上 MetroURL 为 localhost:DEVICE_PORT（见 harmony/.../Index.ets），须把该端口转到本机 Metro（METRO_PORT）。
  # 红屏默认提示「8888→8888」易误导：若本机 Metro 在 8082，必须用「8888→8082」，勿照抄 8888→8888。
  echo "🔗 hdc 反向端口（设备 localhost:$DEVICE_PORT → 本机 Metro $METRO_PORT）..."
  if ! command -v hdc >/dev/null 2>&1; then
    echo "   ⚠️  未找到 hdc（PATH 中需有鸿蒙 SDK 的 hdc）。连接设备后手动执行："
    echo "      hdc rport tcp:$DEVICE_PORT tcp:$METRO_PORT"
  else
    echo "   hdc list targets:"
    hdc list targets 2>&1 | sed 's/^/      /' || true
    echo "   hdc fport ls（已有转发时先删再建，可解决 listen failed）:"
    hdc fport ls 2>&1 | sed 's/^/      /' || true
    # 同名 Reverse 规则残留时，设备侧端口无法再 listen，会报 TCP Port listen failed at 8888
    hdc fport rm tcp:"$DEVICE_PORT" tcp:"$METRO_PORT" 2>/dev/null || true
    if hdc rport tcp:"$DEVICE_PORT" tcp:"$METRO_PORT"; then
      echo "   ✅ hdc rport 成功（请保持本终端 Metro 运行；模拟器冷启动后若断连需重新执行本脚本或上述 rport）"
    else
      echo "   ❌ hdc rport 失败。请依次排查："
      echo "      1) hdc list targets 能看到设备"
      echo "      2) 若报「TCP Port listen failed at $DEVICE_PORT」：设备侧该端口被占用或规则冲突，执行"
      echo "         hdc fport ls"
      echo "         hdc fport rm tcp:$DEVICE_PORT tcp:$METRO_PORT"
      echo "         然后重试 rport；仍失败可重启模拟器或 hdc kill -r 后再试"
      echo "      3) 再执行: hdc rport tcp:$DEVICE_PORT tcp:$METRO_PORT"
      echo "   Metro 仍会启动；修复 rport 后在设备上点 Reload。"
    fi
  fi

  echo ""
  echo "🏃 启动 Metro..."
  exec npx react-native start --port "$METRO_PORT" "$@"
}

# ── 仅启动 Metro（不重装依赖）───────────────────────────────────────────────

if [ "$METRO_ONLY" = true ]; then
  start_harmony_metro "${RN_EXTRA[@]}"
  exit 0
fi

# ── 完整安装流程 ────────────────────────────────────────────────────────────

if [ ! -f package.harmony.json ]; then
  echo "❌ package.harmony.json not found"
  exit 1
fi

kill_port "$METRO_PORT"

echo "🧹 清理 Metro / Watchman 缓存..."
rm -rf "${TMPDIR:-/tmp}/metro-cache"
find "${TMPDIR:-/tmp}" -maxdepth 1 -name "metro-file-map-*" -exec rm -rf {} + 2>/dev/null || true
find "${TMPDIR:-/tmp}" -maxdepth 1 -name "haste-map-*" -exec rm -rf {} + 2>/dev/null || true
rm -rf "$ROOT/node_modules/.cache" 2>/dev/null || true
rm -rf "$ROOT/.expo" 2>/dev/null || true
watchman watch-del "$ROOT" 2>/dev/null || true

echo "📦 备份 package.json → package.json.bak"
cp package.json package.json.bak
echo "📦 使用 package.harmony.json"
cp package.harmony.json package.json

if [ -d node_modules ]; then
  echo "🗑️  删除 node_modules（RN 版本冲突需全清）"
  rm -rf node_modules
fi
[ -f package-lock.json ] && rm -f package-lock.json

echo "📥 npm install..."
npm install

rm -rf "${TMPDIR:-/tmp}/metro-cache"
find "${TMPDIR:-/tmp}" -maxdepth 1 -name "metro-file-map-*" -exec rm -rf {} + 2>/dev/null || true

if [ -f babel.config.harmony.js ] && [ ! -f babel.config.js ]; then
  cp babel.config.harmony.js babel.config.js
  echo "📋 Copied babel.config.harmony.js → babel.config.js"
fi

echo ""
echo "========================================="
echo "  ✅ 鸿蒙 RNOH 依赖安装完成"
echo "========================================="
echo ""
echo "恢复 iOS/Android: ./scripts/restore-main-deps.sh"
echo "仅启动 Metro:     ./scripts/install-harmony-deps.sh --metro-only"
echo ""

if [ "$NO_START" = true ]; then
  echo "ℹ️  已跳过 Metro（--no-start）"
  echo "   手动启动: ./scripts/install-harmony-deps.sh --metro-only"
  exit 0
fi

# 安装后默认清缓存并启动（与原先 install 脚本一致）
start_harmony_metro --reset-cache "${RN_EXTRA[@]}"
