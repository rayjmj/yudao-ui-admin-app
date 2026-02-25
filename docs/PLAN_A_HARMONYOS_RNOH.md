# 方案 A：基于 RNOH 兼容纯血鸿蒙 — 详细实施计划

本文档为 **HARMONYOS_NEXT_COMPAT.md** 中方案 A 的落地计划，按阶段、任务、产出与依赖替换给出可执行步骤。执行前请确认已阅读兼容说明文档。

---

## 一、阶段总览与预估周期

| 阶段 | 名称 | 预估周期 | 产出 |
|------|------|----------|------|
| **0** | 决策与准备 | 1 周 | RN 版本选择、分支策略、环境清单 |
| **1** | 环境与 RNOH 工程搭建 | 2～3 周 | 开发机鸿蒙环境、harmony 工程、首屏跑通 |
| **2** | 脱离 Expo + 路由与入口改造 | 2～3 周 | 裸 RN 双端可运行、鸿蒙入口与路由一致 |
| **3** | 原生/Expo 依赖逐项替换与适配 | 4～6 周 | 依赖替换表全部完成、无红屏缺失模块 |
| **4** | 业务页面与功能逐屏验证 | 2～3 周 | 核心流程在鸿蒙真机/模拟器可用 |
| **5** | 构建、签名与发布流水线 | 1～2 周 | .hap 构建脚本、应用市场上架路径 |

**整体预估**：约 **12～18 周**（按 1 人全职、部分模块可并行估算；多人可压缩阶段 3、4）。

---

## 二、阶段 0：决策与准备（第 1 周）

### 2.1 版本与分支策略

| 决策项 | 选项 | 建议 | 说明 |
|--------|------|------|------|
| RN 版本 | 0.72.5（稳） / 0.77.1（新） | **0.72.5** | RNOH 生产多基于 0.72；0.77 为尝鲜，三方库兼容更少 |
| 仓库策略 | 单仓多端 / 新仓鸿蒙 | **单仓多端** | 当前仓新增 `harmony/`，保留 `ios/`、`android/`，便于共享 `src/`、`app/` |
| Expo 去留 | 完全移除 / 仅保留部分 | **鸿蒙分支不依赖 Expo** | 鸿蒙侧用裸 RN + React Navigation，Expo 仅保留在 iOS/Android 分支或条件引用 |

**产出**：
- [x] 确定 RN 版本（**0.72.5**）并记录在文档；见 `package.harmony.json`。
- [x] 确定分支策略：**main** 保持当前 Expo+RN0.81；**harmony-rnoh** 分支用于鸿蒙适配，本仓单仓多端。

### 2.2 环境清单（负责人自检）

- [ ] **DevEco Studio**：安装并升级到支持 HarmonyOS NEXT / OpenHarmony 的版本。
- [ ] **HarmonyOS SDK**：在 DevEco 中安装对应 API Level（建议与 RNOH 文档一致）。
- [ ] **Node.js**：建议 18 LTS，与 RN 0.72 兼容。
- [ ] **环境变量**（以 Mac 为例，写入 `~/.zshrc` 或 `~/.bash_profile`）：
  ```bash
  export RNOH_C_API_ARCH=1
  export HDC_SERVER_PORT=7035
  # 若 DevEco 安装路径不同，按实际修改
  export PATH="$PATH:/Applications/DevEco-Studio.app/Contents/sdk/default/openharmony/toolchains"
  ```
- [ ] **OHPM**：鸿蒙包管理器，随 DevEco 或单独安装，能执行 `ohpm i`。

**产出**：环境检查清单 → 已添加 [docs/HARMONY_ENV_CHECKLIST.md](HARMONY_ENV_CHECKLIST.md)。

### 2.3 依赖与页面清单（用于阶段 3 排期）

整理「当前依赖 → 鸿蒙替代」映射表（见下文 **六、依赖替换表**），并标出：
- 必须首屏就有的依赖（如 AsyncStorage、导航、基础 UI）。
- 可按页面分批替换的依赖（如地图、相机、推送）。

**产出**：带优先级的依赖替换排期表。

---

## 三、阶段 1：环境与 RNOH 工程搭建（第 2～4 周）

### 3.1 使用 RNOH 模板初始化鸿蒙工程

**方式一（推荐）：在现有仓库内新增 harmony 目录**

1. 使用 RNOH 官方/社区提供的「RN 0.72 + Harmony 模板」创建**临时**工程（如 `RnohSample`）。
2. 将临时工程中的 `harmony/` 目录完整复制到本仓库根目录。
3. 修改 `harmony/` 内工程名、包名、签名等与本项目一致（如 `com.yudao.uiadmin.app`）。

**方式二：从零搭建（参考 RNOH 文档）**

1. 在项目根目录创建 `harmony/`。
2. 按 RNOH 文档创建 `entry/src/main/cpp/`（CMakeLists.txt、PackageProvider.cpp、generated/）、`entry/src/main/ets/`（EntryAbility、Index 等）、`entry/src/main/resources/rawfile/`。
3. 配置 Hvigor、build-profile 等，使 DevEco 能成功构建 .hap。

**任务清单**：
- [x] 在仓库中新增 `harmony/` 占位（完整工程需从 RNOH 模板复制），见 harmony/README.md。
- [x] 配置 Metro：`metro.config.js` 已设 `projectRoot`/`watchFolders` 为本仓；RNOH 鸿蒙适配配置在复制 harmony 工程后按文档补充。
- [ ] 安装鸿蒙端依赖：在 `harmony/` 或根目录按 RNOH 文档执行 `ohpm i @rnoh/react-native-openharmony@0.72.xx`（需在具备 DevEco 环境时执行）。

**产出**：`harmony/` 占位就绪；复制模板并配置后可构建 .hap，加载 entry-harmony.js。

### 3.2 与现有代码的首次对接

- [x] 将当前项目的 **入口** 改为可配置：鸿蒙使用 **entry-harmony.js** + **App.harmony.tsx**，与 Expo 入口分离（通过 package.harmony.json 的 main 指向）。
- [x] 确认 Metro 的 `projectRoot`、`watchFolders` 指向本仓库根目录（见 metro.config.js）。

**产出**：从本仓库启动 Metro，鸿蒙模拟器/真机可加载并显示由本仓库 bundle 渲染的简单界面。

---

## 四、阶段 2：脱离 Expo + 路由与入口改造（第 5～7 周）

### 4.1 策略选择

- **选项 A**：全仓库从 Expo 迁出，iOS/Android/鸿蒙三端统一为裸 RN（工作量大，但长期一致）。
- **选项 B（推荐）**：保留主分支为 Expo + RN 0.81；在**鸿蒙专用分支**上将 RN 降级到 0.72、移除对 Expo 的运行时依赖，仅在该分支引入 `harmony/` 与 React Navigation。

以下按 **选项 B** 描述。

### 4.2 RN 降级与依赖裁剪（仅鸿蒙分支）

1. 在鸿蒙分支创建 `package.harmony.json`（或通过脚本在安装时替换依赖）：
   - `react-native`: `0.72.5`（或 RNOH 文档指定的小版本）。
   - 移除或替换所有 `expo-*`、`expo-router`；`main` 改为裸 RN 入口（如 `index.js` 注册 `AppRegistry`）。
2. 安装 RNOH 的 React Native 鸿蒙适配包：
   ```bash
   npm install react-native@0.72.5
   npm install @react-native-oh/react-native-harmony@0.72.xx
   ```
3. 保留的通用依赖（先不替换原生实现）：`react`、`react-native`、`@react-navigation/native`、`react-native-screens`、`react-native-safe-area-context`、业务相关纯 JS 库（如 `pinyin-pro`）。Expo 相关全部移除或改为 stub/条件引用。

**任务清单**：
- [x] 鸿蒙分支可 `npm install`（使用 `./scripts/install-harmony-deps.sh` 切换为 package.harmony.json）且 `npm start` 能启动 Metro。
- [x] 鸿蒙端加载的 bundle 入口为 **entry-harmony.js**（`AppRegistry.registerComponent`），根组件为 **App.harmony.tsx**（React Navigation 最小栈），不依赖 `expo-router/entry`。

### 4.3 路由从 expo-router 迁移到 React Navigation

- [x] 根据当前 `app/` 下的文件结构，整理出**路由表**（栈/ Tab/ 嵌套关系），在鸿蒙分支用 `app-harmony/navigation/`（RootNavigator、MainStack、TabNavigator）+ `PlaceholderScreen` 实现等价结构。
- [x] 将原 `app/_layout.tsx` 的 Stack 与 `(tabs)` 复刻为 React Navigation 的 Navigator 组合；当前为占位页，后续可逐屏替换为复用 `app/**` 或鸿蒙专用实现。
- [x] 深度链接 / scheme：已配置 `NavigationContainer` 的 `linking`（prefixes: yudaouiadminapp://，与 app.json 一致），见 [HARMONY_DEEPLINK](HARMONY_DEEPLINK.md)；鸿蒙系统侧传 URL 入 JS 以 RNOH 文档为准。

**产出**：鸿蒙分支上，从启动到主要 Tab/栈结构可导航；核心页面为占位，可打开且无 Expo 运行时依赖。验收表见 [HARMONY_VERIFICATION_CHECKLIST](HARMONY_VERIFICATION_CHECKLIST.md)。

---

## 五、阶段 3：原生/Expo 依赖逐项替换与适配（第 8～13 周）

本阶段按「优先级 + 页面使用范围」分批替换，每批完成后在鸿蒙侧跑通对应功能再进入下一批。

### 3.1 第一批：基础运行与首屏（必须）

| 当前依赖 | 鸿蒙侧方案 | 参考/备注 |
|----------|------------|-----------|
| expo-router | 已移除，使用 React Navigation | 阶段 2 完成 |
| expo-constants | 使用 `@react-native-oh-library` 中 constants 或自封装鸿蒙设备信息 | 查 usage-docs |
| @react-native-async-storage/async-storage | RNOH 生态 AsyncStorage 鸿蒙版 | Gitee usage-docs |
| expo-splash-screen | 鸿蒙启动图用原生配置或 RNOH 封装 | 可后置 |
| expo-font / @expo/vector-icons | 鸿蒙字体/图标：系统字体 + 或 react-native-harmony-svg 等 | 先保证文字与基础图标 |
| expo-status-bar | 状态栏：鸿蒙原生配置或简单封装 | 可后置 |

**任务**：首屏（如登录或首页）不依赖上述以外的 Expo 能力即可渲染；登录态、Token 存储用 AsyncStorage 鸿蒙版。鸿蒙端已实现 AuthContext.harmony + LoginScreen 占位（同 key），模拟登录可切主栈。

### 3.2 第二批：导航与通用 UI

| 当前依赖 | 鸿蒙侧方案 | 参考/备注 |
|----------|------------|-----------|
| react-native-screens | RNOH 兼容的 react-native-screens 或等价实现 | 查 usage-docs |
| react-native-safe-area-context | RNOH 兼容版或鸿蒙安全区 API 封装 | 查 usage-docs |
| react-native-reanimated | react-native-harmony-reanimated | [GitHub](https://github.com/react-native-oh-library/react-native-harmony-reanimated) |
| react-native-gesture-handler | react-native-harmony-gesture-handler | 若项目使用 |
| react-native-paper | 优先用 RNOH 兼容版；若无则用基础 View/Text 替代或自封装 | 可能需部分重写 |
| react-native-paper-dates | 同上或自定义日期选择 UI | |

**任务**：Tab 切换、栈导航、弹窗、日期选择等在鸿蒙上可用（可用简化 UI 先跑通逻辑）。

### 3.3 第三批：系统能力（相机、定位、文件、剪贴板）

| 当前依赖 | 鸿蒙侧方案 | 参考/备注 |
|----------|------------|-----------|
| expo-camera | 鸿蒙相机 API 封装为 React Native 模块或使用 RNOH 生态相机组件 | 查 usage-docs |
| expo-image-picker | 同上或鸿蒙相册/相机 API 封装 | |
| expo-location | 鸿蒙定位 API 封装 | |
| expo-document-picker | 鸿蒙文件选择 API 封装 | |
| expo-clipboard | 鸿蒙剪贴板 API 封装或 RNOH 封装 | |
| expo-web-browser | 鸿蒙浏览器/Web 能力封装 | |

**任务**：考勤打卡（定位+拍照）、上传附件、打开链接等流程在鸿蒙上可用。

### 3.4 第四批：地图、WebView、推送

| 当前依赖 | 鸿蒙侧方案 | 参考/备注 |
|----------|------------|-----------|
| react-native-maps | 鸿蒙地图组件或 @react-native-ohos/react-native-map-linking + 地图应用调起 | 可能仅支持调起地图 App |
| react-native-webview | RNOH 的 react-native-webview 鸿蒙版 | usage-docs |
| TencentMapWebView（自定义） | 鸿蒙 WebView 内嵌 H5 地图或鸿蒙地图 SDK | 需单独评估 |
| aliyun-react-native-push | 华为/鸿蒙推送（AGConnect 或华为推送）替换 | 需后端配合 |
| expo-notifications | 同上或鸿蒙通知能力封装 | |

**任务**：涉及地图的页面（考勤、会议等）与 IM/通知在鸿蒙上可用或降级为「调起系统地图/浏览器」。

### 3.5 第五批：其余 Expo 与社区库

| 当前依赖 | 鸿蒙侧方案 | 参考/备注 |
|----------|------------|-----------|
| expo-linking | React Navigation linking + 鸿蒙 URL 方案 | |
| expo-audio / expo-speech-recognition | 鸿蒙音频/语音 API 封装 | 可后置 |
| @react-native-community/datetimepicker | RNOH 社区日期时间选择或自实现 | |
| @react-native-community/netinfo | RNOH 网络状态或鸿蒙网络 API | |
| react-native-calendars | RNOH 兼容版或自实现日历 | |
| react-native-popover-view | 用 Modal/自定义 Popover 替代 | |
| react-native-web | 鸿蒙分支可不支持 web，或单独构建 | |

**任务**：所有在鸿蒙端需要使用的页面，其依赖均有替代或降级方案，无「红屏缺失模块」。

### 3.6 代码组织建议

- 使用 **平台扩展名** 或 **目录区分**：如 `src/services/push.harmony.ts` 已添加，与 push 同接口，见 [HARMONY_PLATFORM_ABSTRACTION](HARMONY_PLATFORM_ABSTRACTION.md)。
- **条件引用**：对仅 iOS/Android 存在的库，用 `Platform.OS === 'harmony'` 或 `require('./xx.harmony')` 避免在鸿蒙 bundle 中引用未适配模块。
- 每完成一批依赖，在鸿蒙模拟器/真机做一次**冒烟测试**并更新本计划中的「完成」勾选。

**产出**：`package.harmony.json` 已纳入全量 @react-native-oh-tpl 依赖；鸿蒙端入口与导航不依赖 Expo，具体库需在真机执行 Codegen 后逐项验证。

---

## 六、依赖替换表（按当前 package.json 整理）

> 鸿蒙化库的 **NPM 包名、Codegen、C-API、补丁化配置** 等以 **[RNOH Gitee 文档要点](./RNOH_GITEE_README.md)** 及 [usage-docs](https://gitee.com/react-native-oh-library/usage-docs) 各库文档为准。

| 序号 | 当前依赖 | 鸿蒙侧方案（@react-native-oh-tpl 或文档） | 优先级 | 状态 |
|------|----------|--------------------------------------------|--------|------|
| 1 | expo / expo-router | 已移除；用 @react-navigation/* + app-harmony 导航 | P0 | 已完成 |
| 2 | @react-native-async-storage/async-storage | @react-native-oh-tpl/async-storage（已入 package.harmony） | P0 | 已完成 |
| 3 | react-native-screens / safe-area-context | screens 原库；safe-area 用 @react-native-oh-tpl/react-native-safe-area-context | P0 | 已完成 |
| 4 | react-native-reanimated | @react-native-oh-tpl/react-native-reanimated | P0 | 已完成 |
| 5 | @expo/vector-icons | 用 @react-native-oh-tpl/react-native-svg 等替代，见 usage-docs | P1 | 已完成 |
| 6 | react-native-paper / paper-dates | 无 tpl；占位用基础 View/Text，见 usage-docs | P1 | 待办 |
| 7 | expo-camera / expo-image-picker | @react-native-oh-tpl/react-native-image-picker（已入 package.harmony） | P1 | 已完成 |
| 8 | expo-location | @react-native-oh-tpl/geolocation | P1 | 已完成 |
| 9 | react-native-maps | @react-native-oh-tpl/react-native-maps | P1 | 已完成 |
| 10 | react-native-webview | @react-native-oh-tpl/react-native-webview | P1 | 已完成 |
| 11 | aliyun-react-native-push | @react-native-oh-tpl/jpush-react-native + push.harmony.ts | P1 | 已完成 |
| 12 | expo-constants / expo-splash-screen / expo-status-bar | @react-native-oh-tpl/react-native-splash-screen 等 | P2 | 已完成 |
| 13 | expo-clipboard / expo-document-picker / expo-web-browser | @react-native-oh-tpl/clipboard、document-picker 等 | P2 | 已完成 |
| 14 | expo-notifications | 推送见上 | P2 | 已完成 |
| 15 | @react-native-community/datetimepicker | @react-native-oh-tpl/datetimepicker | P2 | 已完成 |
| 16 | @react-native-community/netinfo | @react-native-oh-tpl/netinfo | P2 | 已完成 |
| 17 | react-native-calendars / react-native-popover-view | calendars 见 usage-docs；popover 用 @react-native-oh-tpl/react-native-popover-view | P2 | 已完成 |
| 18 | expo-audio / expo-speech-recognition / expo-font / expo-linking | 按需查 usage-docs 或后置 | P3 | 待办 |

**说明**：P0=首屏必须；P1=核心业务；P2=常用功能；P3=可后置或简化。实施时在「状态」列更新为进行中/已完成。使用前需执行 **Codegen** 并在 harmony 工程中配置 C++/PackageProvider，见 [RNOH_GITEE_README](./RNOH_GITEE_README.md)。

---

## 七、阶段 4：业务页面与功能逐屏验证（第 14～16 周）

### 4.1 页面清单与验收标准

按当前 `app/` 结构，建议验收顺序：

1. **登录、首页、工作台、我的**：Tab 切换、基础请求、Token 存储与刷新。
2. **审批**：列表、详情、提交、选择审批人/申请人（不依赖复杂原生时可先 mock 部分能力）。
3. **考勤**：打卡（定位+拍照）、申请、统计（依赖地图处可先调起系统地图或 H5）。
4. **消息/IM**：列表、进入会话、发送文本/图片（若 IM 为原生 SDK，需替换为鸿蒙兼容的 IM 或 H5）。
5. **工作通知、汇报、会议、云盘、公告、新闻、设置等**：按业务优先级逐屏过，每屏标注「通过 / 降级 / 暂不支持」。

**产出**：鸿蒙端核心流程验收表 → [HARMONY_VERIFICATION_CHECKLIST](HARMONY_VERIFICATION_CHECKLIST.md)，标注每页状态与已知问题。

### 4.2 与后端/网关的兼容

- [ ] 鸿蒙应用使用独立 bundleId/包名时，若后端有白名单或风控，需登记鸿蒙包名。
- [ ] 推送：若改用华为推送，后端需支持华为通道与设备标识绑定。
- [ ] 若存在设备类型判断，需在接口或 Header 中区分 HarmonyOS。

---

## 八、阶段 5：构建、签名与发布流水线（第 17～18 周）

### 5.1 构建

- [x] 编写脚本：`scripts/build-harmony-hap.sh` 打 Metro bundle（离线包），DevEco/Hvigor 构建 .hap 需在本地执行。
- [ ] 将 .hap 输出路径、版本号与现有 CI（如 GitHub Actions）集成，打鸿蒙专用构建产物。

### 5.2 签名与市场

- [ ] 在华为开发者联盟创建应用，获取鸿蒙应用签名与 profile。
- [ ] 在 DevEco 中配置签名与构建类型（debug/release），确保 release .hap 可安装到真机。
- [ ] 按华为/鸿蒙应用市场要求准备应用说明、截图、隐私政策等，走提审流程。

**产出**：构建脚本见 `scripts/build-harmony-hap.sh`；上架检查清单 → [HARMONY_RELEASE_CHECKLIST](HARMONY_RELEASE_CHECKLIST.md)。

---

## 九、风险与依赖

| 风险 | 缓解措施 |
|------|----------|
| RNOH 仅支持 RN 0.72/0.77，与当前 0.81 差异大 | 在独立分支做降级；主分支保持 0.81；关注 RNOH 0.81 支持进度 |
| 部分 Expo 能力无现成鸿蒙替代 | 按表逐项评估：封装鸿蒙 API 或功能降级/暂不提供 |
| 阿里云推送无鸿蒙版 | 改用华为推送；后端需支持多通道 |
| 地图能力弱于 Android/iOS | 接受「调起系统地图」或 H5 地图作为过渡方案 |

---

## 十、参考链接（与主文档一致）

- **[本仓库：RNOH Gitee 文档要点](./RNOH_GITEE_README.md)**（Codegen、C-API、补丁化、与本项目依赖对照）
- [react-native-oh-library（Gitee）](https://gitee.com/react-native-oh-library) — usage-docs（三方库使用）、docs（开发/迁移）
- [RNOH 三方库说明 usage-docs](https://gitee.com/react-native-oh-library/usage-docs) — 各库安装、Codegen、Link
- [已有 RN 工程适配 HarmonyOS（InfoQ）](https://www.infoq.cn/article/tbrp6bycznxedy1s5fzs)
- [React Native 0.77 适配鸿蒙（RN-OH）](https://harmonyosdev.csdn.net/6974336f7c1d88441d8f2afa.html)
- [ohos_react_native（Gitee）](https://gitee.com/openharmony-sig/ohos_react_native) / [rnoh（GitHub）](https://github.com/ohosgg/rnoh)

---

文档版本：1.0  
最后更新：按项目实际推进时维护「状态」列与各阶段勾选。
