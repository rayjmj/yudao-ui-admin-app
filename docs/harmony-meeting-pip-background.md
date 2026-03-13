# 鸿蒙会议：PiPWindow 限制与后台配置说明

## 一、PiPWindow（系统画中画）限制

### 1.1 技术约束

HarmonyOS 的 **PiPWindow** 仅支持以下场景：

- **必须使用 XComponent**：`type` 为 `surface` 或 `XComponentType.SURFACE`
- **视频内容来源**：需由 **AVPlayer** 等原生播放器将视频流输出到 XComponent 的 Surface
- **不支持 WebView/ArkWeb**：WebView 内渲染的内容无法直接输出到 PiPWindow

### 1.2 当前实现

本项目会议采用 **ArkWeb（WebView）** 加载 H5 LiveKit 会议页，因此：

- **无法直接使用 PiPWindow** 显示真实会议画面
- 已实现 **SubWindow 小窗**（App 内悬浮窗），作为替代方案
- 小窗尺寸按 `screenHeight * 0.12` 动态计算

### 1.3 若需实现系统级 PiP

需满足以下条件之一：

1. **方案 A：占位 PiP**  
   用 AVPlayer 播放本地占位视频，PiP 窗口显示占位画面，会议仍在 WebView 中继续（音频正常）。

2. **方案 B：原生视频渲染**  
   引入 LiveKit Harmony 原生 SDK（若有），在 PiPWindow 的 XComponent 中渲染视频流，可显示真实会议画面。

3. **方案 C：WebView 截图流**  
   对 ArkWeb 做截图/录屏并输出到 Surface，实现难度高、性能差，一般不推荐。

---

## 二、KEEP_BACKGROUND_RUNNING 与 RUN_IN_BACKGROUND

### 2.1 已配置：KEEP_BACKGROUND_RUNNING

在 `harmony/entry/src/main/module.json5` 中已声明：

```json
{
  "name": "ohos.permission.KEEP_BACKGROUND_RUNNING",
  "reason": "$string:background_reason",
  "usedScene": { "abilities": ["EntryAbility"], "when": "always" }
}
```

- **用途**：申请长时任务（如 `AUDIO_PLAYBACK`）时必需
- **申请时机**：会议开始时调用 `backgroundTaskManager.startBackgroundRunning()`
- **文案**：`string.json` 中的 `background_reason` 为「会议或通话进行中时保持连接，退到后台可继续收听」

### 2.2 RUN_IN_BACKGROUND 说明

- **`ohos.permission.RUN_IN_BACKGROUND`**：部分文档中提到的后台运行权限
- **与 KEEP_BACKGROUND_RUNNING 区别**：
  - `KEEP_BACKGROUND_RUNNING`：用于长时任务（音视频播放、定位等）
  - `RUN_IN_BACKGROUND`：更偏系统级后台保活，普通应用通常不申请
- **当前项目**：仅使用 `KEEP_BACKGROUND_RUNNING` + `backgroundModes: ["audioPlayback"]`，已满足会议后台音频需求

### 2.3 backgroundModes 配置

在 `module.json5` 的 EntryAbility 中已配置：

```json
"backgroundModes": ["audioPlayback"]
```

- **audioPlayback**：对应长时任务类型 `AUDIO_PLAYBACK`
- **必须与 AVSession 配合**：会议开始时会创建并激活 AVSession，否则系统会强制暂停后台音频

---

## 三、相关文件

| 文件 | 说明 |
|------|------|
| `harmony/entry/src/main/module.json5` | 权限、backgroundModes |
| `harmony/entry/src/main/ets/meeting/MeetingBackgroundService.ets` | 长时任务 + AVSession |
| `harmony/entry/src/main/ets/meeting/MeetingTurboModule.ets` | 会议 SubWindow、后台保活调用 |
| `harmony/entry/src/main/ets/pages/MeetingSubWindow.ets` | 小窗 UI、尺寸计算 |
