# HarmonyOS (RNOH) 原生工程

本目录为 React Native Open Harmony 的鸿蒙端工程，用于在 **harmony-rnoh** 分支构建 .hap。

## 当前状态

本目录已包含**最小骨架**，便于 DevEco 打开与浏览：

- `entry/src/main/cpp/`：CMakeLists.txt、PackageProvider.cpp 占位，`generated/` 为 Codegen 输出目录
- `entry/src/main/ets/pages/Index.ets`：ArkTS 占位页
- `entry/src/main/resources/rawfile/`：可放置 Metro bundle

要得到**可构建**的完整工程，请任选其一：

### 方式一：从 RNOH 模板复制（推荐）

1. 使用 RNOH 官方/社区提供的 **RN 0.72 + Harmony 模板** 创建临时工程，例如：
   ```bash
   npx react-native@0.72.5 init RnohSample --version 0.72.5
   cd RnohSample && npm install @react-native-oh/react-native-harmony@0.72.53
   # 按 RNOH 文档初始化 harmony 目录
   ```
2. 将临时工程中的 **harmony/** 目录完整复制到本仓库根目录，覆盖本占位。
3. 修改包名、应用名、签名等为本项目（如 `com.yudao.uiadmin.app`）。

### 方式二：从零搭建

按 [PLAN_A 阶段 1](docs/PLAN_A_HARMONYOS_RNOH.md) 与 [ohos_react_native 文档](https://gitee.com/openharmony-sig/ohos_react_native) 创建：

- `entry/src/main/cpp/`（CMakeLists.txt、PackageProvider.cpp、generated/）
- `entry/src/main/ets/`（EntryAbility、页面等）
- `entry/src/main/resources/rawfile/`
- Hvigor、build-profile 等配置

## 与本仓库的关系

- **main 分支**：不包含 harmony 构建，仅 iOS/Android（Expo + RN 0.81）。
- **harmony-rnoh 分支**：在鸿蒙侧使用 RN 0.72 + RNOH，JS 业务与 `src/`、`app/` 共享；入口为 **entry-harmony.js** + **App.harmony.tsx**（裸 RN + React Navigation），无 Expo。依赖与脚本见 [PLAN_A](docs/PLAN_A_HARMONYOS_RNOH.md)。

## 鸿蒙侧首次跑 Metro（阶段 2 后）

1. 执行 `./scripts/install-harmony-deps.sh`（会备份并替换为 package.harmony.json 后 `npm install`）。
2. 若需 Babel：`cp babel.config.harmony.js babel.config.js`。
3. 启动 Metro：`npm start`（即 `react-native start`），鸿蒙设备/模拟器加载 bundle 入口为 **entry-harmony.js**。

## 环境与 Codegen

- 环境检查：[docs/HARMONY_ENV_CHECKLIST.md](docs/HARMONY_ENV_CHECKLIST.md)
- Codegen：在项目根目录配置 `npm run codegen`，输出到 `harmony/entry/src/main/cpp/generated` 与 RNOH 模块路径，见 [docs/RNOH_GITEE_README.md](docs/RNOH_GITEE_README.md)。
