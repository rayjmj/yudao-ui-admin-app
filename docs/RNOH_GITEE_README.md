# React Native 适配纯血鸿蒙 — Gitee 文档要点

本文档整理自 [Gitee react-native-oh-library](https://gitee.com/react-native-oh-library) 的**使用说明**与**开发文档**，便于本仓库在方案 A（RNOH）实施时查阅。具体以 Gitee 最新文档为准。

---

## 一、文档来源

| 仓库 | 说明 | 链接 |
|------|------|------|
| **usage-docs** | 三方库**使用**说明（每个库的安装、配置、示例） | [usage-docs](https://gitee.com/react-native-oh-library/usage-docs) |
| **docs** | 三方库**开发/迁移**文档（新架构、Codegen、TurboModule、Fabric） | [docs](https://gitee.com/react-native-oh-library/docs) |

- 环境搭建：见 OpenHarmony SIG 的 [ohos_react_native 环境搭建](https://gitee.com/openharmony-sig/ohos_react_native)（usage-docs 简介中有链接）。
- 本文档**不涉及** RNOH 框架本身的安装与工程初始化，仅摘录与「三方库使用、迁移、鸿蒙化」相关的要点。

---

## 二、三方库命名与发布

- **NPM 公仓坐标**：`@react-native-oh-tpl`（鸿蒙化后的库统一发布在该 scope 下）。
- **补丁化移植**：鸿蒙化库**不替换原库名**，通过 `package.json` 的 `harmony.alias` 指向原库名，实现「写原库名、跑鸿蒙实现」：
  ```json
  {
    "name": "@react-native-oh-tpl/react-native-svg",
    "harmony": { "alias": "react-native-svg" }
  }
  ```
- 使用方式：安装 `@react-native-oh-tpl/react-native-xxx` 后，代码里仍写 `import xxx from "react-native-xxx"`，在 HarmonyOS 平台会自动解析到鸿蒙化库。

---

## 三、使用前必读：Codegen 与 C-API

### 3.1 Codegen（桥接代码生成）

- 大部分 ArkTS 三方库**已支持 Codegen**，使用前**必须先执行 Codegen 生成桥接代码**，否则可能报错：
  ```text
  cannot find module '@rnoh/react-native-openharmony/generated/ts' or its corresponding type declarations.
  ```
- 在 RN 工程 `package.json` 中配置脚本（路径按实际工程调整）：
  ```json
  "codegen": "react-native codegen-harmony --cpp-output-path ./harmony/entry/src/main/cpp/generated --rnoh-module-path ./harmony/entry/oh_modules/@rnoh/react-native-openharmony"
  ```
- 执行：`npm run codegen`。会在 `cpp-output-path` 下生成 C++，在 `rnoh-module-path` 下生成 ArkTS/TS。
- **注意**：生成路径必须在当前工程内，建议将 Harmony 原生工程放在 RN 工程内（如 `RN项目/harmony/`），否则可能报 “Tried to remove files outside current working directory”。
- 生成后需在 `harmony/entry/src/main/cpp/CMakeLists.txt` 中引入生成的 C++，并在 `PackageProvider.cpp` 中注册 `RNOHGeneratedPackage`。详见 usage-docs 的 [Codegen 使用指导](https://gitee.com/react-native-oh-library/usage-docs/blob/master/zh-cn/codegen.md)。

### 3.2 C-API 架构

- RN 在鸿蒙侧基于 **C-API** 做底层适配，性能优于纯 ArkTS 方案；三方库中非叶子节点（容器型）和追求性能的库已做 **C-API 化**（如 safe-area-context、linear-gradient、svg）。
- 鸿蒙工程需**开启 C-API**（默认开启）：
  ```ts
  // entry/src/main/ets/pages.ets
  RNApp({
    rnInstanceConfig: {
      enableCAPIArchitecture: true,
      // ...
    }
  })
  ```
- 使用方式：在 RN 侧无需改代码，只要安装对应 `@react-native-oh-tpl/*` 并完成 Codegen 与 Link 即可。

---

## 四、三方库分类与移植策略（来自 docs）

| 类型 | 特征 | 移植要点 |
|------|------|----------|
| **原生库** | 含 `android/`、`ios/` 等原生目录 | JS 适配新架构 + 鸿蒙平台；Codegen 搭桥；ArkTS 复刻原生逻辑 |
| **JS 库** | 依赖 react-native，但无 android/ios | 主要做 RN JS 侧鸿蒙平台适配 + 测试 |
| **纯 JS 库** | 不依赖 react-native | 无移植开发，跨平台直接可用，仅需测试 |

鸿蒙平台**仅支持新架构**，无「从老架构迁移」一说；原生侧参考 C++ NAPI 与原生层文档。

---

## 五、与本项目相关的鸿蒙化库（来自 usage-docs 总览表）

以下为 usage-docs 中「原库名 → 鸿蒙化库名（npm）」的摘录，对应本仓库当前依赖或方案 A 可能用到的库。

| 原库名 | 鸿蒙化库名（npm） | 备注 |
|--------|-------------------|------|
| @react-native-async-storage/async-storage | @react-native-oh-tpl/async-storage | 基线 1.21.0 |
| @react-native-community/datetimepicker | @react-native-oh-tpl/datetimepicker | 基线 7.6.2 |
| @react-native-community/netinfo | @react-native-oh-tpl/netinfo | 基线 11.1.0 |
| @react-native-community/geolocation | @react-native-oh-tpl/geolocation | 定位 |
| react-native-gesture-handler | @react-native-oh-tpl/react-native-gesture-handler | 手势 |
| react-native-reanimated | @react-native-oh-tpl/react-native-reanimated | 基线 3.6.0 |
| react-native-safe-area-context | @react-native-oh-tpl/react-native-safe-area-context | 基线 4.7.4 |
| react-native-screens | 无独立 tpl 包，见文档 | 直接使用原库名，见 usage-docs |
| react-native-webview | @react-native-oh-tpl/react-native-webview | 基线 13.10.2 |
| react-native-maps | @react-native-oh-tpl/react-native-maps | 基线 1.10.3 |
| react-native-image-picker | @react-native-oh-tpl/react-native-image-picker | 基线 7.0.3 |
| @react-native-clipboard/clipboard | @react-native-oh-tpl/clipboard | 剪贴板 |
| react-native-document-picker | @react-native-oh-tpl/react-native-document-picker | 文档选择 |
| react-native-popover-view | @react-native-oh-tpl/react-native-popover-view | 气泡 |
| react-native-calendars | 文档有说明，无 tpl 包时需看文档 | usage-docs 有单独条目 |
| @react-navigation/native、stack、bottom-tabs | 无 tpl 或见 elements/native-stack | 见 usage-docs 各导航文档 |
| @react-navigation/elements | @react-native-oh-tpl/elements | |
| @react-navigation/native-stack | @react-native-oh-tpl/native-stack | |
| react-native-svg | @react-native-oh-tpl/react-native-svg | C-API，见 react-native-svg-capi |
| jpush-react-native | @react-native-oh-tpl/jpush-react-native | 极光推送（可作推送方案之一） |

- **Expo 系**（expo-*）：usage-docs 中无官方 Expo 鸿蒙化包，需用上述**社区原生等价库**替代（如 image-picker、datetimepicker、geolocation、clipboard、document-picker 等）。
- **阿里云推送**：无现成 @react-native-oh-tpl 条目，需评估极光鸿蒙版或华为推送 + 自封装。

每个库的**安装版本、配置、Link、Codegen 要求**以 usage-docs 中该库的单独文档为准。

---

## 六、新架构迁移（开发文档，迁移自研库时参考）

- **判断是否支持新架构**：看 `package.json` 是否有 `codegenConfig`；或是否存在导出 `TurboModuleRegistrySpec` / `codegenNativeComponent` 的 Native 命名的 js/ts 文件。
- **TurboModule**：需提供 `Native*.ts` 并导出 `TurboModuleRegistry.get<Spec>("模块名")`；**HarmonyOS 的 Codegen 仍在开发中**，当前以 usage-docs 与 RNOH 官方说明为准。
- **Fabric 组件**：需提供 `*NativeComponent.ts` 并导出 `codegenNativeComponent`。
- 迁移文档见 docs 的 [迁移三方库到新框架](https://gitee.com/react-native-oh-library/docs/blob/master/zh-cn/migration.md)。

---

## 七、本仓库可执行的下一步

1. **方案 A 依赖表**：在 `docs/PLAN_A_HARMONYOS_RNOH.md` 中，将「鸿蒙侧方案」列改为上表中的 **@react-native-oh-tpl 包名** + 「按 usage-docs 该库文档配置 Codegen/Link」。
2. **实施时**：每个依赖到 [usage-docs 中文目录](https://gitee.com/react-native-oh-library/usage-docs/tree/master/zh-cn) 打开对应 md，按文档安装、配置 codegen、C++/PackageProvider 注册。
3. **环境与工程结构**：以 [ohos_react_native 环境搭建](https://gitee.com/openharmony-sig/ohos_react_native) 为准，保证 `harmony/` 在 RN 工程内并正确配置 Codegen 输出路径。

以上内容均来自 Gitee react-native-oh-library 公开文档，后续若有更新以原仓库为准。
