# HarmonyOS (RNOH) 原生工程

本目录为 **React Native Open Harmony (RNOH)** 的鸿蒙端工程，用于在鸿蒙环境构建 .hap，与仓库根目录的 `entry-harmony.js` + `App.harmony.tsx` 配合使用。

## 当前状态

本目录为**完整 RNOH 工程结构**，参考 [Oniro RNOH 文档](https://docs.oniroproject.org/application-development/codeLabs/cross-platform/rn-example/open-harmony-application-code/) 与 [eclipse-oniro4openharmony/app-rnoh-example](https://github.com/eclipse-oniro4openharmony/app-rnoh-example) 配置，包含：

- **根配置**：`build-profile.json5`、`hvigorfile.ts`、`oh-package.json5`、`hvigor/hvigor-config.json5`
- **entry 模块**：`entry/build-profile.json5`（含 C++ 外部构建）、`entry/hvigorfile.ts`
- **C++**：`entry/src/main/cpp/CMakeLists.txt`、`PackageProvider.cpp`，依赖 `oh_modules/@rnoh/react-native-openharmony`
- **ArkTS**：`EntryAbility`（继承 RNAbility）、`RNPackagesFactory.ets`、`pages/Index.ets`（RNApp，appKey: yudao-ui-admin-app）、`audio/AudioTurboModule.ts`（原生录音/播放 TurboModule）、`meeting/MeetingTurboModule.ets`（会议 SubWindow + 后台保活）
- **资源**：`module.json5`、`main_pages.json`、`string.json`、`color.json`，`rawfile/` 用于放置 Metro bundle
- **AppScope**：`app.json5`（bundleName: com.yudao.uiadmin.app）、`resources`

## 前置条件

1. **DevEco Studio**：支持 HarmonyOS NEXT / OpenHarmony，并安装对应 API 12 SDK。
2. **OHPM**：在 `harmony/` 目录下安装鸿蒙依赖（见下方步骤）。ohpm 通常随 DevEco Studio 一起安装，需在终端能执行 `ohpm`。

### macOS 下让终端识别 ohpm（command not found 时）

ohpm 一般位于 DevEco Studio 应用内，终端默认找不到。二选一：

**方式一：把 ohpm 加入 PATH（推荐）**

若已安装 DevEco Studio，在 `~/.zshrc` 中加入（路径按你本机 DevEco 安装位置调整）：

```bash
# 鸿蒙 ohpm（随 DevEco Studio 安装）
export PATH="$PATH:/Applications/DevEco-Studio.app/Contents/tools/ohpm/bin"
```

保存后执行 `source ~/.zshrc`，再执行 `ohpm -v` 能打出版本即表示可用。

若 DevEco 不在默认目录，可先查找再写 PATH：

```bash
find /Applications -name ohpm 2>/dev/null
```

**方式二：用绝对路径执行**

不改 PATH 时，可直接用完整路径：

```bash
/Applications/DevEco-Studio.app/Contents/tools/ohpm/bin/ohpm install
```

（路径以你本机为准。）

若未安装 DevEco Studio，需先安装并勾选 SDK 与 Command-line Tools，ohpm 会一并安装。

## 使用步骤

### 1. 安装鸿蒙依赖（OHPM）

在**本仓库根目录**已使用 `./scripts/install-harmony-deps.sh` 切换为鸿蒙 npm 依赖的前提下，进入 **harmony** 目录安装 OHPM 依赖：

```bash
cd harmony
ohpm install
```

若终端报 `ohpm: command not found`，请按上文「macOS 下让终端识别 ohpm」配置 PATH 或用绝对路径执行。

安装完成后会在当前目录生成 `oh_modules/`，其中包含 `@rnoh/react-native-openharmony`，C++ 构建会从这里读取 RNOH 源码。

### 2. C_API 架构（使用 WebView 时必选）

项目已集成 `@react-native-oh-tpl/react-native-webview`（原生 ArkWeb），支持 BI 报表、新闻/公告详情等页面。若使用 RNOH 0.72.59+，需启用 C_API 架构，否则运行会 SIGABRT。  
项目已在 `entry/src/main/cpp/CMakeLists.txt` 中自动设置；若仍崩溃，可在 `~/.zshrc` 增加：

```bash
export RNOH_C_API_ARCH=1
```

然后**完全关闭并重新打开 DevEco Studio**，执行 **Build → Clean Project**，再重新构建。

### 3. 配置签名（首次构建前）

用 **DevEco Studio** 打开 **harmony** 目录（File → Open → 选择本仓库下的 `harmony` 文件夹）。  
在 **File → Project Structure → Signing Configs** 中：

- 选择 **Support OpenHarmony**
- 选择 **Automatically generate signature** 生成调试签名

保存后，`build-profile.json5` 中会写入 `signingConfigs` 与 `products[].signingConfig`。

### 4. 图标资源（若报错缺少 appIcon/startIcon）

若构建或运行时报缺少 `$media:appIcon`、`$media:startIcon`，请在 DevEco 中：

- 为 **AppScope** 与 **entry** 的 `resources/base/media/` 添加相应图标资源（或从主仓 `assets/images/` 复制 icon 后重命名），或在资源管理器中右键添加 Image 资源。

### 5. 启动 Metro（JS 开发）

在**仓库根目录**（使用鸿蒙依赖时）：

```bash
./scripts/install-harmony-deps.sh   # 切换依赖 + 建立端口转发 + 启动 Metro
```

或分步执行：先 `npm start -- --port 8082`，再在**另一终端**执行端口转发：

```bash
hdc rport tcp:8081 tcp:8082   # 设备 8081 → 主机 8082（Metro 默认用 8082 避冲突）
```

鸿蒙设备/模拟器将通过 Metro 加载 **entry-harmony.js** 对应的 bundle。

**rport/fport 报「TCP Port listen failed at 8081」**：多为 8081 已被占用。脚本已改为 Metro 使用 8082、rport 映射 8081→8082。若仍失败，可先清除旧转发：`hdc fport rm tcp:8081 tcp:8081` 或重启模拟器后再试。

### 6. 构建 .hap

- 在 DevEco 中打开 **harmony** 工程后，选择 **Build → Build Hap(s)/APP(s) → Build Hap(s)**。
- 或使用仓库根目录脚本生成 JS bundle 后，再在 DevEco 中构建：

  ```bash
  ./scripts/build-harmony-hap.sh
  ```

  脚本会将 bundle 输出到 `harmony/entry/src/main/resources/rawfile/`（若支持），随后在 DevEco 中执行 Hvigor 构建。

## 与本仓库的关系

- **JS 入口**：仓库根目录的 **entry-harmony.js** 与 **App.harmony.tsx**（React Navigation + 复用 `app/` 页面）。
- **依赖**：鸿蒙侧使用 **package.harmony.json**（通过 `./scripts/install-harmony-deps.sh` 切换），RN 0.72 + RNOH；OHPM 依赖仅在 **harmony/** 下使用，通过 `ohpm install` 安装。
- **文档**：根目录 **docs/PLAN_A_HARMONYOS_RNOH.md**、**README.md** 中的鸿蒙章节。

## 会议后台保活

会议进行中时，鸿蒙端会申请 **AUDIO_PLAYBACK** 长时任务并接入 **AVSession**，以支持退到后台后音频继续播放。需在 `module.json5` 中配置：

- `ohos.permission.KEEP_BACKGROUND_RUNNING` 权限
- `backgroundModes: ["audioPlayback"]`

若构建时 `MeetingBackgroundService` 报错（如 `@ohos.resourceschedule.backgroundTaskManager` 不存在），可检查 SDK 版本是否支持 API 12+，或暂时注释 `MeetingTurboModule` 中对 `startMeetingBackground` / `stopMeetingBackground` 的调用，会议仍可正常使用，但退到后台后可能被系统暂停。

## PiPWindow 与后台配置

- **PiPWindow 限制**：仅支持 XComponent + AVPlayer，当前 WebView 方案无法直接接入系统画中画，详见 `docs/harmony-meeting-pip-background.md`
- **KEEP_BACKGROUND_RUNNING**：已在 `module.json5` 中配置，用于会议后台音频保活
- **RUN_IN_BACKGROUND**：当前未使用，`KEEP_BACKGROUND_RUNNING` + `audioPlayback` 已满足需求

## 参考

- [Oniro - OpenHarmony application code (RNOH)](https://docs.oniroproject.org/application-development/codeLabs/cross-platform/rn-example/open-harmony-application-code/)
- [eclipse-oniro4openharmony/app-rnoh-example](https://github.com/eclipse-oniro4openharmony/app-rnoh-example)
- [Gitee ohos_react_native](https://gitee.com/openharmony-sig/ohos_react_native)
