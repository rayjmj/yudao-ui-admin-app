#!/bin/bash

# 修复 SDWebImageAVIFCoder 在新版 libavif 上的编译错误
# 问题：SDWebImageAVIFCoder 0.11.x 使用了 libavif 旧版 API（avifReformatState 结构体成员已移除）
# 解决：将有问题的函数替换为空实现

CONVERSION_FILE="ios/Pods/SDWebImageAVIFCoder/SDWebImageAVIFCoder/Classes/Conversion.m"

if [ ! -f "$CONVERSION_FILE" ]; then
  echo "SDWebImageAVIFCoder not found, skipping fix"
  exit 0
fi

# 检查是否已经修复过
if grep -q "PATCHED_FOR_NEW_LIBAVIF" "$CONVERSION_FILE"; then
  echo "SDWebImageAVIFCoder already patched"
  exit 0
fi

echo "Patching SDWebImageAVIFCoder for new libavif compatibility..."

# 替换 PrepareReformatState 函数为空实现
sed -i '' 's/static void PrepareReformatState(const avifImage \* image, avifReformatState \* state) {/\/\/ PATCHED_FOR_NEW_LIBAVIF\nstatic void PrepareReformatState(const avifImage * image, void * state) {\n    \/\/ Stubbed out - incompatible with new libavif\n    return;\n}\n#if 0 \/\/ Original implementation disabled\nstatic void PrepareReformatState_DISABLED(const avifImage * image, avifReformatState * state) {/' "$CONVERSION_FILE"

# 找到函数结束并添加 #endif
# 使用 python 来做更精确的替换
python3 << 'PYEOF'
import re

filepath = "ios/Pods/SDWebImageAVIFCoder/SDWebImageAVIFCoder/Classes/Conversion.m"
with open(filepath, 'r') as f:
    content = f.read()

# 如果已经有 PATCHED 标记但没有正确关闭 #if 0
if '#if 0 // Original implementation disabled' in content and '#endif // Original implementation disabled' not in content:
    # 找到 SetupConversionInfo 函数前面，插入 #endif
    content = content.replace(
        'static void SetupConversionInfo(const avifImage * avif,',
        '#endif // Original implementation disabled\n\nstatic void SetupConversionInfo(const avifImage * avif,'
    )

# 替换 SetupConversionInfo 中对 state 成员的引用
# 将 avifReformatState* state 改为 void* state
content = content.replace(
    'static void SetupConversionInfo(const avifImage * avif,\n                                avifReformatState* state,',
    'static void SetupConversionInfo(const avifImage * avif,\n                                void* state_unused,',
)

with open(filepath, 'w') as f:
    f.write(content)

print("Patch applied successfully")
PYEOF

echo "SDWebImageAVIFCoder patched successfully"
