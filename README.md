# 芋道 App（React Native）

基于 **Expo + React Native** 的移动端 App，风格参考企业微信，可与 [yudao-cloud](https://github.com/YunaiV/ruoyi-vue-pro) 后端对接。

## 技术栈

- **Expo SDK 54** + **React Native 0.81**
- **Expo Router**（文件系统路由）
- **TypeScript**
- 底部四栏：消息、通讯录、工作台、我

## 环境要求

- **Node.js** 建议 20+（当前模板部分依赖要求 Node 20.19+，若使用 Node 18 可先尝试，遇错再升级）
- **iOS**：macOS + Xcode（含 iOS 模拟器）
- **Android**：Android Studio（含 Android 模拟器）或 已安装 Android SDK

## 安装与运行

```bash
cd yudao-ui-admin-app
npm install
```

### 启动开发服务

```bash
npm start
```

启动后按终端提示：  
- 按 `i` 在 **iOS 模拟器** 中打开  
- 按 `a` 在 **Android 模拟器** 中打开  

### 直接跑 iOS 模拟器（推荐）

```bash
npm run ios
```

- 会编译并启动 **默认 iOS 模拟器**（通常为最新机型）。
- 若需指定设备，先列出设备：`xcrun simctl list devices`，然后：
  ```bash
  npx expo run:ios --device "iPhone 16 Pro"
  ```
  或使用脚本：
  ```bash
  npm run ios:simulator
  ```
  在出现的设备列表中用方向键选择模拟器。

### 直接跑 Android 模拟器

**方式一：自动启动模拟器（推荐）**

无需先手动打开 Android Studio 的模拟器，一条命令即可：若当前没有已连接设备/模拟器，脚本会自动启动第一个 AVD，等就绪后再构建安装。

```bash
npm run android:auto
```

**方式二：先手动启动模拟器**

1. 在 **Android Studio** 的 **Device Manager** 中先启动一个 AVD（如 Pixel 8 API 34）。
2. 在项目根目录执行：
   ```bash
   npm run android
   ```
   或 `npm run android:emulator` 在设备列表中选择已启动的模拟器。

### iOS：CocoaPods / Hermes / React-Core 安装很慢或卡住

国内网络下有两处容易慢或卡住：

1. **CocoaPods Specs**：项目已在 `ios/Podfile` 中配置**清华镜像**。
2. **Hermes 与 React-Core 预构建包**：从 Maven Central（repo1.maven.org）下载，容易卡在 “Installing React-Core-prebuilt” 或 “[Hermes] Using release tarball...”。  
   项目已通过环境变量 **`ENTERPRISE_REPOSITORY`** 使用**阿里云 Maven 镜像**，`npm run ios` 和 `npm run ios:simulator` 会自动带上，无需改 node_modules。

若仍然卡住：

1. **先停止当前命令**（Ctrl+C）。
2. **手动执行**（同样带上 Maven 镜像）：
   ```bash
   cd ios
   ENTERPRISE_REPOSITORY=https://maven.aliyun.com/repository/central pod install --repo-update
   ```
   确认能完整跑完后再回到项目根目录执行：
   ```bash
   npm run ios
   ```
3. 若 CocoaPods 本身慢，可确认 Podfile 顶部有：
   `source 'https://mirrors.tuna.tsinghua.edu.cn/git/CocoaPods/Specs.git'`
4. 若报错 `Unable to find a specification for AlicloudPush`，需在 Podfile 顶部添加阿里云 specs 源：
   `source 'https://github.com/aliyun/aliyun-specs.git'`（项目已配置）

海外用户若不需要镜像，可不设 `ENTERPRISE_REPOSITORY`（或注释掉 Podfile 里 `source` 那一行），直接 `npx expo run:ios`。

### iOS：xcodebuild 报 "Unable to find a destination matching the provided destination specifier"

**原因**：Expo 会从系统（simctl）拿到当前/已启动的模拟器 UDID，并传给 `xcodebuild -destination id=...`。在部分 Xcode 版本（尤其是 Xcode 16 搭配较新 iOS 模拟器运行时），`xcodebuild -showdestinations` 只返回占位符（如 "Any iOS Simulator Device"），不返回具体模拟器 ID，因此 xcodebuild 会报「找不到该 destination」，即便模拟器在 simctl 里是存在且已启动的。

**正规解决办法（按顺序尝试）**：

1. **让 Xcode 正确识别模拟器**
   - 用 Xcode 打开工程：`open ios/App.xcworkspace`
   - 在顶部设备选择器中选择 **"Any iOS Simulator Device"** 或 **"My Mac (Designed for iPad, iPhone)"**
   - 执行一次 **Product → Build**（或 Product → Run）
   - 关闭 Xcode 后，再在终端执行 `npm run ios` 或 `npm run ios:simulator`。有时这样跑一次后，命令行 `xcodebuild` 会正确枚举模拟器。

2. **确认 Xcode 与模拟器环境**
   - 打开 **Xcode → Settings → Platforms**，确认已安装的 iOS 版本与当前模拟器一致（如 iOS 26.x）。
   - 完全退出 **Xcode** 和 **Simulator**，再重新打开后重试。
   - 若装过多个 Xcode，确认当前命令行用的是目标版本：`xcode-select -p`（需指向包含该模拟器运行时的 Xcode）。

3. **改用 Xcode 构建 + Expo 仅负责 Metro**
   - 在 Xcode 中打开 `ios/App.xcworkspace`，选择 **Any iOS Simulator Device** 或具体模拟器，**Product → Run** 构建并安装到模拟器。
   - 在项目根目录另开终端执行 `npm start`，按 `i` 在已安装的 App 中打开并连接 Metro。之后日常开发可继续用该方式，无需再依赖 `expo run:ios` 传 destination。

4. **清除 Simulator 缓存的无效设备偏好（设备被删或升级 Xcode 后）**
   - 若错误是因为「之前选过的模拟器已被删除」导致 Simulator.app 仍记住旧 UDID，可执行：`npm run ios:clear`，再重试 `npm run ios`。

5. **Xcode 运行目标里不显示具体模拟器、但终端里 `xcrun simctl list devices available` 能看到设备时**
   - 可直接用命令行构建并安装到模拟器，不依赖 Xcode 下拉列表：`npm run ios:generic`。脚本会用 `generic/platform=iOS Simulator` 构建，再安装并启动到第一台可用 iPhone 模拟器。如需热更新，请另开终端执行 `npm start`。

### 配置后端地址

- 复制 `.env.example` 为 `.env`，在 `.env` 中设置 `EXPO_PUBLIC_API_BASE_URL` 为**与 Web 端相同的后台地址**（如 `http://localhost:48080`）。代码会自动加上 `/admin-api` 前缀，与 yudao-cloud 网关/单体路由一致，登录等接口才会正确到达后端。
  - **iOS 模拟器**：`http://localhost:48080` 或 `http://本机IP:48080`
  - **Android 模拟器**：若未配置，代码会自动把 `localhost` 换成 `10.0.2.2`（本机）；建议显式配置为 `http://本机IP:48080`（如 `http://192.168.1.100:48080`），避免「Network request failed」。
- 若 **登录失败提示「账号未登录」**：多为请求未带 `/admin-api` 前缀导致被鉴权拦截；当前版本已在 baseURL 中自动追加 `/admin-api`，请确保使用最新 `src/config/index.ts`。
- 若 **iOS 登录成功但后台没有请求日志**：请确认 `.env` 里配置的地址就是你正在看日志的那台 yudao-cloud（例如本机 `http://localhost:48080`），且后台已启动。

## 项目结构（简要）

```
├── app/                 # Expo Router 页面
│   ├── (tabs)/          # 底部四栏
│   │   ├── index.tsx    # 消息
│   │   ├── contacts.tsx # 通讯录
│   │   ├── workbench.tsx# 工作台
│   │   └── me.tsx       # 我
│   └── _layout.tsx      # 根布局
├── src/
│   ├── config/          # 应用配置（API 地址等）
│   └── services/        # 请求封装（对接后端）
├── components/          # 公共组件
├── constants/           # 主题色等常量（小写：theme.ts, colors.ts）
├── assets/              # 图片、字体
├── app.config.js        # Expo 配置（bundleId、package）
└── package.json
```

## 文件命名规约（React 惯例）

- **路由（app/）**：由 Expo Router 约定，保持小写或 kebab-case（如 `contact-detail`、`select-receivers`），动态段为 `[id].tsx`、`[templateId].tsx`，布局为 `_layout.tsx`。
- **组件（components/）**：PascalCase，如 `NavBar.tsx`、`Sidebar.tsx`、`StyledText.tsx`。
- **Hooks**：camelCase 且以 `use` 开头，如 `useColorScheme.ts`、`useClientOnlyValue.ts`。
- **常量与工具（constants/、src/）**：小写或 camelCase，如 `theme.ts`、`colors.ts`、`api.ts`、`systemUser.ts`。
- **Context**：PascalCase，如 `ReportReceiverContext.tsx`。
- **测试**：`ComponentName.test.ts(x)` 或放在 `__tests__/` 下，如 `StyledText.test.js`。

## iOS / Android 调试说明

- **iOS**：`npm run ios` 会使用 Xcode 编译并在默认模拟器运行；真机需在 Xcode 中选择目标设备并配置签名。
- **Android**：先启动 AVD 再执行 `npm run android`；真机需开启 USB 调试并连接电脑。
- 开发时保持 `npm start` 终端不关，修改代码会热更新；若修改了原生配置或依赖，需重新执行 `npm run ios` / `npm run android`。

## 与 yudao-cloud 对接

- 在 `src/config/index.ts` 或 `.env` 的 `EXPO_PUBLIC_API_BASE_URL` 中配置后端根地址（如 `http://localhost:48080`）。App 会自动加上 `/admin-api`，与 Web 端 `VITE_BASE_URL + VITE_API_URL` 一致，登录接口为 `POST /admin-api/system/auth/login`。
- 请求自动携带 `Authorization: Bearer {token}` 与 `tenant-id`（见 `src/store/auth.ts`、`src/services/api.ts`）。登录成功后需调用 `setToken(accessToken)`、`setTenantId(tenantId)`，审批等 BPM 接口才会带鉴权。

## 审批（与 Web 端工作流数据打通）

- **入口**：工作台 → 审批。
- **接口**：与 Web 端共用同一 BPM 后端（`/bpm/task/todo-page`、`done-page`、`/bpm/process-instance/my-page`、`get-approval-detail`、`approve`、`reject`），数据一致，多端可同时管理。
- **列表**：待处理 / 已处理 / 已提交 三个 Tab；点击进入审批详情。
- **详情**：展示流程名称、发起人、表单信息、审批进度；若有待办任务则显示「通过」「拒绝」及审批意见。
- 登录页（`app/login.tsx`）接入 `/system/auth/login` 并写入 token 后，审批列表与操作即可正常使用。
- **为当前用户生成测试待办**：在项目根目录执行  
  `ADMIN_USERNAME=你的账号 ADMIN_PASSWORD=你的密码 node scripts/seed-bpm-todo-for-current-user.mjs`  
  会以该账号发起若干条流程，并把「发起人自选」节点指定为当前用户，从而在 Web/App 的「我审批的 - 待办」中看到测试数据。可选环境变量：`API_BASE_URL`（默认 `http://localhost:48080`）、`COUNT`（条数，默认 3）。

## 参考

- [Expo 文档](https://docs.expo.dev/)
- [Expo Router](https://docs.expo.dev/router/introduction/)
- [React Native 文档](https://reactnative.dev/)
