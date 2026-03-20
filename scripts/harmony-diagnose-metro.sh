#!/usr/bin/env bash
# 鸿蒙开发：rport 已成功但仍红屏时，检查本机 Metro 是否在 8082 且能打出 harmony bundle
set -e
METRO_PORT="${HARMONY_METRO_PORT:-8082}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

BUNDLE_URL="http://127.0.0.1:${METRO_PORT}/index.bundle?platform=harmony&dev=true&minify=false"

echo "=== 1) 本机 ${METRO_PORT} 是否有进程监听 ==="
if lsof -i ":${METRO_PORT}" -P -n 2>/dev/null | head -5; then
  :
else
  echo "❌ 没有进程监听 ${METRO_PORT}。请先启动 Metro（必须带端口）："
  echo "   npx react-native start --port ${METRO_PORT}"
  echo "   或: npm run harmony:start"
  echo ""
  echo "   注意：只运行「npm start」默认是 8081，与 hdc rport tcp:8888 tcp:8082 不匹配！"
  exit 1
fi

echo ""
echo "=== 2) Metro /status ==="
if curl -sf --max-time 3 "http://127.0.0.1:${METRO_PORT}/status" | head -c 200; then
  echo ""
  echo "   ✅ /status 有响应"
else
  echo "❌ /status 无响应（可能不是 Metro 或尚未就绪）"
  exit 1
fi

echo ""
echo "=== 3) 请求 harmony bundle（与 Index.ets 中 URL 一致，仅 host 改为本机）==="
code=$(curl -s -o /tmp/harmony-bundle-head.txt -w "%{http_code}" --max-time 60 "$BUNDLE_URL" || echo "000")
if [ "$code" = "200" ]; then
  echo "✅ HTTP $code — 本机能拉到 bundle，设备侧若仍红屏：在模拟器点 Reload，或检查 hdc 是否连对设备（hdc list targets）"
  wc -c /tmp/harmony-bundle-head.txt | awk '{print "   bundle 大小:", $1, "bytes（前几秒可能较大）"}'
else
  echo "❌ HTTP $code — Metro 在跑但打不出 harmony bundle，请看 Metro 终端里的报错"
  echo "   请求: $BUNDLE_URL"
  head -20 /tmp/harmony-bundle-head.txt 2>/dev/null || true
  exit 1
fi

rm -f /tmp/harmony-bundle-head.txt
echo ""
echo "=== 4) 转发规则（应有 Reverse: 8888 -> ${METRO_PORT}）==="
hdc fport ls 2>/dev/null || true
