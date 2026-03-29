# 云效（React Native 多端企业办公应用）

基于 **Expo + React Native** 的移动端企业办公 App，风格参考企业微信，与 [yudao-cloud](https://github.com/YunaiV/ruoyi-vue-pro) 后端对接。支持 **iOS**、**Android** 与 **HarmonyOS（鸿蒙）** 三端，业务页面（`app/`）与逻辑（`src/`）共享，鸿蒙端通过平台抽象层（`src/platform/`）与独立入口复用同一套 UI。

---

## 项目概况

| 指标       | 数值                      |
| ---------- | ------------------------- |
| 源码文件数 | ~680 个（.ts/.tsx）       |
| 代码行数   | ~73,000 行                |
| 支持平台   | iOS / Android / HarmonyOS |
| 语言       | TypeScript                |
| 国际化     | 中文 / 英文 / 日文        |

---

## 多端总览

| 端                | 技术栈                              | 入口                                   | 依赖文件               |
| ----------------- | ----------------------------------- | -------------------------------------- | ---------------------- |
| **iOS / Android** | Expo SDK 54 + RN 0.81 + Expo Router | `expo-router/entry`                    | `package.main.json`    |
| **HarmonyOS**     | RN 0.72 + RNOH + React Navigation   | `entry-harmony.js` → `App.harmony.tsx` | `package.harmony.json` |

> 项目维护**两套 package 文件**：`package.main.json`（iOS/Android）和 `package.harmony.json`（鸿蒙）。当前生效的 `package.json` 通过脚本在两者之间切换。

---

## 功能模块

### 底部导航栏（四栏）

| Tab    | 功能                                           | 路由                       |
| ------ | ---------------------------------------------- | -------------------------- |
| 消息   | IM 聊天会话列表                                | `app/(tabs)/message.tsx`   |
| 工作台 | 审批、考勤、汇报、会议、云盘、公告、新闻等入口 | `app/(tabs)/workbench.tsx` |
| 通讯录 | 组织架构、联系人、字母索引                     | `app/(tabs)/contacts.tsx`  |
| 我的   | 个人信息、设置、关于                           | `app/(tabs)/me.tsx`        |

### 业务功能

| 模块            | 说明                                                                                               | 页面路由                                      | 核心代码                                                                     |
| --------------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------- | ---------------------------------------------------------------------------- |
| **IM 即时通讯** | 单聊/群聊、语音消息、图片/文件/视频发送、消息转发、表情、撤回、已读回执、@提及、消息搜索、群组管理 | `app/im/`                                     | `src/features/im/`、`src/services/im/`                                       |
| **音视频通话**  | 1v1 语音/视频通话、群组通话、来电弹窗、浮窗小窗、LiveKit WebRTC                                    | `app/im/call.tsx`、`app/im/incoming-call.tsx` | `src/components/im/ImCallRoomContent.tsx`、`src/hooks/im/useImCallScreen.ts` |
| **审批（BPM）** | 发起审批、待处理/已处理/已提交三栏、审批详情、通过/拒绝、选择审批人                                | `app/approval/`                               | `src/features/approval/`、`src/services/bpm/`                                |
| **考勤**        | 上下班打卡（含定位）、考勤统计（日/周/月）、补卡申请、考勤记录                                     | `app/attendance/`                             | `src/features/attendance/`、`src/services/attendance/`                       |
| **工作汇报**    | 日报/周报/月报创建与查看、评论、接收人选择、汇报模板                                               | `app/report/`                                 | `src/features/report/`、`src/services/report/`                               |
| **会议**        | 会议室预订、在线会议（LiveKit）、会议邀请、参会人管理、会议纪要                                    | `app/meeting/`                                | `src/features/meeting/`、`src/services/meeting/`                             |
| **云盘**        | 文件上传/下载、文件夹管理、文件分享、权限管理、传输列表                                            | `app/cloud/`                                  | `src/features/cloud/`、`src/services/cloud/`                                 |
| **通知**        | 站内通知、消息推送（iOS Expo Push / Android 阿里云推送）                                           | `app/notify/`                                 | `src/features/notify/`、`src/utils/notificationSetup.ts`                     |
| **公告/新闻**   | 企业公告、新闻资讯浏览                                                                             | `app/announcement/`、`app/news/`              | `src/services/hr/`                                                           |
| **BI 数据看板** | DataEase 嵌入式数据报表                                                                            | `app/(tabs)/bi.tsx`                           | `src/hooks/bi/`                                                              |
| **通讯录**      | 组织架构树、员工详情、字母快速索引                                                                 | `app/contact-detail/`                         | `src/features/contacts/`                                                     |
| **扫码登录**    | 扫描 Web 端二维码快捷登录                                                                          | `app/scan/`                                   | -                                                                            |
| **协议页面**    | 用户协议、隐私政策                                                                                 | `app/agreement/`                              | `src/services/system/agreement.ts`                                           |

---

## 技术栈

### iOS / Android

- **Expo SDK 54** + **React Native 0.81**
- **Expo Router**：文件系统路由（`app/` 目录）
- **TypeScript**：全量类型覆盖
- **React Navigation**：Tab 导航底层
- **LiveKit**：音视频通话（WebRTC）
- **RocketChat**：IM 即时通讯后端
- **i18next**：国际化（中/英/日）
- **AsyncStorage**：本地存储
- **expo-sqlite**：IM 消息本地缓存
- **expo-notifications / aliyun-react-native-push**：推送通知
- **Sentry**：错误监控

### HarmonyOS（鸿蒙）

- **React Native 0.72** + **RNOH**（React Native OpenHarmony）
- **React Navigation**：Stack + Tab 导航（替代 Expo Router）
- **react-native-svg**：图标渲染（替代 @expo/vector-icons）
- 通过 `shims/` 目录替代不支持的 Expo 模块
- 通过 `src/platform/` 抽象层屏蔽平台差异

---

## 项目结构

```
yudao-ui-admin-app/
├── app/                        # 业务页面（Expo Router 路由，三端共用）
│   ├── (tabs)/                 #   底部四栏：message、workbench、contacts、me
│   ├── approval/               #   审批：列表、详情、创建、选择审批人
│   ├── attendance/             #   考勤：打卡、统计、申请记录
│   ├── report/                 #   汇报：创建、详情、选择接收人
│   ├── im/                     #   IM：聊天室、通话、转发、群组管理
│   ├── meeting/                #   会议：预订、在线会议、邀请、纪要
│   ├── cloud/                  #   云盘：文件管理、分享、传输
│   ├── notify/                 #   工作通知
│   ├── announcement/           #   公告
│   ├── news/                   #   新闻
│   ├── scan/                   #   扫码登录
│   ├── agreement/              #   用户协议/隐私政策
│   ├── contact-detail/         #   联系人详情
│   ├── settings.tsx            #   设置页
│   ├── login.tsx               #   登录页
│   └── _layout.tsx             #   根布局
├── app-harmony/                # 鸿蒙专用入口与导航
│   ├── navigation/             #   RootNavigator、MainStack、TabNavigator
│   ├── screens/                #   LoginScreen、PlaceholderScreen
│   └── contexts/               #   AuthContext.harmony
├── src/
│   ├── platform/               # 平台抽象层（核心：屏蔽三端差异）
│   │   ├── useAppRouter.ts     #   路由：Expo Router / React Navigation
│   │   ├── useFocusEffect.ts   #   页面聚焦回调
│   │   ├── useLocalSearchParams.ts  # 路由参数
│   │   ├── IconFA.tsx          #   FontAwesome 图标
│   │   ├── IconIon.tsx         #   Ionicons 图标
│   │   ├── faSvgMap.ts         #   鸿蒙 SVG 图标映射
│   │   ├── PopoverOrModal.tsx  #   弹出层
│   │   ├── DateRangePickerModal.tsx  # 日期选择器
│   │   ├── SafeTextInput.tsx   #   安全输入框（鸿蒙焦点问题修复）
│   │   ├── StatusBar.tsx       #   状态栏
│   │   ├── clipboard.ts       #   剪贴板
│   │   ├── openURL.ts         #   外部链接
│   │   ├── audioPlayer.ts     #   音频播放
│   │   └── cloudDownload.ts   #   文件下载
│   ├── features/               # 业务逻辑（按领域组织）
│   │   ├── approval/           #   审批工作流
│   │   ├── attendance/         #   考勤
│   │   ├── auth/               #   认证
│   │   ├── bi/                 #   BI 数据看板
│   │   ├── cloud/              #   云盘
│   │   ├── contacts/           #   通讯录
│   │   ├── im/                 #   即时通讯
│   │   ├── meeting/            #   会议
│   │   ├── message/            #   消息中心
│   │   ├── notify/             #   通知
│   │   ├── report/             #   工作汇报
│   │   ├── savedGroups/        #   常用群组
│   │   ├── userSelect/         #   用户选择器
│   │   └── webviewDetail/      #   WebView 详情
│   ├── components/             # 业务组件（按模块组织）
│   │   ├── im/                 #   IM 相关组件（聊天气泡、输入栏、消息列表等）
│   │   ├── approval/           #   审批相关组件
│   │   ├── attendance/         #   考勤相关组件
│   │   ├── meeting/            #   会议相关组件
│   │   ├── report/             #   汇报相关组件
│   │   ├── cloud/              #   云盘相关组件
│   │   ├── contacts/           #   通讯录相关组件
│   │   ├── auth/               #   登录表单
│   │   └── message/            #   消息列表项
│   ├── hooks/                  # 自定义 Hooks（按模块组织）
│   │   ├── im/                 #   IM 相关 Hooks
│   │   ├── meeting/            #   会议相关 Hooks
│   │   ├── attendance/         #   考勤相关 Hooks
│   │   ├── report/             #   汇报相关 Hooks
│   │   ├── cloud/              #   云盘相关 Hooks
│   │   ├── contacts/           #   通讯录相关 Hooks
│   │   ├── audio/              #   音频播放 Hooks
│   │   ├── message/            #   消息相关 Hooks
│   │   ├── savedGroups/        #   常用群组 Hooks
│   │   └── bi/                 #   BI 相关 Hooks
│   ├── services/               # API 请求层
│   │   ├── api.ts              #   Axios 封装（Token、租户 ID、自动刷新）
│   │   ├── im/                 #   RocketChat API
│   │   ├── bpm/                #   审批 API
│   │   ├── attendance/         #   考勤 API
│   │   ├── meeting/            #   会议 API
│   │   ├── cloud/              #   云盘 API
│   │   ├── report/             #   汇报 API
│   │   ├── hr/                 #   公告/新闻 API
│   │   ├── system/             #   系统 API（协议等）
│   │   ├── localDb/            #   SQLite 本地数据库
│   │   └── auth.ts             #   认证 API
│   ├── store/                  # 状态管理
│   │   ├── auth.ts             #   登录态（Token、RefreshToken、TenantId）
│   │   └── userProfile.ts      #   用户信息
│   ├── contexts/               # React Context
│   │   ├── MeetingContext.tsx   #   会议状态
│   │   ├── IncomingCallContext.tsx  # 来电状态
│   │   ├── CloudUploadContext.tsx   # 云盘上传
│   │   ├── SidebarContext.tsx  #   侧边栏
│   │   └── ...                 #   审批选择、汇报接收人等
│   ├── config/                 # 应用配置（API 地址等）
│   ├── utils/                  # 工具函数
│   └── __tests__/              # 单元测试
├── components/                 # 公共 UI 组件（Themed、ExternalLink 等）
├── constants/                  # 主题、颜色常量
├── assets/                     # 图片、字体资源
├── harmony/                    # 鸿蒙原生工程（DevEco Studio 打开）
├── shims/                      # 鸿蒙兼容层（替代不支持的 Expo 模块）
├── scripts/                    # 工具脚本
│   ├── install-harmony-deps.sh     # 切换鸿蒙依赖
│   ├── restore-main-deps.sh        # 恢复 iOS/Android 依赖
│   ├── build-harmony-hap.sh        # 打鸿蒙 Metro bundle
│   ├── run-ios-generic-destination.sh  # iOS 通用构建
│   ├── start-android-emulator.sh       # Android 模拟器自动启动
│   └── seed-bpm-todo-for-current-user.mjs  # 生成测试审批数据
├── app.config.js               # Expo 配置（Bundle ID、权限、插件）
├── metro.config.js             # Metro 打包配置（自动检测平台）
├── babel.config.js             # Babel 配置（自动选择预设）
├── tsconfig.json               # TypeScript 配置（iOS/Android）
├── tsconfig.harmony.json       # TypeScript 配置（鸿蒙）
├── package.main.json           # iOS/Android 依赖
├── package.harmony.json        # 鸿蒙依赖
├── entry-harmony.js            # 鸿蒙 JS 入口
├── App.harmony.tsx             # 鸿蒙根组件
├── expo-shims.d.ts             # Expo 模块类型声明（鸿蒙兼容）
└── .github/workflows/ci.yml   # CI：ESLint + 测试 + 打包检查
```

---

## 环境要求

### 公共

- **Node.js** 20+（鸿蒙开发建议 18 LTS）
- **npm**（与 package.json 对应版本一致）

### iOS

- **macOS** + **Xcode**（含 iOS 模拟器）
- **CocoaPods**（`sudo gem install cocoapods`）

### Android

- **Android Studio**（含 SDK、AVD 模拟器）
- 环境变量 `ANDROID_HOME` 指向 SDK 目录

### HarmonyOS

- **DevEco Studio**（HarmonyOS NEXT / OpenHarmony）
- **HarmonyOS SDK**（对应 API Level）
- **OHPM**（鸿蒙包管理器，随 DevEco 安装）
- 环境变量：
  ```bash
  export RNOH_C_API_ARCH=1
  export HDC_SERVER_PORT=7035
  export PATH="$PATH:/Applications/DevEco-Studio.app/Contents/tools/ohpm/bin"
  export PATH="$PATH:/Applications/DevEco-Studio.app/Contents/sdk/default/openharmony/toolchains"
  ```

---

## 安装与运行

### iOS / Android

```bash
# 1. 安装依赖
npm install

# 2. 配置后端地址：复制 .env.example 为 .env，设置 EXPO_PUBLIC_API_BASE_URL
cp .env.example .env

# 3. 启动开发服务
npm start          # 启动 Metro，按 i 打开 iOS / 按 a 打开 Android

# 或直接运行
npm run ios        # iOS 模拟器
npm run android:auto  # Android（自动启动模拟器）
```

### HarmonyOS

```bash
# 1. 切换为鸿蒙依赖
./scripts/install-harmony-deps.sh

# 2. 启动 Metro
npm start

# 3. 在 DevEco Studio 中打开 harmony/ 工程，运行到模拟器或真机

# 4. 恢复 iOS/Android 依赖
./scripts/restore-main-deps.sh
```

### 后端地址配置

在 `.env` 中设置：

```bash
EXPO_PUBLIC_API_BASE_URL=http://localhost:48080
```

- **iOS 模拟器**：`http://localhost:48080`
- **Android/鸿蒙模拟器**：使用本机 IP（如 `http://192.168.1.100:48080`）
- 代码自动追加 `/admin-api` 前缀，与 yudao-cloud 路由一致

---

## 常用命令

| 命令                                   | 说明                          |
| -------------------------------------- | ----------------------------- |
| `npm start`                            | 启动 Metro 开发服务           |
| `npm run ios`                          | 编译并运行 iOS 模拟器         |
| `npm run android:auto`                 | 自动启动 Android 模拟器并运行 |
| `npm run clean:metro`                  | 清理 Metro 缓存               |
| `npm run clean:full`                   | 完整清理重建                  |
| `npm run lint`                         | ESLint 检查                   |
| `npm test`                             | 运行测试                      |
| `./scripts/install-harmony-deps.sh`    | 切换鸿蒙依赖                  |
| `./scripts/restore-main-deps.sh`       | 恢复 iOS/Android 依赖         |
| `./scripts/restore-main-deps.sh --ios` | 恢复依赖并重建 iOS            |

---

## 打包与发布

### iOS

```bash
# 开发：npm run ios 自动编译到模拟器
# 发布：Xcode 打开 ios/App.xcworkspace → Product → Archive → Distribute App
```

### Android

```bash
# Release APK
cd android && ./gradlew assembleRelease
# 产物：android/app/build/outputs/apk/release/
```

### HarmonyOS

```bash
./scripts/install-harmony-deps.sh        # 切换依赖
./scripts/build-harmony-hap.sh           # 打 Metro bundle
# 在 DevEco Studio 中打开 harmony/，构建 .hap
```

---

## 更换 App 图标

更换图标需要替换以下文件，并重新生成原生资源。

### 图标文件清单

| 文件路径 | 用途 | 推荐尺寸 | 格式 |
| --- | --- | --- | --- |
| `assets/images/icon.png` | iOS 应用图标 | 1024×1024 | PNG（无透明） |
| `assets/images/adaptive-icon.png` | Android 自适应图标前景 | 1024×1024 | PNG（可透明） |
| `assets/images/splash-icon.png` | 启动屏 / Web 图标 | 512×512 | PNG |
| `assets/images/favicon.png` | Web favicon | 48×48 | PNG |
| `harmony/entry/src/main/resources/base/media/appIcon.png` | 鸿蒙应用图标 | 512×512 | PNG |
| `harmony/entry/src/main/resources/base/media/startIcon.png` | 鸿蒙启动图标 | 512×512 | PNG |

### Expo 配置（`app.config.js`）

确保以下字段指向正确的图标文件：

```js
icon: "./assets/images/icon.png",                           // iOS 图标
android: {
  adaptiveIcon: {
    foregroundImage: "./assets/images/adaptive-icon.png",    // Android 前景图
    backgroundColor: "#07c160",                              // Android 背景色
  },
},
```

### 更换步骤

1. **准备图标素材**：建议使用 [IconKitchen](https://icon.kitchen/) 等工具一次性生成多平台多尺寸图标
2. **替换上表中的 6 个文件**
3. **iOS / Android**：运行 `npx expo prebuild` 重新生成原生图标资源（注意不要用 `--clean`，否则会覆盖 Android 自定义原生代码）
4. **HarmonyOS**：直接替换 `harmony/` 下的两个 PNG 文件即可，DevEco Studio 会自动识别

### 登录页 Logo

登录页 Logo 使用 `assets/images/icon.png`，在 `src/components/auth/LoginHeader.tsx` 中通过 `<Image>` 渲染，替换图标文件后自动生效。

### 启动画面（Splash Screen）

启动画面是 App 启动时、JS 加载完成前系统显示的过渡页面，iOS/Android/鸿蒙都必须配置。

**当前状态**：纯白背景，无 logo（后续可按需添加品牌 logo）。

#### 各平台文件位置

| 平台 | 文件 | 说明 |
| --- | --- | --- |
| **Expo 配置** | `app.config.js` → `splash` 字段 | 控制背景色和 logo 图片 |
| **Android** | `android/app/src/main/res/drawable-*/splashscreen_logo.png` | 5 个密度（mdpi~xxxhdpi），当前为透明图 |
| **iOS** | `ios/app/SplashScreen.storyboard` | Launch Screen Storyboard，当前纯白无 imageView |
| **iOS 图片资源** | `ios/app/Images.xcassets/SplashScreenLogo.imageset/` | 预留的 logo 资源目录（@1x/@2x/@3x） |
| **鸿蒙** | `harmony/entry/src/main/resources/base/media/startIcon.png` | 启动图标，当前为透明图 |

#### 自定义 Splash 步骤

1. **准备 logo 素材**：建议使用品牌 logo 的纯图形版本（不带圆角图标底色），推荐尺寸 200×200pt（@3x 即 600×600px）
2. **更新 Expo 配置**（`app.config.js`）：
   ```js
   splash: {
     image: "./assets/images/splash-logo.png",
     resizeMode: "contain",
     backgroundColor: "#ffffff",
   },
   ```
3. **Android**：用 logo 生成 5 个密度的 `splashscreen_logo.png`（mdpi: 288px, hdpi: 432px, xhdpi: 576px, xxhdpi: 864px, xxxhdpi: 1152px）
4. **iOS**：将 logo 放入 `SplashScreenLogo.imageset/`，并在 `SplashScreen.storyboard` 中添加居中的 `<imageView>` 引用 `SplashScreenLogo`
5. **鸿蒙**：替换 `startIcon.png`（1024×1024）

> **注意**：修改 Android/iOS 原生资源后无需 `npx expo prebuild`，直接替换文件重新运行即可。

---

## 代码质量

### Pre-commit Hook

项目集成了 **husky + lint-staged**，每次 `git commit` 自动对改动的 `.ts/.tsx` 文件执行 ESLint 检查：

- ESLint error → 提交失败
- ESLint warning → 放行

### CI（GitHub Actions）

- **ESLint**：全量代码检查
- **Jest 测试**：单元测试 + 覆盖率上报
- **Metro Bundle Check**：iOS/Android 打包验证

---

## 平台抽象层（`src/platform/`）

所有平台差异通过此层抽象，业务代码无需直接判断平台：

| 抽象     | iOS/Android 实现                    | 鸿蒙实现                          |
| -------- | ----------------------------------- | --------------------------------- |
| 路由     | Expo Router                         | React Navigation                  |
| FA 图标  | @expo/vector-icons FontAwesome      | react-native-svg + faSvgMap       |
| Ionicons | @expo/vector-icons Ionicons         | react-native-svg                  |
| 弹出层   | Popover (react-native-popover-view) | Modal                             |
| 日期选择 | react-native-paper-dates            | 自定义 Modal                      |
| 剪贴板   | expo-clipboard                      | RNOH Clipboard                    |
| 外部链接 | expo-linking                        | RNOH Linking                      |
| 状态栏   | expo-status-bar                     | RN StatusBar                      |
| 文本输入 | TextInput 直接使用                  | SafeTextInput（修复鸿蒙焦点问题） |

---

## 认证与 API

- **Token 认证**：登录后获取 accessToken + refreshToken，存入 AsyncStorage
- **自动刷新**：Token 过期自动使用 refreshToken 刷新
- **请求头**：自动携带 `Authorization: Bearer {token}` 和 `tenant-id`
- **登录接口**：`POST /admin-api/system/auth/login`
- **API 封装**：`src/services/api.ts`（Axios 实例，统一拦截）
- **状态管理**：`src/store/auth.ts`（Token / TenantId / UserId）

---

## 国际化

- 使用 **i18next + react-i18next**
- 支持语言：中文（zh）、英文（en）、日文（ja）
- 翻译文件位于 `src/` 中的 i18n 配置

---

## 文件命名规约

| 类型      | 规范                 | 示例                                    |
| --------- | -------------------- | --------------------------------------- |
| 路由页面  | kebab-case           | `contact-detail/`、`[id].tsx`           |
| 组件      | PascalCase           | `NavBar.tsx`、`ImRoomInputBar.tsx`      |
| Hooks     | camelCase + use 前缀 | `useAppRouter.ts`、`useImCallScreen.ts` |
| 服务/工具 | camelCase            | `api.ts`、`auth.ts`                     |
| Context   | PascalCase           | `MeetingContext.tsx`                    |
| 常量      | camelCase            | `theme.ts`                              |

---

## 测试数据

为当前用户生成审批待办测试数据：

```bash
ADMIN_USERNAME=admin ADMIN_PASSWORD=admin123 node scripts/seed-bpm-todo-for-current-user.mjs
```

可选参数：`API_BASE_URL`（默认 localhost:48080）、`COUNT`（条数，默认 3）

---

## 参考文档

- [Expo 文档](https://docs.expo.dev/)
- [React Native 文档](https://reactnative.dev/)
- [Expo Router](https://docs.expo.dev/router/introduction/)
- 鸿蒙适配方案：`docs/PLAN_A_HARMONYOS_RNOH.md`
- 鸿蒙工程说明：`harmony/README.md`
