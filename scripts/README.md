# scripts 说明

| 脚本 | 用途 | 何时使用 |
|------|------|----------|
| **run-ios-generic-destination.sh** | 主流程：用 xcodebuild 直接构建并安装到模拟器（绕过 expo devicectl） | `npm run ios` 默认使用，规避代码签名误报 |
| **clear-ios-simulator-preference.sh** | 清除 Simulator 缓存的无效设备 ID | 报错 "Unable to find a destination" 时 |
| **fix-expo-tsconfig.js** | postinstall：修复 Expo 模块 tsconfig 引用 | 自动执行，勿删 |
| **fix-react-native-webview.js** | postinstall：修复 Android Kotlin 编译 | 自动执行，勿删 |
| **start-android-emulator.sh** | 启动 Android 模拟器 | `npm run android:auto` |

**原则**：新增问题优先用现有脚本或配置解决（如 Expo config plugin、patch-package），避免新增零散脚本。
