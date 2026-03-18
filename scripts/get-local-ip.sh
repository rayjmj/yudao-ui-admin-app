#!/bin/bash

# 获取本机 IP 地址的脚本
# 用于鸿蒙开发时自动替换 10.0.2.2

echo "🔍 正在获取本机 IP 地址..."

# macOS 获取 IP
if [[ "$OSTYPE" == "darwin"* ]]; then
  # 优先获取 Wi-Fi IP
  IP=$(ifconfig en0 | grep "inet " | grep -v 127.0.0.1 | awk '{print $2}')

  # 如果 Wi-Fi 没有 IP，尝试以太网
  if [ -z "$IP" ]; then
    IP=$(ifconfig en1 | grep "inet " | grep -v 127.0.0.1 | awk '{print $2}')
  fi

  # 如果还是没有，获取第一个非 127.0.0.1 的 IP
  if [ -z "$IP" ]; then
    IP=$(ifconfig | grep "inet " | grep -v 127.0.0.1 | head -1 | awk '{print $2}')
  fi

# Linux 获取 IP
elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
  IP=$(hostname -I | awk '{print $1}')
fi

# 检查是否获取到 IP
if [ -z "$IP" ]; then
  echo "❌ 无法获取本机 IP 地址"
  echo "请手动设置 IP 地址"
  exit 1
fi

echo "✅ 本机 IP: $IP"

# 生成配置文件
CONFIG_FILE="src/config/harmony-dev.json"
mkdir -p src/config

cat > "$CONFIG_FILE" << EOF
{
  "hostIP": "$IP",
  "generatedAt": "$(date '+%Y-%m-%d %H:%M:%S')"
}
EOF

echo "✅ 配置文件已生成: $CONFIG_FILE"
echo ""
echo "📝 配置内容:"
cat "$CONFIG_FILE"
echo ""
echo "🎉 完成！现在可以在鸿蒙端使用这个 IP 地址了"
