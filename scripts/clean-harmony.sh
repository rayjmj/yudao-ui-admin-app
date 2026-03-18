#!/bin/bash

# 清理鸿蒙项目的旧文件和缓存

echo "🧹 清理鸿蒙项目..."

# 1. 删除旧的音频文件（如果存在）
echo "📁 检查旧的音频文件..."
OLD_FILES=(
  "harmony/entry/src/main/ets/audio/AudioPackage.ts"
  "harmony/entry/src/main/ets/audio/AudioTurboModule.ts"
)

for file in "${OLD_FILES[@]}"; do
  if [ -f "$file" ]; then
    echo "  ❌ 删除: $file"
    rm "$file"
  fi
done

# 2. 清理编译缓存
echo "🗑️  清理编译缓存..."
if [ -d "harmony/entry/build" ]; then
  echo "  ❌ 删除: harmony/entry/build"
  rm -rf harmony/entry/build
fi

if [ -d "harmony/entry/.cxx" ]; then
  echo "  ❌ 删除: harmony/entry/.cxx"
  rm -rf harmony/entry/.cxx
fi

# 3. 清理 hvigor 缓存
echo "🗑️  清理 hvigor 缓存..."
if [ -d "harmony/.hvigor" ]; then
  echo "  ❌ 删除: harmony/.hvigor"
  rm -rf harmony/.hvigor
fi

# 4. 列出当前的音频文件
echo ""
echo "✅ 当前的音频文件:"
ls -la harmony/entry/src/main/ets/audio/ 2>/dev/null || echo "  (目录不存在)"

echo ""
echo "✅ 当前的 C++ 音频文件:"
ls -la harmony/entry/src/main/cpp/ | grep -i audio || echo "  (没有音频相关文件)"

echo ""
echo "🎉 清理完成！"
echo ""
echo "📝 下一步:"
echo "  1. 在 DevEco Studio 中: Build → Clean Project"
echo "  2. 在 DevEco Studio 中: Build → Rebuild Project"
echo "  3. 运行应用"
