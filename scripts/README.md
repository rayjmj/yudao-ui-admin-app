# scripts 说明

| 脚本 | 用途 | 何时使用 |
|------|------|----------|
| **run-ios-generic-destination.sh** | 主流程：用 xcodebuild 直接构建并安装到模拟器（绕过 expo devicectl） | `npm run ios` 默认使用，规避代码签名误报 |
| **clear-ios-simulator-preference.sh** | 清除 Simulator 缓存的无效设备 ID | 报错 "Unable to find a destination" 时，执行 `npm run ios:clear` |
| **start-android-emulator.sh** | 若无已连接设备/模拟器，自动启动第一个 AVD 再执行构建 | `npm run android:auto` |
| **restore-main-deps.sh** | 从鸿蒙分支恢复主分支（Expo SDK 54 + RN 0.81）依赖 | 与 `install-harmony-deps.sh` 对称，切回 iOS/Android 开发环境；可选 `--ios` 完整重建 iOS 原生壳 |
| **install-harmony-deps.sh** | 鸿蒙分支：用 `package.harmony.json` 替换 `package.json` 并安装依赖 | 鸿蒙阶段 2 使用，切换前需在 harmony-rnoh 分支 |
| **build-harmony-hap.sh** | 鸿蒙 .hap 构建：打 Metro bundle + 提示用 DevEco 构建 | 阶段 5，需先执行 `install-harmony-deps.sh`，再用 DevEco Studio 打开 `harmony/` 配置签名并构建 |
| **clean-and-rebuild.sh** | 全量清理 Metro/iOS 缓存并重新 prebuild iOS | `npm run clean:full`，适用于清各种缓存再运行也不报错的完整流程 |
| **seed-bpm-todo-for-current-user.mjs** | 为当前登录用户生成 BPM 测试待办数据 | yudao-cloud 已启动时，需设置 `ADMIN_USERNAME`、`ADMIN_PASSWORD`（可选 `API_BASE_URL`、`COUNT`） |
| **fix-expo-tsconfig.js** | postinstall：修复 Expo 模块 tsconfig 引用 | 自动执行，勿删 |
| **fix-react-native-webview.js** | postinstall：修复 Android Kotlin 编译 | 自动执行，勿删 |

**原则**：新增问题优先用现有脚本或配置解决（如 Expo config plugin、patch-package），避免新增零散脚本。
