# P3 商业级功能实现指南

本文档说明录制、等候室、工作台打通、鸿蒙 WebView 等 P3 功能的实现方案与步骤。

## 一、录制（Egress）

### 1.1 架构

- LiveKit Egress 负责将房间内音视频录制为文件
- 支持：房间合成录制、单轨录制、 track 录制
- 输出：MP4、WebM、或直接推流到 S3/OSS

### 1.2 部署

在 `livekit-docker-compose.yml` 中增加 egress 服务：

```yaml
  livekit-egress:
    image: livekit/egress:latest
    container_name: livekit-egress
    restart: unless-stopped
    environment:
      LIVEKIT_URL: ws://livekit-server:7880
      LIVEKIT_API_KEY: devkey
      LIVEKIT_API_SECRET: 4a1a0c9f7d2e4f88b1c3e2d5f7a9c4e0
    depends_on:
      - livekit-server
```

### 1.3 后端集成

- 新增 `POST /system/meeting/{id}/recording/start`、`/stop`
- 通过 LiveKit Egress API 发起/停止录制任务
- 录制文件 URL 写入 `meeting.extra` 或单独 `meeting_recording` 表

### 1.4 前端

- 会议房间底部工具条增加「录制」按钮（仅主持人可见）
- 录制中：顶部常驻录制标识 + 隐私提示
- 会议详情页展示录制文件列表与下载入口

---

## 二、等候室

### 2.1 设计

- 非白名单用户加入时，先进入「等候」状态
- 主持人可查看等候列表，批准/拒绝
- 实现方式：
  - 方案 A：LiveKit 房间 metadata 标记等候状态，通过 DataChannel 通知
  - 方案 B：单独「等候室」房间，批准后迁移到主房间

### 2.2 后端

- `meeting_participant` 增加 `waiting_room` 状态
- 新增 `POST /system/meeting/{id}/waiting-room/approve`、`/reject`
- 与 LiveKit 的 `updateParticipant` 或房间 metadata 联动

### 2.3 前端

- 主持人侧：等候室面板，展示待批准列表
- 参会人侧：等候中 UI（「主持人正在审核您的入会请求」）

---

## 三、工作台打通

### 3.1 现状

- 工作台已有「会议室」入口 → `/meeting`（含线下预订 + 在线会议 Tab）
- 在线会议列表、创建、详情、纪要已实现

### 3.2 待扩展

- **日程/日历**：若存在日程模块，在日程项中增加「创建线上会议」勾选
- **项目/任务**：在项目/任务详情中增加「相关会议」区域，`meeting.extra` 存 `projectId`、`taskId`
- **会议提醒**：在线会议（`system_meeting`）的「即将开始」推送（参考 `MeetingRemindJob`，需新增针对 `system_meeting` 的定时任务）

---

## 四、鸿蒙 WebView H5 会议/通话页

### 4.1 目标

- 鸿蒙端无 LiveKit RN SDK 支持时，通过 WebView 打开 H5 页面完成会议/通话
- H5 页使用 `livekit-client`（Web JS SDK）

### 4.2 H5 页面

需单独实现一个 Web 项目（如 `meeting-h5`），包含：

- 路由：`/call?roomName=xxx&token=yyy&mode=audio|video&type=call|meeting`
- 使用 `livekit-client` 连接 LiveKit
- UI：麦克风/摄像头开关、参与者网格、挂断按钮、连接状态
- 与鸿蒙通信：`window.ReactNativeWebView.postMessage` 上报 `call-ended` 等事件

### 4.3 鸿蒙 RN 集成

- 封装 `HarmonyCallWebView` 组件
- 接收 `roomName`、`token`、`mode`、`callId/meetingId`
- 拼装 H5 URL，用 WebView 打开
- 监听 `onMessage`，解析 `call-ended` 后调用后端结束接口并关闭页面

### 4.4 入口

- 在 `online-room`、`call` 等页面对 `Platform.OS === 'harmony'` 时，跳转到 WebView 页面而非原生 LiveKit 房间

---

## 五、Redis 与监控

### 5.1 Redis

在 `livekit-docker-compose.yml` 中增加：

```yaml
  redis:
    image: redis:7
    container_name: livekit-redis
    restart: unless-stopped
    ports:
      - "6379:6379"
```

LiveKit Server 配置中启用 Redis 连接（用于房间状态、信令优化）。

### 5.2 监控

- 启用 LiveKit 监控端口 7881，接入 Prometheus
- 监控指标：房间数、参与者数、带宽、丢包率、录制任务状态

---

## 六、执行顺序建议

1. **Redis**：先加 Redis，提升 LiveKit 稳定性
2. **录制**：部署 egress，实现 start/stop API 与前端按钮
3. **等候室**：按方案 A 或 B 实现，优先简化版
4. **工作台**：按业务模块（日程/项目）逐步打通
5. **鸿蒙 WebView**：实现 H5 页 + 鸿蒙 WebView 封装，最后接入
