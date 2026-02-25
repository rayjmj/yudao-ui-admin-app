# 纯血鸿蒙（HarmonyOS NEXT）兼容说明

本文档说明当前 yudao-ui-admin-app（Expo + React Native 0.81）若要兼容纯血鸿蒙的可行路径与取舍。

## 一、背景

- **纯血鸿蒙（HarmonyOS NEXT）**：不再兼容 Android，无法直接运行 APK，需鸿蒙原生应用（.hap，ArkTS/ArkUI 或适配后的跨平台方案）。
- **当前技术栈**：Expo SDK 54、React Native 0.81.5、expo-router、大量 Expo 与 RN 原生模块。
- **结论**：**无法「零改动」直接跑在纯血鸿蒙上**，需要做架构与依赖上的选择。

---

## 二、可选方案概览

| 方案 | 工作量 | 风险 | 说明 |
|------|--------|------|------|
| **A. 使用 RNOH（React Native Open Harmony）** | 高 | 中 | 用社区鸿蒙适配层，需脱离 Expo、降级 RN、替换/适配原生模块 |
| **B. 等待官方/社区支持** | 低 | 中 | 等 Expo 或 RN 官方/RNOH 支持 RN 0.81+ 与纯血鸿蒙 |
| **C. 鸿蒙独立应用（ArkTS）** | 很高 | 低 | 用 DevEco 写鸿蒙壳，业务逻辑可部分复用（接口/类型），UI 与原生能力需重写 |

---

## 三、方案 A：基于 RNOH 适配（在现有 RN 栈上接鸿蒙）

### 3.1 现状与约束

- **RNOH** 当前主要支持 **React Native 0.72.x、0.77.x**，**尚未支持 0.81**。
- **Expo** 无官方鸿蒙支持；RNOH 针对的是**裸 React Native 工程**，不接 Expo 管理原生。
- 因此若要走 RNOH，需要：
  1. **脱离 Expo 的 native 管理**：用 `expo prebuild` 生成裸工程后，把鸿蒙端作为「另一个平台」加进来；或直接维护一份 RNOH 模板工程，把现有 JS/TS 业务迁过去。
  2. **接受 RN 版本降级**（例如降到 0.72 或 0.77），或等待 RNOH 支持 0.81 后再迁。

### 3.2 若采用 RNOH 的大致步骤

1. **环境**
   - 安装 DevEco Studio、HarmonyOS SDK、配置 OHPM 等（参考华为/OpenHarmony 文档）。
   - 设置环境变量，如：`RNOH_C_API_ARCH=1`（按 RNOH 文档要求）。

2. **工程结构**
   - 在现有项目根目录新增 `harmony` 目录，或单独建一个「鸿蒙 RN 工程」。
   - 使用 [@react-native-oh/react-native-harmony](https://www.npmjs.com/package/@react-native-oh/react-native-harmony) 及 RNOH 推荐的 RN 版本（如 0.72.5），初始化鸿蒙工程（ArkTS 入口 + 配置）。

3. **业务代码复用**
   - 将当前 `app/`、`src/` 等 **JS/TS 业务与路由** 尽量抽成与平台无关的代码，在 RNOH 工程中引用（通过 monorepo 或 npm 引用均可）。
   - 路由：当前为 expo-router，RNOH 侧需用 React Navigation 等替代并保持路由表一致，或先做一层简单封装。

4. **原生能力与三方库替换**
   - 下列能力在本项目中大量使用，需在鸿蒙侧逐项处理：

   | 当前依赖 | 鸿蒙侧思路 |
   |----------|------------|
   | Expo (expo-router, expo-camera, expo-location, expo-image-picker 等) | 无官方鸿蒙版；需用 RNOH 兼容的替代实现或自行封装鸿蒙原生 API |
   | react-native-maps | 需替换为鸿蒙地图或 RNOH 社区地图封装 |
   | react-native-reanimated | 有 [react-native-harmony-reanimated](https://github.com/react-native-oh-library/react-native-harmony-reanimated) 等，需核对与所选 RN 版本兼容性 |
   | react-native-webview | 需查 RNOH 是否有对应 WebView 组件或鸿蒙 Web 能力封装 |
   | aliyun-react-native-push | 需替换为华为/鸿蒙推送或鸿蒙版阿里推送（若有） |
   | 其他 @react-native-community/*、expo-* | 逐一到 [RNOH 三方库文档](https://gitee.com/react-native-oh-library/usage-docs) 查是否有鸿蒙版或替代 |

5. **构建与调试**
   - 使用 DevEco Studio 打开 `harmony` 工程，配置签名与设备/模拟器，用 Hvigor 构建 .hap。
   - JS 侧仍用 Metro 等现有工具；鸿蒙侧只负责原生壳与 RNOH 桥接。

### 3.3 方案 A 详细计划

- **分阶段实施计划**（阶段 0～5、任务清单、依赖替换表、预估周期）：见 **[方案 A 详细实施计划](./PLAN_A_HARMONYOS_RNOH.md)**。

### 3.4 方案 A 小结

- **可行**，但依赖 RN 降级或等 RNOH 支持 0.81，且需逐步替换/适配所有 Expo 与原生模块，**工作量大、周期长**。
- 适合：希望尽量复用现有 React 业务逻辑、能接受维护「iOS + Android + Harmony」三端 RN 工程的情况。

---

## 四、方案 B：等待官方/社区支持

- **React Native 官方**：目前未将 HarmonyOS 列入短期计划；若社区或华为推动，未来可能会有官方或半官方支持。
- **Expo**：暂无鸿蒙计划；若 RN 支持鸿蒙，Expo 后续可能跟进。
- **RNOH**：持续在跟进 OpenHarmony/HarmonyOS，可关注其是否支持 RN 0.81+ 以及「Expo 兼容层」类方案。

**建议**：若短期内不必上架纯血鸿蒙，可先保持现有技术栈，关注 RNOH 与华为生态的发布说明，再决定是否走方案 A 或 C。

---

## 五、方案 C：鸿蒙独立应用（ArkTS + 业务复用）

- 使用 **DevEco Studio** 新建 **Stage 模型 + ArkTS** 的鸿蒙应用。
- **UI 与系统能力**：全部用 ArkUI + 鸿蒙 API 重写（地图、推送、相机、定位等用鸿蒙对应能力）。
- **可复用部分**：
  - 接口定义、类型、请求层（若为纯 TS 且无 RN 依赖），可抽成共享 npm 包或 copy 到鸿蒙工程。
  - 业务规则、状态机、部分工具函数（无 RN/Expo 依赖的部分）。

这样得到的是「鸿蒙原生应用 + 共享业务逻辑」，**不依赖 React Native 在鸿蒙上的存在**，适合对性能与生态合规要求高、能接受重写 UI 与集成的团队。

---

## 六、推荐路线（结合当前项目）

1. **短期**  
   - 维持现有 **Expo + RN 0.81**，专注 iOS/Android。  
   - 在架构上尽量把「业务逻辑、接口、类型」与「UI/平台能力」解耦，便于以后抽离到 RNOH 或 ArkTS 项目。

2. **若 1～2 年内必须上纯血鸿蒙**  
   - **优先跟进 RNOH**：看其是否支持 RN 0.81、是否提供 Expo 兼容或迁移指南；若支持，再按方案 A 做「降级 + 替换原生模块」的评估。  
   - **若 RNOH 长期不跟 0.81**：在「降级到 0.72/0.77 走 RNOH」与「鸿蒙独立 ArkTS 应用」之间做投入产出比选择。

3. **若鸿蒙为战略必选且对体验要求高**  
   - 可规划**独立鸿蒙应用**（方案 C），把本仓库当作「接口与业务规则」的共享层，鸿蒙端只复用这一层，其余用 ArkTS 重写。

---

## 七、可用的参考链接

- **[本仓库：RN 适配纯血鸿蒙 Gitee 文档要点](docs/RNOH_GITEE_README.md)** — 整理自 [react-native-oh-library](https://gitee.com/react-native-oh-library)（Codegen、C-API、@react-native-oh-tpl、补丁化）
- [RNOH 三方库使用说明 usage-docs](https://gitee.com/react-native-oh-library/usage-docs) — 各库安装与配置
- [RNOH 三方库开发文档 docs](https://gitee.com/react-native-oh-library/docs) — 新架构迁移、TurboModule、Fabric
- [RNOH 使用与适配说明（InfoQ）](https://www.infoq.cn/article/tbrp6bycznxedy1s5fzs)
- [React Native Open Harmony（Gitee）](https://gitee.com/openharmony-sig/ohos_react_native) / [rnoh（GitHub）](https://github.com/ohosgg/rnoh)
- [HarmonyOS 应用迁移与 ArkTS 开发（华为文档/社区）](https://developer.harmonyos.com/)

以上为基于当前公开信息与项目结构的兼容思路，具体实施时请以华为与 RNOH 最新文档为准。
