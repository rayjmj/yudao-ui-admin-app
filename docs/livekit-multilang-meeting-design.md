## LiveKit 多语言智能会议整体方案（本地自建 + 商用品对标）

### 一、背景与目标

- **背景**：
  - 现有项目为 `yudao-ui-admin-app`，已有 IM 模块，计划新建一套更接近腾讯会议/Zoom/Teams 的会议与通话体验。
  - 目标环境为本地 macOS + Docker，偏好 **开源自建、尽量不花钱**，同时可以适度使用 LiveKit 官方云端 Inference/Agents 能力。
- **总体目标**：
  - 在本地自建 **LiveKit Server**，实现高质量音视频会议。
  - 集成 **LiveKit 官方 Inference/Agents + STT**，实现多语言实时字幕、跨语言理解、会后智能纪要。
  - 支持 **线上会议预约**、会议生命周期管理，与现有 IM/后台系统集成。
  - 方案对标主流商用会议产品（腾讯会议 / Zoom / Teams）的核心能力，可从本地开发平滑迁移到云端生产。

---

### 二、整体架构概览

#### 2.1 高层架构

- **客户端层**：
  - `yudao-ui-admin-app` 管理端前端（React/TS，含会议列表、详情、房间 UI、纪要视图）。
  - IM 会话页面内的会议入口（后续集成）。
- **本地服务层（macOS + Docker）**：
  - `livekit-server`：信令 + 媒体路由。
  - （可选）`redis`：房间信息缓存、信令性能优化。
  - （可选）录制/egress 组件：录像和媒体导出。
- **云端智能层（LiveKit Cloud）**：
  - `Inference/Agents`：多语言 STT（字幕/转写）、大模型调用。
- **业务后端层**：
  - 会议预约、参与人、权限模型、转写/纪要存储与查询。
  - 与 IM 模块对接（会话绑定、消息通知）。

> 核心思想：本地 LiveKit 负责「实时音视频」，云端 Inference/Agents 负责「听懂 + 总结」，业务后端负责「会议是什么、谁参加、什么时候开」。

---

### 三、本地 Docker 部署方案（macOS）

#### 3.1 硬件与网络建议（开发环境）

- **CPU**：推荐 ≥4 核（Apple Silicon/Intel），8 核更适合多路并发测试。
- **内存**：推荐 ≥16GB，总体给 Docker 至少 4GB。
- **磁盘**：预留 10–20GB（镜像 + 日志 + 临时录制文件）。
- **网络**：
  - 上/下行 ≥20Mbps，局域网内测试为主。
  - 如需外网设备接入，可通过端口映射或隧道（例如 ngrok、自建 VPN 等）。

#### 3.2 Docker 组件与端口规划

- **容器组件**：
  - `livekit-server`（必选）：负责房间、信令、媒体路由。
  - `redis`（可选）：增强状态管理和信令性能。
  - 录制/egress 容器（可选）：负责录制和媒体文件导出。
- **端口规划**：
  - `7880/tcp`：LiveKit HTTP + WebSocket 信令端口。
  - `7881/tcp`：监控/Prometheus 指标端口（可选）。
  - `50000–60000/udp`：媒体端口范围（可根据需求缩小/调整）。

#### 3.3 示例 docker-compose 配置

```yaml
version: '3.8'

services:
  livekit-server:
    image: livekit/livekit-server:latest
    container_name: livekit-server
    restart: unless-stopped
    environment:
      LIVEKIT_API_KEY: your_dev_key
      LIVEKIT_API_SECRET: your_dev_secret
      LIVEKIT_PORT: 7880
      LIVEKIT_LOG_LEVEL: info
      LIVEKIT_RTC_UDP_PORT_RANGE: 50000-60000
      LIVEKIT_RTC_TCP_PORT: 7881
      # TODO: STUN/TURN 配置，开发期可先使用公共 STUN
    ports:
      - "7880:7880"                      # HTTP / WebSocket
      - "7881:7881"                      # (可选) 监控
      - "50000-50050:50000-50050/udp"   # 媒体端口示例，开发期可缩小范围
    volumes:
      - ./livekit-config:/config
      - ./livekit-data:/var/lib/livekit

  redis:
    image: redis:7
    container_name: livekit-redis
    restart: unless-stopped
    ports:
      - "6379:6379"
```

> 说明：开发环境可先使用较小 UDP 端口段（如 50000–50050），后续再按需求扩大范围。`your_dev_key/secret` 与生产环境分离，仅用于本地调试。

#### 3.4 STUN/TURN 与弱网自适应（对标商用品）

- **STUN/TURN 策略**：
  - 开发阶段：
    - 可先使用公共 STUN 服务器。
  - 目标阶段：
    - 自建 coturn，规划国内/海外 TURN 节点。
    - 在 LiveKit 配置中设置自建 TURN 地址，支持复杂 NAT/防火墙场景。
- **弱网自适应**：
  - 在 LiveKit 中启用 `simulcast` / `dynacast`：
    - 发布端推多层码流。
    - 订阅端根据窗口大小和网络状态选择适合的码流层。
  - 限制最大分辨率/码率，以在弱网下保持“能看能听”的优先级。

---

### 四、数据库模型设计（MySQL DDL 示例）

#### 4.1 会议主表 `meeting`

```sql
CREATE TABLE meeting (
  id                  BIGINT       NOT NULL PRIMARY KEY AUTO_INCREMENT,
  tenant_id           BIGINT       NULL COMMENT '多租户/多组织场景下的租户ID',
  org_id              BIGINT       NULL COMMENT '可选的组织ID，用于企业内部多组织隔离',
  title               VARCHAR(255) NOT NULL,
  description         TEXT         NULL,
  organizer_id        BIGINT       NOT NULL,
  start_time          DATETIME     NOT NULL,
  end_time            DATETIME     NOT NULL,
  status              VARCHAR(32)  NOT NULL COMMENT 'SCHEDULED/ONGOING/ENDED/CANCELLED',
  room_name           VARCHAR(255) NOT NULL UNIQUE,
  im_conversation_id  BIGINT       NULL,
  is_recurring        TINYINT(1)   NOT NULL DEFAULT 0,
  recurrence_rule     VARCHAR(512) NULL,
  extra               JSON         NULL COMMENT '预留扩展字段，如默认录制/字幕配置、标签等',
  created_by          BIGINT       NULL,
  updated_by          BIGINT       NULL,
  created_at          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted             TINYINT(1)   NOT NULL DEFAULT 0,
  deleted_at          DATETIME     NULL,
  deleted_by          BIGINT       NULL,
  INDEX idx_meeting_organizer (organizer_id),
  INDEX idx_meeting_status_start (status, start_time),
  INDEX idx_meeting_org_time (org_id, start_time),
  INDEX idx_meeting_conv_time (im_conversation_id, start_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

#### 4.2 会议参与人表 `meeting_participant`

```sql
CREATE TABLE meeting_participant (
  id              BIGINT       NOT NULL PRIMARY KEY AUTO_INCREMENT,
  tenant_id       BIGINT       NULL,
  meeting_id      BIGINT       NOT NULL,
  user_id         BIGINT       NULL,
  external_email  VARCHAR(255) NULL,
  external_name   VARCHAR(255) NULL,
  role            VARCHAR(32)  NOT NULL COMMENT 'HOST/CO_HOST/ATTENDEE/VIEWER',
  invite_status   VARCHAR(32)  NOT NULL DEFAULT 'INVITED',
  join_status     VARCHAR(32)  NOT NULL DEFAULT 'NOT_JOINED',
  language_pref   VARCHAR(32)  NULL,
  extra           JSON         NULL COMMENT '预留扩展字段，如组织内外身份、岗位信息等',
  created_by      BIGINT       NULL,
  updated_by      BIGINT       NULL,
  created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted         TINYINT(1)   NOT NULL DEFAULT 0,
  deleted_at      DATETIME     NULL,
  deleted_by      BIGINT       NULL,
  CONSTRAINT fk_mp_meeting FOREIGN KEY (meeting_id) REFERENCES meeting (id),
  UNIQUE KEY idx_mp_meeting_user (meeting_id, user_id),
  INDEX idx_mp_meeting (meeting_id),
  INDEX idx_mp_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

#### 4.3 转写记录表 `meeting_transcription`

```sql
CREATE TABLE meeting_transcription (
  id              BIGINT       NOT NULL PRIMARY KEY AUTO_INCREMENT,
  tenant_id       BIGINT       NULL,
  meeting_id      BIGINT       NOT NULL,
  room_name       VARCHAR(255) NOT NULL,
  speaker_id      BIGINT       NULL,
  speaker_name    VARCHAR(255) NULL,
  language        VARCHAR(32)  NULL,
  start_time      DATETIME     NOT NULL,
  end_time        DATETIME     NOT NULL,
  text_original   LONGTEXT     NOT NULL,
  text_main_lang  LONGTEXT     NULL,
  segment_index   INT          NOT NULL,
  extra           JSON         NULL COMMENT 'STT 置信度、词级时间戳、对齐信息等',
  created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted         TINYINT(1)   NOT NULL DEFAULT 0,
  deleted_at      DATETIME     NULL,
  deleted_by      BIGINT       NULL,
  CONSTRAINT fk_mt_meeting FOREIGN KEY (meeting_id) REFERENCES meeting (id),
  INDEX idx_mt_meeting (meeting_id),
  INDEX idx_mt_room (room_name),
  INDEX idx_mt_seg (meeting_id, segment_index),
  INDEX idx_mt_meeting_time (meeting_id, start_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

#### 4.4 会议纪要表 `meeting_summary`

```sql
CREATE TABLE meeting_summary (
  id            BIGINT       NOT NULL PRIMARY KEY AUTO_INCREMENT,
  tenant_id     BIGINT       NULL,
  meeting_id    BIGINT       NOT NULL,
  language      VARCHAR(32)  NOT NULL,
  summary       LONGTEXT     NOT NULL,
  decisions     LONGTEXT     NULL,
  action_items  LONGTEXT     NULL,
  generated_by  VARCHAR(128) NULL,
  generated_at  DATETIME     NOT NULL,
  extra         JSON         NULL COMMENT '补充结构化信息，如打分、风险提示等',
  created_by    BIGINT       NULL,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted       TINYINT(1)   NOT NULL DEFAULT 0,
  deleted_at    DATETIME     NULL,
  deleted_by    BIGINT       NULL,
  CONSTRAINT fk_ms_meeting FOREIGN KEY (meeting_id) REFERENCES meeting (id),
  INDEX idx_ms_meeting_lang (meeting_id, language)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

#### 4.5 IM 私聊 / 群聊通话记录表（即时语音/视频） `system_im_call`

```sql
CREATE TABLE IF NOT EXISTS `system_im_call` (
  `id`              bigint       NOT NULL AUTO_INCREMENT COMMENT '主键',
  `tenant_id`       bigint       NOT NULL DEFAULT 0 COMMENT '租户编号',
  `conversation_id` varchar(128) NOT NULL COMMENT 'IM 会话ID（如 Rocket.Chat rid）',
  `caller_id`       bigint       NOT NULL COMMENT '主叫用户ID',
  `callee_id`       bigint       NOT NULL COMMENT '被叫用户ID',
  `mode`            varchar(16)  NOT NULL COMMENT '通话模式：audio/video',
  `room_name`       varchar(255) NOT NULL COMMENT 'LiveKit 房间名',
  `status`          varchar(32)  NOT NULL COMMENT '通话状态：RINGING/IN_PROGRESS/ENDED/MISSED/REJECTED',
  `start_time`      datetime     NULL COMMENT '通话开始时间（接听时写入）',
  `end_time`        datetime     NULL COMMENT '通话结束时间',
  `duration_seconds` int         NULL COMMENT '通话时长（秒，结束时计算）',
  `extra`           json         NULL COMMENT '扩展字段（如对端设备、网络质量等）',
  `creator`         varchar(64)  DEFAULT '' COMMENT '创建者',
  `create_time`     datetime     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updater`         varchar(64)  DEFAULT '' COMMENT '更新者',
  `update_time`     datetime     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  `deleted`         bit(1)       NOT NULL DEFAULT b'0' COMMENT '是否删除',
  PRIMARY KEY (`id`),
  KEY `idx_system_im_call_tenant_conv_time` (`tenant_id`, `conversation_id`, `create_time`),
  KEY `idx_system_im_call_caller` (`caller_id`, `create_time`),
  KEY `idx_system_im_call_callee` (`callee_id`, `create_time`),
  KEY `idx_system_im_call_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='IM 私聊/群聊通话记录';
```

---

### 五、REST 接口设计（后端 API 清单）

#### 5.1 会议预约与管理

- **创建会议**
  - `POST /api/meetings`
  - 请求示例：
    ```json
    {
      "title": "项目周会",
      "description": "同步项目进度",
      "startTime": "2026-03-15T10:00:00Z",
      "endTime": "2026-03-15T11:00:00Z",
      "organizerId": 123,
      "participants": [
        { "userId": 123, "role": "HOST" },
        { "userId": 456, "role": "ATTENDEE" }
      ],
      "imConversationId": 789,
      "isRecurring": false,
      "recurrenceRule": null,
      "enableRecording": true,
      "enableTranscription": true
    }
    ```
  - 响应字段关键：`id`, `roomName`。

- **更新会议**
  - `PUT /api/meetings/{id}`

- **取消会议**
  - `POST /api/meetings/{id}/cancel`

- **获取会议详情**
  - `GET /api/meetings/{id}`

- **我的会议列表**
  - `GET /api/meetings/my`
  - 查询条件：`status`, `from`, `to` 等。

- **按 IM 会话查看会议**
  - `GET /api/meetings/by-conversation/{conversationId}`

#### 5.2 入会与 LiveKit token

- **获取入会 token**
  - `POST /api/meetings/{id}/token`
  - 请求示例：
    ```json
    {
      "targetRole": "ATTENDEE",
      "deviceType": "web",
      "languagePref": "zh-CN"
    }
    ```
  - 服务端逻辑：
    - 校验当前登录用户是否为 `MeetingParticipant` 或具备特定访问权限；
    - 使用本地 `LIVEKIT_API_KEY/SECRET` 生成 LiveKit 访问 token；
    - token 中包含：
      - `identity`：一般为用户 ID；
      - `metadata`：`{ "userId": 123, "userName": "张三", "avatar": "...", "languagePref": "zh-CN" }`；
      - `grants`：加入哪个 `room_name`，是否可发布音视频、共享屏幕、管理他人等。
  - 响应示例：
    ```json
    {
      "roomName": "meet_abc123",
      "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
    }
    ```

#### 5.3 转写与纪要

- **接收转写回调（可选）**
  - `POST /api/meetings/{id}/transcriptions/callback`
  - 由 LiveKit Agents 或自建中间服务调用，将转写结果写入 `meeting_transcription`。

- **获取会议转写**
  - `GET /api/meetings/{id}/transcriptions`
  - 支持按语言、时间范围筛选。

- **触发纪要生成**
  - `POST /api/meetings/{id}/summary/generate`
  - 后端异步调用大模型，生成 `meeting_summary` 记录。

- **获取会议纪要**
  - `GET /api/meetings/{id}/summary?language=zh-CN`

---

### 六、与 LiveKit Agents/Inference 的集成方案

#### 6.1 集成模式

- 本地 `livekit-server` 负责会议房间与媒体转发。
- LiveKit Agents（运行在云端或你的算力环境）：
  - 通过 WebSocket 连接本地 LiveKit；
  - 订阅指定房间的音频轨道；
  - 调用配置好的多语言 STT 服务进行实时转写；
  - 将转写结果：
    - 以 text stream 推给前端 → 实时字幕；
    - 或回调到后端 REST 接口 → 落库为 `meeting_transcription`。

#### 6.2 多语言混合支持

- STT 提供商需支持：
  - 多语种识别（中文、英文、日文、韩文、法文、德文等）；
  - 自动语言检测或显式语言指定。
- 策略：
  - 模式 A：自动语言检测 → `language` 字段由 STT 返回；
  - 模式 B：根据 `MeetingParticipant.language_pref` 显式指定语言，提高准确率。

#### 6.3 字幕与翻译展示

- **原文字幕**：
  - 每条转写记录保存 `text_original` 与 `language`；
  - 前端在对应发言人视频窗口或侧栏展示原文字幕。
- **主语言字幕**：
  - 后端对 `text_original` 进行翻译（可通过大模型或翻译 API），写入 `text_main_lang`；
  - 前端在底部统一区域展示主语言字幕（例如统一中文）。

#### 6.4 会后纪要生成

- 会议结束后：
  - 后端根据 `meeting_id` 聚合 `meeting_transcription` 的文本（含时间线、发言人信息、语言等）；
  - 调用大模型服务生成：
    - `summary`：整体摘要；
    - `decisions`：决议列表；
    - `action_items`：行动项列表；
  - 结果存入 `meeting_summary`；
  - 可按需要生成多语言纪要版本（如中文 + 英文）。

---

### 七、会议控制与权限模型（主持人功能）

#### 7.1 角色定义

- `HOST`：主持人；
- `CO_HOST`：联席主持人；
- `ATTENDEE`：普通参会人；
- `VIEWER`：仅收看。

#### 7.2 能力矩阵（通过后端 + LiveKit grants 实现）

- 开始/结束会议；
- 将某人静音 / 解除静音请求；
- 请出参会人；
- 锁定会议（禁止新加入）；
- 管理等候室（批准/拒绝等待加入的参会人）；
- 控制录制开关。

#### 7.3 等候室设计

- 非白名单/外部用户加入会议时，默认进入等候室状态；
- 主持人在控制面板中查看等候室列表，决定允许/拒绝进入主会场；
- 可通过：
  - `Meeting` 状态 + `MeetingParticipant` 字段；
  - LiveKit 房间 metadata 或单独的等候室房间实现。

#### 7.4 录制提示与隐私告知

- 开始/停止录制时：
  - 通过 text stream 广播录制状态；
  - 前端为所有参会人弹窗提示；
  - 在界面顶部/角落常驻显示录制标志与文字说明。

---

### 八、安全、合规与数据治理

- **数据存储与生命周期**：
  - 录制文件存储在本地磁盘或私有对象存储；
  - 转写文本与纪要存储于数据库；
  - 为录制/转写/纪要配置默认保留时长（如 30/90 天），支持自动清理和手动删除。

- **访问控制与审计**：
  - 明确哪些角色可以：
    - 查看/下载录制；
    - 查看全文转写；
    - 查看/导出纪要；
  - 对上述敏感操作记录审计日志（时间、操作者、目标资源）。

- **传输安全**：
  - 媒体流：WebRTC 默认加密；
  - 信令与业务 API：
    - 开发环境可使用 HTTP；
    - 目标形态使用 HTTPS/WSS，方便部署到生产环境。

---

### 九、运维与监控

- **指标监控**：
  - 启用 LiveKit 监控端口（如 7881）并接入 Prometheus/Grafana；
  - 重点监控：
    - 房间数、参与者数；
    - CPU/内存占用；
    - 带宽、丢包率、端到端延迟；
    - 录制任务数量与失败率。

- **告警策略**：
  - 丢包率/延迟超过阈值告警；
  - 并发房间/参与人数接近配置上限时告警；
  - 录制存储磁盘空间不足时告警。

---

### 九点五、商业级百人会议改造（已实现）

#### 配置常量

| 常量 | 值 | 说明 |
|------|-----|------|
| MAX_SUBSCRIBED_VIDEOS | 16 | 最大订阅视频轨道数 |
| MAX_RENDERED_VIDEOS | 16 | 最大渲染视频数 |
| SPEAKER_THUMBNAIL_COUNT | 9 | 主讲模式缩略图数量 |

#### 客户端（Web + App）

- **选择性订阅**：`autoSubscribe: false`，按优先级订阅：屏幕共享 > 主讲人 > 发言人 > 置顶 > 举手 > 补足至 N
- **渲染限制**：仅渲染前 K 路，按优先级排序
- **主讲模式**：主画面 + 缩略图条，支持置顶

#### 服务端

- **参与人分页**：`GET /system/meeting/participants?id=&pageNo=&pageSize=`
- **聊天限流**：单用户 5 条/秒，单会议 200 条/分钟

#### LiveKit 服务端配置（已实现）

- **room_max_participants**：`livekit-config/livekit.yaml` 中 `room.max_participants: 200`，防止单房间人数超限
- **docker-compose**：`livekit-server` 通过 `--config /config/livekit.yaml` 加载配置

#### LiveKit 多节点（可选）

- 配置 Redis 后自动切换分布式模式
- 在 `livekit-config` 中增加 `redis.address`

#### 举手防抖（已实现）

- App：`toggleRaiseHand` 500ms 防抖，减少频繁举手/放下时的 `setAttributes` 调用

---

### 十、前端路由与页面设计（基于 `yudao-ui-admin-app`）

#### 10.1 路由结构建议

- 会议列表页：`/meeting/list`
  - 展示我发起/参加的会议列表；
  - 支持按时间、状态、IM 会话过滤。

- 会议详情页：`/meeting/detail/:id`
  - 展示会议预约信息、参与人、状态、录制/字幕配置；
  - 操作：编辑、取消、立即入会、查看纪要。

- 会议创建/编辑页：`/meeting/edit`、`/meeting/edit/:id`
  - 提供会议创建/编辑表单；
  - 支持选择参与人、IM 会话绑定、开启录制/字幕、多语言选项等。

- 实时会议页（LiveKit 集成）：`/meeting/room/:id`
  - 页面加载流程：
    1. `GET /api/meetings/{id}` 获取会议信息；
    2. `POST /api/meetings/{id}/token` 获取 `roomName + token`；
    3. 使用 LiveKit JS/React SDK 加入房间并渲染 UI。
  - UI 区域：
    - 视频网格（主画面 + 缩略图）；
    - 底部工具条（麦克风/摄像头/共享屏幕/录制/字幕/设置等）；
    - 右侧面板（参会人列表 + 聊天 + 会议详情）；
    - 底部主语言字幕条 + 每个视频下方原文字幕。

- 会议纪要页：`/meeting/summary/:id`
  - 展示 `meeting_summary` 内容；
  - 以时间线 + 主题块 + 决议 + 行动项的形式展示；
  - 支持切换纪要语言（如中文/英文）。

#### 10.2 IM 内嵌入口（后续集成）

- 在 IM 会话页（如 `/im/session/:conversationId`）中：
  - 「发起会议」按钮 → 跳转到 `/meeting/edit?conversationId=xxx`；
  - 「会议列表」tab → 过滤当前会话关联的会议 `/meeting/list?conversationId=xxx`；
  - 聊天消息中的会议卡片 → 点击进入 `/meeting/detail/:id` 或 `/meeting/room/:id`。

---

### 十一、迭代建议

- **第一阶段（本地验证）**：
  - 起 `livekit-server` Docker；
  - 后端实现会议预约 + token 接口；
  - 前端实现会议房间基础 UI + 单语言字幕（原文）。

- **第二阶段（多语言 + 纪要）**：
  - 接入 LiveKit Agents/Infernce + 多语言 STT；
  - 完成多语言字幕展示与会后纪要生成；
  - 在后台和 IM 中打通「会议 → 纪要」闭环。

- **第三阶段（生产级）**：
  - 引入自建 TURN、完善安全与审计；
  - 上线监控与告警；
  - 优化弱网体验与多端适配，逐步对外提供稳定的会议能力。

---

### 十二、IM 私聊 / 群聊基于 LiveKit 的语音/视频通话设计

本节重点是 **IM 内的即时音视频通话**，区别于「工作台会议」这种偏日程/会议室场景：

- 私聊 1v1 通话：临时、短时的点对点语音/视频；
- 群聊通话：在群里发起临时群语音/群视频；
- 这些通话可以不完全复用 `meeting` 预约模型，但应与 IM 消息流打通，形成「通话记录/卡片」。

#### 12.1 通话房间与 LiveKit 房间模型

- **房间命名建议**：
  - 1v1 通话房间名：`call-d-{conversationId}-{timestamp}-{random}`；
  - 群聊通话房间名：`call-p-{conversationId}-{timestamp}-{random}`；
  - 与 `Meeting` 的房间名（`meet-...`）区分开，便于运维与统计。
- **是否需要落库**：
  - 1v1/群聊通话多为「即时通话」，可以只在 IM 侧用「通话记录表」记录，不一定需要复用 `meeting` 主表；
  - 如果需要和会议统一统计（如统一展示「所有实时音视频会话」），可以增加一张 `im_call` 表（后续可拓展）。

#### 12.2 1v1 通话流程设计

1. **发起方（Caller）在私聊页点击“语音/视频通话”**：
   - 前端检查网络与权限（麦克风/摄像头授权）。
   - 调用后端 `POST /api/im/call/start`：
     - 请求体示例：
       ```json
       {
         "conversationId": "xxx",
         "targetUserId": 456,
         "mode": "audio"  // audio/video
       }
       ```
   - 后端逻辑：
     - 创建一条通话记录（如 `im_call` 表）：
       - `callerId`、`calleeId`、`conversationId`、`mode`、`status = RINGING`；
       - 生成 `roomName`；
     - 基于 LiveKit API 生成 `callerToken` 和 `calleeToken`（或在被叫接听时生成）。
     - 通过 IM 实时通道向被叫发送「来电信令消息」：
       - 包含 `callId`、`roomName`、模式（语音/视频）、发起人信息等。

2. **被叫方（Callee）收到来电**：
   - 前端在聊天页或全局弹出「来电 UI」（响铃、显示来电人、选择接听/拒绝）。
   - 用户点击接听：
     - 前端调用 `POST /api/im/call/accept`，携带 `callId`；
     - 后端更新通话状态为 `IN_PROGRESS`，生成/返回 `calleeToken`；
     - 双方前端使用 `roomName + token` 通过 LiveKit SDK 加入房间。
   - 用户拒绝或超时未接：
     - 调用 `POST /api/im/call/reject` 或由后端超时任务将状态改为 `MISSED`。

3. **通话中与挂断**：
   - 前端监听 LiveKit 房间状态与本地挂断操作：
     - 用户点击挂断 → 调用 `POST /api/im/call/end`；
     - 后端记录 `endTime`、计算 `duration`，状态改为 `ENDED`；
   - 如果一方掉线，可根据 LiveKit 事件与心跳决定是否结束通话或在短时间内允许重连。

4. **通话记录/卡片写入 IM 消息流**：
   - 当通话结束（`ENDED` / `MISSED` 等）：
     - 后端在对应会话中插入一条「系统消息」或「通话卡片」：
       - 内容示例：「与 xxx 的语音通话，时长 03:20」或「未接来电」；
       - 前端渲染为专门的通话气泡，点击可查看详情（未来可扩展为「发起同样的通话」）。

#### 12.3 群聊通话流程设计

1. **在群里点击“群语音/群视频”**：
   - 流程与 1v1 类似，但参与者为群成员集合。
   - 后端 `POST /api/im/group-call/start`：
     - 生成群通话房间 `roomName`；
     - 创建通话记录（`type = GROUP`）；
     - 可选择是否写入 `meeting` 表（如果想将群通话视为一次「临时会议」）。

2. **通知群成员**：
   - 在群聊天中插入一条「群通话邀请」消息（通话卡片）：
     - 所有在线成员看到入口，可点击加入；
     - 被 @ 的成员可额外收到通知。

3. **加入与退出**：
   - 每个成员点击加入时：
     - 前端调用 `POST /api/im/group-call/join` 获取 LiveKit token；
     - 后端更新通话参与人记录，统计参与人数；
   - 退出时调用 `POST /api/im/group-call/leave`，最后一人离开后自动结束通话。

4. **与 `meeting` 表的关系**：
   - 方案 A（简单）：群通话只记录在 `im_call` 中，不进 `meeting` 表；
   - 方案 B（统一）：为每次群通话也生成一条 `meeting` 记录（类型标识为 `IM_GROUP_CALL`），便于后续统一统计「所有会议/通话」。

#### 12.4 与 Rocket.Chat 的关系

- 继续以 Rocket.Chat 作为 IM 基础：
  - 通话相关的系统消息/通话卡片以 Rocket.Chat 消息形式存储；
  - 使用现有的消息列表、漫游、搜索能力。
- 需要补充的内容：
  - 为通话消息定义一类特殊 `msgType`（如 `call_started`、`call_ended`、`call_missed`）；
  - 在前端 `room` 页面中增加对这些类型的渲染逻辑；
  - 通话开始/结束时，分别发送对应类型的消息。

---

### 十三、工作台会议室模块的线上会议集成

本节聚焦于「工作台/日程/项目」场景下的 **线上会议按钮**，与前面的 IM 通话做区分：

- 通常是提前预约的正式会议（与 `meeting` 主表强关联）；
- 与项目/任务/工单等业务实体绑定；
- 支持会后纪要挂载在相同业务实体下。

#### 13.1 工作台中的入口设计

- **在日程/日历模块中**：
  - 每个日程项支持配置「线上会议」：
    - 可以勾选「创建线上会议」，在保存日程时同时创建 `meeting` 记录；
    - 展示“加入会议”按钮（跳到 `/meeting/detail/:id` 或 `/meeting/room/:id`）。
- **在项目/任务详情中**：
  - 增加「相关会议」区域：
    - 列出与该项目/任务绑定的历史/未来会议；
    - 提供「发起会议」按钮，打开 `/meeting/edit?projectId=xxx`，创建时将 `projectId` 写入 `meeting.extra`。
- **在会议室模块中**：
  - 如果已有「线下会议室预订」，可以在预订详情里增加：
    - 「同步创建线上会议」开关；
    - 这样一场线下会议可以同时有一个线上 LiveKit 房间供远程参与者加入。

#### 13.2 与 `meeting` 表的打通

- 工作台侧的实体（如 `CalendarEvent`、`Project`、`Task` 等）与 `meeting` 的关系：
  - 在 `meeting.extra` 中存放业务关联信息：
    - 如 `{"projectId": 123, "taskId": 456, "calendarEventId": 789}`；
  - 或在业务表中存储 `meetingId` 列（根据你目前数据模型习惯二选一）。
- 创建/编辑会议时：
  - 前端在 `POST/PUT /api/meetings` 的请求体中携带业务关联字段；
  - 后端将这些信息写入 `meeting.extra` 或相关外键字段。

#### 13.3 与 IM 的联动（会议记录/纪要推送）

- **会议发生在某个项目/任务下**：
  - 后端为该项目/任务维护一个默认 IM 群（如「项目群」「任务协同群」）；
  - 当会议创建/即将开始/结束时：
    - 向对应 IM 群推送系统消息：
      - 创建时：「已为本项目创建会议 XXX，时间 XX:XX–XX:XX」；
      - 即将开始时：「会议即将开始，点击加入」；
      - 结束时：「会议已结束，纪要已生成，点击查看」。
  - 这些消息中带有 `meetingId`，点击后跳转到 `/meeting/detail/:id` 或 `/meeting/summary/:id`。

#### 13.4 权限与角色（与线下会议打通）

- **角色模型统一**：
  - 工作台中的会议主持人/参与人应与 `meeting_participant.role` 对齐：
    - 项目负责人 = 会议 `HOST`；
    - 项目成员/任务执行人 = 默认 `ATTENDEE`；
  - 与线下会议室权限共用一套授权规则（例如只有项目负责人可以在该项目下创建会议）。
- **线下/线上混合会议**：
  - 对于既有线下会议室预订、又有线上参会者的场景：
    - `meeting` 表一条记录中既包含会议室信息（如 `extra.meetingRoomId`），也包含 LiveKit 房间信息（`room_name`）；
    - 纪要生成后统一挂在这条 `meeting` 记录上，线下/线上参会人共享同一份纪要。

#### 13.5 典型工作流示例

1. 项目负责人在工作台项目详情页点击「发起会议」；
2. 跳转到 `/meeting/edit?projectId=xxx`，填写时间、主题、参会人；
3. 保存时后端：
   - 创建 `meeting` + `meeting_participant`；
   - 在项目默认 IM 群中插入一条「会议已创建」系统消息；
4. 会议开始前 15 分钟，系统自动在 IM 群中推送「会议即将开始」提醒；
5. 会议进行中，通过 LiveKit 实时转写、字幕等完成；
6. 会后，纪要生成并写入 `meeting_summary`；
7. 系统在项目 IM 群中推送「会议纪要已生成」消息，链接到 `/meeting/summary/:id`；
8. 在项目/任务详情里，都能看到这次会议的记录与纪要。

---

### 十四、多端适配策略（iOS/Android + 鸿蒙纯血）

本节说明 LiveKit 在 **移动多端** 上的适配策略，特别是当前技术栈为 **React Native（iOS/Android）+ 鸿蒙纯血 RN** 的情况下，如何组合使用 LiveKit RN SDK 与 Web H5。

#### 14.1 端侧能力与约束概览

- **iOS / Android（RN）**：
  - 可直接集成 **LiveKit React Native SDK**（基于 `@livekit/react-native-webrtc` 等原生模块）；
  - 能获得接近原生 App 的通话体验：前台通话 UI、设备控制、弱网自适应等。
- **鸿蒙纯血（RN 运行时）**：
  - 当前 LiveKit RN SDK 官方仅支持 Android/iOS，鸿蒙纯血暂无官方适配；
  - 依赖的 `react-native-webrtc` 等模块在鸿蒙下缺乏稳定支持；
  - 因此建议采用 **WebView + LiveKit Web JS SDK（H5 会议/通话页）** 的兼容方案。

整体策略：

- **iOS/Android**：LiveKit RN SDK = 一等公民，实现完整能力；
- **鸿蒙纯血**：使用同一套后端接口获取 token，通过 WebView 打开 LiveKit H5 会议/通话页面，实现功能对齐。

#### 14.2 iOS / Android：LiveKit RN SDK 使用原则

- 使用官方 React Native SDK（在独立的通话/会议组件中集成），所有「加入房间」操作都统一走：
  1. 前端向后端请求访问 token（`/api/meetings/{id}/token`、`/api/im/call/start` 等）；
  2. 调用 RN SDK：`room.connect(livekitUrl, token)`；
  3. 订阅轨道并绑定到 RN 组件上渲染音视频。
- 通话/会议 UI 层与平台无关，差异只体现在底层 SDK 实现（RN SDK vs Web H5）。

> 详细的 RN 集成细节可在后续实现阶段单独出一篇「客户端接入说明」，本方案主要关注架构和多端边界。

#### 14.3 鸿蒙纯血：WebView + H5 会议/通话页方案

##### 14.3.1 总体思路

- 在 Web/H5 侧实现一个基于 **LiveKit Web JS SDK（`livekit-client`）** 的通用「会议/通话页」：
  - 支持加入指定房间、开启/关闭麦克风与摄像头、展示参与者视频网格、基础会议控制等；
  - 接收 URL 上的 `token` & `roomName` 参数完成连接。
- 鸿蒙 RN 端在需要进入会议/通话时：
  1. 调用统一后端接口获取 `roomName + token`；
  2. 构造 H5 URL：`https://your-meeting-host/mobile-call?roomName=xxx&token=yyy&mode=audio|video&type=call|meeting`；
  3. 使用 `WebView` 打开该 URL。

这样可以做到：业务逻辑与 LiveKit Server 完全统一，只是鸿蒙端通过 H5 容器接入。

##### 14.3.2 H5 会议/通话页的功能清单

H5 页面需要至少实现以下能力，保证与 iOS/Android 原生体验对齐：

- **连接与重连**：
  - 根据 URL 参数读取 `roomName`、`token`、`mode` 等；
  - 使用 `livekit-client` 连接 LiveKit Server；
  - 异常/掉线时自动重试（带合理退避策略），并在 UI 上提示。

- **音视频控制**：
  - 展示「麦克风开关」「摄像头开关」「扬声器/耳机切换（视鸿蒙 WebView 能力而定）」；
  - 音频/视频轨道的订阅与取消订阅（减少无用流量）。

- **布局和参与者展示**：
  - 1v1 模式：主画面显示对方视频，小画面显示自己；
  - 群聊/会议模式：网格布局 + 发言人高亮（基于音量检测或 LiveKit 提供的说话人事件）。

- **通话控制与状态同步**：
  - 挂断按钮：点击后通过 JS 调用后端接口/上报通话结束状态，并关闭 WebView（鸿蒙 RN 侧可通过 `onMessage` 或拦截 URL 回调）；
  - 显示通话状态：连接中/已连接/重连中/结束；
  - 对接会议/通话记录：在进入和退出时向后端上报 `callId` 或 `meetingId`，便于记录时长和结果。

- **平台优化建议**：
  - 针对移动 H5 做触控优化（大按钮、少输入）；
  - 控制初始分辨率和帧率，兼顾流量和延迟；
  - 可根据 UA 或注入的参数调整布局（例如纯语音模式隐藏视频视图）。

##### 14.3.3 鸿蒙 RN 侧 WebView 集成要点

在鸿蒙 RN 端（兼容 React Native API 的场景下）：

- **统一入口组件**：
  - 为通话/会议页封装一个 `HarmonyCallWebView` / `HarmonyMeetingWebView` 组件，负责：
    - 接收 `roomName`、`token`、`mode`、`callId/meetingId` 等 props；
    - 拼装好 H5 URL；
    - 渲染 `WebView` 并处理消息回调。

- **与 H5 通信约定**：
  - H5 → 鸿蒙 RN：
    - 使用 `window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'call-ended', reason: 'hangup' }))`；
    - RN 侧 `onMessage` 解析 type，根据 `callId/meetingId` 调用后端结束通话接口，并关闭当前页面。
  - 鸿蒙 RN → H5：
    - 如需控制静音/扬声器等，可在 WebView 上通过 `injectJavaScript` 发送命令；
    - 或使用 URL hash 变化 / postMessage 的方式传递简单指令。

- **导航与生命周期**：
  - 通话/会议 WebView 应作为一个专门路由页面（如 `/harmony/call`），避免与聊天页面共享组件状态；
  - 进入 WebView 前确认已拿到合法 token，避免在 H5 内部做登录校验。

##### 14.3.4 差异与风险说明

- **功能层面**：
  - iOS/Android 原生端可更深度利用系统能力（如系统级通话通知、锁屏通话界面、音频路由控制）；
  - 鸿蒙端通过 H5 接入，核心功能一致，但部分系统集成能力会弱一些（例如来电时的系统弹框可能需要用本地 UI + 推送来实现，而不是 LiveKit SDK 自带能力）。

- **性能层面**：
  - H5 in WebView 的编码/渲染效率略逊于原生，尤其在低端设备上要注意控制分辨率/帧率；
  - 可为鸿蒙端单独设置更保守的默认画质（例如 720p → 480p 或仅语音优先）。

总体来说，这套「iOS/Android 原生 LiveKit RN SDK + 鸿蒙 WebView H5」策略可以在不等待官方 HarmonyOS 支持的情况下，让三端在业务上保持一致的会议/通话能力，同时将复杂度集中在可控的两处：**统一的后端 + 一套可复用的 H5 会议/通话页**。

