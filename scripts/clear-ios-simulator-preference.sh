#!/bin/sh
# 清除 Simulator.app 缓存的无效设备 ID，解决 "Unable to find a destination" 错误
# 当模拟器被删除或 Xcode 更新后，系统偏好可能仍保存失效的 UDID
defaults delete com.apple.iphonesimulator CurrentDeviceUDID 2>/dev/null || true
echo "已清除 Simulator 设备偏好。请重新运行: npm run ios"
