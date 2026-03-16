# scripts 说明

## iOS / Android

| 脚本 | 用途 | 何时使用 |
|------|------|----------|
| **run-ios-generic-destination.sh** | 用 xcodebuild 直接构建并安装到模拟器（绕过 expo devicectl） | `npm run ios` 默认使用，规避代码签名误报 |
| **clear-ios-simulator-preference.sh** | 清除 Simulator 缓存的无效设备 ID | 报错 "Unable to find a destination" 时，执行 `npm run ios:clear` |
| **start-android-emulator.sh** | 若无已连接设备/模拟器，自动启动第一个 AVD 再执行构建 | `npm run android:auto` |
| **clean-and-rebuild.sh** | 全量清理 Metro/iOS 缓存并重新 prebuild iOS | `npm run clean:full`，适用于清各种缓存再运行也不报错的完整流程 |

## 鸿蒙 (HarmonyOS)

| 脚本 | 用途 | 何时使用 |
|------|------|----------|
| **install-harmony-deps.sh** | 切换到鸿蒙依赖：用 `package.harmony.json` 替换 `package.json`，清理 node_modules 并重新安装，启动 Metro (port 8082) | 开始鸿蒙开发时执行，切换前需确认在 harmony-rnoh 分支 |
| **build-harmony-hap.sh** | 本地开发构建：打 Metro JS bundle 到 `harmony/entry/src/main/resources/rawfile/`，复制图标字体 | 需先执行 `install-harmony-deps.sh`；bundle 打完后需手动用 DevEco Studio 打开 `harmony/` 配置签名并构建 .hap |
| **ci-build-harmony.sh** | CI/CD 全自动构建：切换依赖 → 打 JS bundle → 注入签名 → ohpm install → hvigorw 构建 .hap | 供 CodeArts / GitHub Actions / 本地一键构建使用；通过环境变量注入签名材料（`HARMONY_CERT_BASE64` 等） |
| **restore-main-deps.sh** | 从鸿蒙依赖恢复到主分支（Expo SDK 54 + RN 0.81）依赖 | 与 `install-harmony-deps.sh` 对称，切回 iOS/Android 开发环境；可选 `--ios` 完整重建 iOS 原生壳 |

### build-harmony-hap.sh vs ci-build-harmony.sh

两个脚本都能打 JS bundle，区别在于自动化程度：

- `build-harmony-hap.sh`：日常开发用，只打 bundle，不切依赖、不签名、不构建 .hap，需配合 DevEco Studio 手动操作
- `ci-build-harmony.sh`：CI/CD 用，全流程自动化（依赖切换 → bundle → 签名注入 → ohpm → hvigorw → 恢复 package.json）

## 测试 / 工具

| 脚本 | 用途 | 何时使用 |
|------|------|----------|
| **seed-bpm-todo-for-current-user.mjs** | 为当前登录用户生成 BPM 测试待办数据 | yudao-cloud 已启动时，需设置 `ADMIN_USERNAME`、`ADMIN_PASSWORD`（可选 `API_BASE_URL`、`COUNT`） |

## postinstall（自动执行，勿删）

| 脚本 | 用途 |
|------|------|
| **fix-expo-tsconfig.js** | 修复 Expo 模块 tsconfig 引用 |
| **fix-react-native-webview.js** | 修复 Android Kotlin 编译 |

**原则**：新增问题优先用现有脚本或配置解决（如 Expo config plugin、patch-package），避免新增零散脚本。
