# 芋道 App（React Native）

基于 **Expo + React Native** 的移动端 App，风格参考企业微信，可与 [yudao-cloud](https://github.com/YunaiV/ruoyi-vue-pro) 后端对接。支持 **iOS**、**Android** 与 **HarmonyOS（鸿蒙）** 三端，业务页面（`app/`）与 `src/` 共享，鸿蒙端通过平台抽象层（`src/platform/`）与独立入口（`entry-harmony.js` + React Navigation）复用同一套 UI。

---

## 多端总览

| 端 | 技术栈 | 入口 | 依赖 |
|----|--------|------|------|
| **iOS / Android** | Expo SDK 54 + RN 0.81 + Expo Router | `expo-router/entry` | `package.json` |
| **HarmonyOS** | RN 0.72 + RNOH，无 Expo | `entry-harmony.js` → `App.harmony.tsx` | `package.harmony.json`（需通过脚本切换） |

- **日常开发 iOS/Android**：使用默认 `package.json`，`npm install` 后 `npm start` / `npm run ios` / `npm run android`。
- **鸿蒙开发/构建**：先执行 `./scripts/install-harmony-deps.sh` 切换为鸿蒙依赖，再启动 Metro 或在 DevEco 中构建 .hap；恢复主分支依赖：`./scripts/restore-main-deps.sh`。

---

## 技术栈

- **iOS/Android**：Expo SDK 54、React Native 0.81、Expo Router（文件系统路由）、TypeScript。
- **鸿蒙**：React Native 0.72、@react-native-oh/react-native-harmony（RNOH）、React Navigation、TypeScript；与主分支共享 `app/`、`src/`，通过 `src/platform/` 做路由/图标/剪贴板等抽象。
- **通用**：底部四栏（消息、工作台、通讯录、我），审批/考勤/汇报/IM/会议/云盘/公告/新闻等业务模块。

---

## 一、环境要求

### 1.1 公共

- **Node.js** 建议 20+（部分依赖要求 Node 20.19+；Node 18 可先尝试，遇错再升级）。
- **npm** 与项目根目录下的 `package.json`（或切换后的鸿蒙 `package.json`）一致。

### 1.2 iOS

- **macOS** + **Xcode**（含 iOS 模拟器或真机）。
- **CocoaPods**（通常随 Xcode 或 `sudo gem install cocoapods`）。

### 1.3 Android

- **Android Studio**（含 Android SDK、模拟器 AVD 或真机）。
- 环境变量 **ANDROID_HOME** 指向 Android SDK 根目录（或使用 Android Studio 默认路径，如 macOS `~/Library/Android/sdk`）。

### 1.4 HarmonyOS（鸿蒙）

- **DevEco Studio**：支持 HarmonyOS NEXT / OpenHarmony 的版本。
- **HarmonyOS SDK**：在 DevEco 中安装对应 API Level（与 RNOH 文档一致）。
- **Node.js**：建议 18 LTS（与 RN 0.72 兼容）。
- **OHPM**：鸿蒙包管理器，一般随 DevEco Studio 安装。若终端报 `ohpm: command not found`，在 `~/.zshrc` 中加入：
  ```bash
  export PATH="$PATH:/Applications/DevEco-Studio.app/Contents/tools/ohpm/bin"
  ```
  然后 `source ~/.zshrc`。详见 **harmony/README.md**。
- 环境变量（示例，写入 `~/.zshrc` 或 `~/.bash_profile`）：
  ```bash
  export RNOH_C_API_ARCH=1
  export HDC_SERVER_PORT=7035
  export PATH="$PATH:/Applications/DevEco-Studio.app/Contents/sdk/default/openharmony/toolchains"
  ```
- 详细清单见 **docs/PLAN_A_HARMONYOS_RNOH.md** 阶段 0 / 阶段 1。

---

## 二、安装与运行

### 2.1 克隆与安装依赖（iOS/Android）

```bash
cd yudao-ui-admin-app
npm install
```

安装完成后会自动执行 `postinstall`（修复 tsconfig、react-native-webview 补丁等）。

### 2.2 启动开发服务（iOS/Android）

```bash
npm start
```

启动后按终端提示：

- 按 **i** 在 **iOS 模拟器** 中打开  
- 按 **a** 在 **Android 模拟器** 中打开  

保持该终端不关，修改代码会热更新。

### 2.3 iOS：直接运行模拟器（推荐）

```bash
npm run ios
```

- 会编译并启动**默认 iOS 模拟器**（脚本使用 generic destination + 第一台可用 iPhone 模拟器）。
- 若需指定设备，可先列出：`xcrun simctl list devices available`，然后：
  ```bash
  npx expo run:ios --device "iPhone 16 Pro"
  ```
  或使用脚本在设备列表中方向键选择：
  ```bash
  npm run ios:simulator
  ```
- **xcodebuild 报「找不到 destination」** 时，可尝试：
  - 用 Xcode 打开 `ios/App.xcworkspace`，选「Any iOS Simulator Device」或具体模拟器，执行一次 Product → Build，再在终端执行 `npm run ios`。
  - 或使用：`npm run ios:generic`（generic/platform=iOS Simulator 构建后安装到第一台可用 iPhone 模拟器）。
- 清除 Simulator 无效设备偏好：`npm run ios:clear`，再重试 `npm run ios`。

### 2.4 iOS：CocoaPods / Hermes 安装慢或卡住

国内网络下常见两处：

1. **CocoaPods Specs**：项目已在 `ios/Podfile` 中配置清华镜像。
2. **Hermes 与 React-Core 预构建**：项目通过环境变量 **ENTERPRISE_REPOSITORY** 使用阿里云 Maven 镜像，`npm run ios` 已自动带上。

若仍卡住：

1. 停止当前命令（Ctrl+C）。
2. 手动执行：
   ```bash
   cd ios
   ENTERPRISE_REPOSITORY=https://maven.aliyun.com/repository/central pod install --repo-update
   ```
   完成后再回项目根目录执行 `npm run ios`。
3. 若报错 `Unable to find a specification for AlicloudPush`，需在 Podfile 顶部添加阿里云 specs 源（项目已配置）：`source 'https://github.com/aliyun/aliyun-specs.git'`。

### 2.5 Android：直接运行模拟器

**方式一：自动启动模拟器（推荐）**

```bash
npm run android:auto
```

若无已连接设备/模拟器，脚本会自动启动第一个 AVD，就绪后再构建安装。

**方式二：先手动启动模拟器**

1. 在 Android Studio 的 **Device Manager** 中启动一个 AVD（如 Pixel 8 API 34）。
2. 在项目根目录执行：
   ```bash
   npm run android
   ```
   或 `npm run android:emulator` 在设备列表中选择已启动的模拟器。

### 2.6 HarmonyOS：安装依赖与运行

1. **切换为鸿蒙依赖**（会备份当前 `package.json`）：
   ```bash
   ./scripts/install-harmony-deps.sh
   ```
   完成后 `package.json` 的 `main` 为 `entry-harmony.js`，依赖为 RN 0.72 + RNOH 等。

2. **启动 Metro**：
   ```bash
   npm start
   ```
   即 `react-native start`，鸿蒙设备/模拟器加载的入口为 **entry-harmony.js**。

3. **在 DevEco 中打开** `harmony/` 工程，配置签名与运行目标后，从 DevEco 运行到鸿蒙模拟器或真机；或按 RNOH 文档使用 HDC 连接设备并加载 Metro bundle。

4. **恢复主分支依赖**（继续开发 iOS/Android 时）：
   ```bash
   ./scripts/restore-main-deps.sh
   ```
   若同时需要重建 iOS 原生壳（切换后首次运行 iOS 时推荐）：
   ```bash
   ./scripts/restore-main-deps.sh --ios
   ```

---

## 三、配置后端地址

- 复制 **`.env.example`** 为 **`.env`**，在 `.env` 中设置 **EXPO_PUBLIC_API_BASE_URL** 为与 Web 端相同的后台地址（如 `http://localhost:48080`）。代码会自动加上 `/admin-api` 前缀，与 yudao-cloud 网关/单体路由一致。
  - **iOS 模拟器**：`http://localhost:48080` 或 `http://本机IP:48080`
  - **Android 模拟器**：建议显式配置为 `http://本机IP:48080`（如 `http://192.168.1.100:48080`），避免「Network request failed」。
  - **鸿蒙**：同 Android，使用本机 IP。
- 若**登录失败提示「账号未登录」**：多为请求未带 `/admin-api` 导致鉴权拦截；当前版本已在 baseURL 中自动追加 `/admin-api`，请确认使用最新 `src/config/index.ts`。
- 若 **iOS 登录成功但后台无请求日志**：确认 `.env` 中地址与正在查看日志的 yudao-cloud 一致（如本机 `http://localhost:48080`），且后台已启动。

---

## 四、调试说明

- **iOS**：`npm run ios` 使用 Xcode 编译并在模拟器运行；真机需在 Xcode 中选择目标设备并配置签名（Team、Bundle Identifier）。
- **Android**：先启动 AVD 或连接真机（USB 调试），再执行 `npm run android` 或 `npm run android:auto`；真机需开启开发者选项中的 USB 调试。
- **鸿蒙**：在 DevEco 中运行/调试，或通过 HDC 与 Metro 配合；日志以 RNOH / DevEco 文档为准。
- 开发时保持 **npm start** 不关，修改 JS/TS 会热更新；若修改了原生配置或依赖，需重新执行 `npm run ios` / `npm run android` 或重新在 DevEco 中构建。

---

## 五、打包与部署

### 5.1 iOS

- **模拟器**：开发时 `npm run ios` 即会编译并安装到模拟器，无需单独打包。
- **真机 / 发布**：使用 Xcode 打开 `ios/App.xcworkspace`，选择目标设备或「Any iOS Device」，在 **Product → Archive** 中归档，再通过 **Distribute App** 导出 IPA 或上传 App Store Connect。需配置签名（Development / Distribution）与 Capabilities。
- 若使用 **EAS Build**：需在项目中配置 `eas.json` 与 Expo 账号，执行 `eas build --platform ios`（未在仓库内预置）。

### 5.2 Android

- **Debug 包**：`npm run android` 会生成并安装 debug 包到设备/模拟器。
- **Release 包**：在项目根目录执行：
  ```bash
  cd android && ./gradlew assembleRelease
  ```
  产物在 `android/app/build/outputs/apk/release/`。安装前需配置签名（在 `android/app/build.gradle` 中配置 `signingConfigs` 与 `buildTypes.release.signingConfig`）。
- 若使用 **EAS Build**：执行 `eas build --platform android`（未在仓库内预置）。

### 5.3 HarmonyOS（.hap）

1. **确保已切换鸿蒙依赖**：
   ```bash
   ./scripts/install-harmony-deps.sh
   ```
   确认 `package.json` 的 `main` 为 `entry-harmony.js`。

2. **打 Metro bundle（可选，用于离线包或集成到鸿蒙工程）**：
   ```bash
   ./scripts/build-harmony-hap.sh
   ```
   脚本会尝试生成 bundle 到 `harmony/entry/src/main/resources/rawfile/index.bundle`（具体以脚本输出为准）。

3. **在 DevEco Studio 中**打开 **harmony/** 工程，配置签名与构建类型（debug/release），使用 Hvigor 构建 .hap。.hap 可安装到鸿蒙模拟器或真机，或提交应用市场。

4. 详细检查清单见 **docs/PLAN_A_HARMONYOS_RNOH.md** 阶段 5 与 **docs/HARMONY_RELEASE_CHECKLIST.md**（若存在）。

---

## 六、项目结构（简要）

```
├── app/                    # 业务页面（Expo Router 结构，iOS/Android/鸿蒙共用）
│   ├── (tabs)/             # 底部四栏：message、workbench、contacts、me
│   ├── approval/           # 审批
│   ├── attendance/         # 考勤
│   ├── report/             # 汇报
│   ├── im/                 # IM 会话
│   ├── meeting/            # 会议
│   ├── notify/             # 工作通知
│   ├── cloud/              # 云盘
│   ├── announcement/       # 公告
│   ├── news/               # 新闻
│   ├── login.tsx
│   ├── settings.tsx
│   └── _layout.tsx         # 根布局（Expo；鸿蒙入口不经过此根）
├── app-harmony/            # 鸿蒙专用：入口组件、导航、占位屏
│   ├── navigation/        # RootNavigator、MainStack、TabNavigator
│   ├── screens/            # LoginScreen、PlaceholderScreen 等
│   └── contexts/          # AuthContext.harmony
├── src/
│   ├── platform/           # 平台抽象（鸿蒙 vs 非鸿蒙）
│   │   ├── useAppRouter.ts
│   │   ├── useFocusEffect.ts
│   │   ├── useLocalSearchParams.ts
│   │   ├── IconFA.tsx / IconIon.tsx
│   │   ├── PopoverOrModal.tsx
│   │   ├── DateRangePickerModal.tsx
│   │   ├── StatusBar.tsx
│   │   ├── clipboard.ts
│   │   └── openURL.ts
│   ├── config/             # 应用配置（API 地址等）
│   ├── services/           # 请求封装、业务接口
│   ├── store/              # 登录态等
│   └── components/        # 业务组件
├── components/             # 公共 UI 组件
├── constants/              # 主题、颜色等
├── assets/                 # 图片、字体
├── harmony/                # 鸿蒙原生工程（RNOH，DevEco 打开）
│   └── entry/
├── entry-harmony.js        # 鸿蒙 JS 入口（仅在使用 package.harmony 时）
├── App.harmony.tsx         # 鸿蒙根组件（React Navigation）
├── app.config.js           # Expo 配置（bundleId、package、权限）
├── package.json            # 主依赖（iOS/Android）
├── package.harmony.json    # 鸿蒙依赖（RN 0.72 + RNOH）
└── scripts/
    ├── install-harmony-deps.sh   # 切换为鸿蒙依赖
    ├── restore-main-deps.sh      # 恢复主分支依赖（Expo + RN 0.81）
    ├── build-harmony-hap.sh      # 打鸿蒙 Metro bundle
    ├── run-ios-generic-destination.sh
    ├── start-android-emulator.sh
    └── seed-bpm-todo-for-current-user.mjs
```

---

## 七、文件命名规约（React 惯例）

- **路由（app/）**：Expo Router 约定，小写或 kebab-case（如 `contact-detail`、`select-receivers`），动态段为 `[id].tsx`、`[templateId].tsx`，布局为 `_layout.tsx`。
- **组件（components/）**：PascalCase，如 `NavBar.tsx`、`Sidebar.tsx`。
- **Hooks**：camelCase 且以 `use` 开头，如 `useColorScheme.ts`。
- **常量与工具（constants/、src/）**：小写或 camelCase，如 `theme.ts`、`api.ts`。
- **Context**：PascalCase，如 `ReportReceiverContext.tsx`。

---

## 八、与 yudao-cloud 对接

- 在 **src/config/index.ts** 或 **.env** 的 **EXPO_PUBLIC_API_BASE_URL** 中配置后端根地址（如 `http://localhost:48080`）。App 会自动加上 `/admin-api`，与 Web 端一致；登录接口为 `POST /admin-api/system/auth/login`。
- 请求自动携带 **Authorization: Bearer {token}** 与 **tenant-id**（见 `src/store/auth.ts`、`src/services/api.ts`）。登录成功后需调用 `setToken(accessToken)`、`setTenantId(tenantId)`，审批等 BPM 接口才会带鉴权。

---

## 九、审批（与 Web 端工作流数据打通）

- **入口**：工作台 → 审批。
- **接口**：与 Web 端共用同一 BPM 后端（`/bpm/task/todo-page`、`done-page`、`/bpm/process-instance/my-page`、`get-approval-detail`、`approve`、`reject`），数据一致。
- **列表**：待处理 / 已处理 / 已提交 三个 Tab；详情可进行「通过」「拒绝」及审批意见。
- 登录页（`app/login.tsx`）接入 `/system/auth/login` 并写入 token 后，审批即可正常使用。
- **为当前用户生成测试待办**：在项目根目录执行：
  ```bash
  ADMIN_USERNAME=你的账号 ADMIN_PASSWORD=你的密码 node scripts/seed-bpm-todo-for-current-user.mjs
  ```
  可选环境变量：`API_BASE_URL`（默认 `http://localhost:48080`）、`COUNT`（条数，默认 3）。

---

## 十、参考文档

- [Expo 文档](https://docs.expo.dev/)
- [Expo Router](https://docs.expo.dev/router/introduction/)
- [React Native 文档](https://reactnative.dev/)
- 鸿蒙适配计划与依赖替换：**docs/PLAN_A_HARMONYOS_RNOH.md**
- 鸿蒙工程说明：**harmony/README.md**
- RNOH / Gitee 要点：**docs/RNOH_GITEE_README.md**（若存在）
