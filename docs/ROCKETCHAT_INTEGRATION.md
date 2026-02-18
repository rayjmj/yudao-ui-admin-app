# Rocket.Chat 接入方案（基于当前芋道应用）

基于当前 **yudao 后端 + yudao-ui-admin-app（Expo/React Native）** 的架构，给出 Rocket.Chat 作为 IM 消息模块的接入方案，可直接按阶段实施。

---

## 一、整体架构

```
┌─────────────────────────────────────────────────────────────────┐
│                     yudao-ui-admin-app (Expo)                     │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐  │
│  │ 登录/鉴权    │  │ 消息 Tab    │  │ 会话详情 / 聊天室        │  │
│  │ (沿用 yudao) │  │ 会话列表    │  │ 消息列表 + 输入框        │  │
│  └──────┬──────┘  └──────┬──────┘  └─────────────┬─────────────┘  │
│         │                 │                       │                │
│         │                 │  REST API / WebSocket (可选)          │
│         │                 └───────────┬─────────┘                │
│         │                              │                           │
└─────────┼──────────────────────────────┼───────────────────────────┘
          │                              │
          ▼                              │
┌─────────────────────┐                  │
│   yudao 后端         │                  │
│  (Java / admin-api)  │                  │
│  - 登录 / 刷新 Token │                  │
│  - 获取 RC Token 接口 │ ────────────────┘
│  (代理或签发 RC 登录) │         (App 直连 RC 或经后端代理)
└──────────┬──────────┘
           │
           │ 创建/同步用户、获取 RC 登录态
           ▼
┌─────────────────────┐
│  Rocket.Chat 服务端  │
│  (自建 或 Cloud)     │
│  - 用户 / 房间 / 消息 │
│  - REST API + 实时   │
└─────────────────────┘
```

- **鉴权**：继续用 yudao 的登录与 Token；进入「消息」时由 yudao 后端负责与 Rocket.Chat 打通（见下）。
- **消息能力**：由 Rocket.Chat 提供（会话列表、历史消息、发消息、未读等），App 通过 REST API（+ 可选 WebSocket）调用。

---

## 二、认证与账号打通（推荐方式）

目标：**一个 yudao 账号 = 一个 Rocket.Chat 用户**，App 不保存 RC 密码，只拿 RC 的 authToken 调 API。

### 方案 A：后端代理 RC 登录（推荐）

1. **yudao 后端新增接口**（示例）  
   - `GET/POST /system/rocket-chat/auth`  
   - 入参：当前请求头里的 yudao `Authorization`（或 accessToken）。  
   - 逻辑：  
     - 校验 yudao Token，取出 userId、用户名、昵称等。  
     - 若 Rocket.Chat 中尚无对应用户，则用 RC 的 REST API 创建用户（或使用 RC 的 LDAP/OAuth 若已配置）。  
     - 用该用户调用 RC 的 `login` 接口，拿到 RC 的 `authToken`、`userId`。  
     - 可选：将 RC 的 authToken 短期缓存（如 Redis，key 为 yudao userId），避免每次请求都调 RC 登录。  
   - 返回给 App：`{ rocketChatUrl, authToken, userId }`（或仅 `authToken` + 前端已配置 `rocketChatUrl`）。

2. **App 端**  
   - 进入「消息」模块时先调上述 yudao 接口，拿到 `rocketChatUrl` 和 `authToken`。  
   - 后续所有 RC 请求：BaseURL = `rocketChatUrl`（如 `https://rc.xxx.com`），Header 中带 `X-Auth-Token` 和 `X-User-Id`（Rocket.Chat 标准鉴权）。  
   - Token 可存内存或短期本地；过期或 401 时重新调 yudao 的「获取 RC Token」接口。

这样 **密码与 RC 账号创建都只在后端完成**，App 只拿 Token，安全且简单。

### 方案 B：App 直连 RC 登录

- yudao 登录成功后，后端返回「RC 用户名 + 临时密码」或「RC 单点登录 URL」，App 调 RC 的 `login` 拿 authToken。  
- 需要后端为每个 yudao 用户在 RC 中创建账号并分配/重置密码，或对接 RC OAuth。实现和运维成本高于方案 A，一般不优先。

**建议采用方案 A**。

---

## 三、App 端改造要点

### 3.1 配置

- 在 `src/config` 中增加 **Rocket.Chat 服务地址**（或由后端接口返回，不写死）：  
  - 例如 `ROCKET_CHAT_URL`，或从「获取 RC Token」接口的 `rocketChatUrl` 取。
- 若通过 yudao 代理 RC API，可配置 `USE_ROCKET_CHAT_PROXY: true`，BaseURL 用 yudao 的 `/admin-api`，由后端转发到 RC。

### 3.2 消息 Tab（当前「消息」页）

- **数据源切换**：  
  - 当前：`getUnreadNotifyMessageList()`（站内信/审批通知）。  
  - 接入后：**会话列表** 改为调用 Rocket.Chat REST API（见下），例如：  
    - `rooms.get` 或 `subscriptions.get`（获取当前用户的房间/订阅列表）。  
  - 建议：  
    - 保留「站内信」入口（现有列表或单独入口），与「IM 会话」并列；或  
    - 在筛选栏增加「IM」/「单聊」/「群聊」，IM 数据来自 RC，站内信仍用现有接口。

- **列表项**：  
  - 展示 RC 房间名称、最后一条消息摘要、时间、未读数（RC API 中有未读信息）。  
  - 点击进入「会话详情/聊天室」页。

### 3.3 会话详情 / 聊天室页（新建）

- **路由**：例如 `app/chat/[roomId].tsx` 或 `app/(tabs)/chat/[roomId].tsx`（按你现有路由习惯）。  
- **拉取历史**：  
  - RC 接口：`chat.getHistory` 或 `channels.history` / `groups.history`（按房间类型）。  
  - 分页：用 `oldest` / `latest` 等参数做「加载更多」。  
- **发送消息**：  
  - `chat.sendMessage` 或 `chat.postMessage`，传入 `roomId` 和 `text`。  
- **实时更新（可选）**：  
  - 使用 Rocket.Chat **Realtime API（WebSocket）** 订阅该房间的 message 事件，收到新消息时追加到列表并更新未读。  
  - 若先不做 WebSocket，可用轮询（如每 5–10 秒拉一次历史）做最小可行。

### 3.4 筛选栏（全部 / 未读 / 单聊 / 群聊）

- 现有 `filterKey`（all / unread / single / group）可继续用。  
- **全部**：展示所有 RC 房间（或再合并站内信）。  
- **未读**：仅展示 RC 中 `unread > 0` 的订阅。  
- **单聊 / 群聊**：根据 RC 房间类型（dm vs channel/group）过滤。  
- 数据仍来自 RC 的 `subscriptions.get` 等，在客户端按 `filterKey` 过滤即可。

### 3.5 右上角「+」

- 当前若为「新建会话」等，可改为：  
  - 调 RC 的 `users.list` 或 `users.autocomplete` 选人发起单聊；  
  - 或 `channels.list` 选频道加入/创建群聊。  
- 具体交互可按产品需求再细化为「发起单聊」「创建群组」等入口。

---

## 四、Rocket.Chat REST API 使用要点

- **Base URL**：`https://your-rocket-chat-server/api/v1`（或由后端返回）。  
- **鉴权**：  
  - Header：`X-Auth-Token: <authToken>`，`X-User-Id: <userId>`（RC 返回的 userId）。  
- **常用接口**（以你当前需求为主）：  

| 能力         | 接口示例（以官方文档为准）     | 说明           |
|--------------|--------------------------------|----------------|
| 登录         | `POST /api/v1/login`           | 后端调用拿 Token |
| 当前用户信息 | `GET /api/v1/me`               | 校验 Token、拿 userId |
| 订阅/房间列表 | `GET /api/v1/subscriptions.get` | 会话列表       |
| 房间历史消息 | `GET /api/v1/channels.history` 等 | 按类型选 channels/groups/dm |
| 发送消息     | `POST /api/v1/chat.sendMessage` 等 | 发文本/附件    |
| 未读         | 订阅接口中通常带未读数字段      | 用于红点/未读筛选 |

- 文档：<https://developer.rocket.chat/reference/api> 与 <https://developer.rocket.chat/docs/mobile-app>，以最新为准。

---

## 五、yudao 后端需要做的事（简要）

1. **部署或选用 Rocket.Chat 服务**  
   - 自建：<https://docs.rocket.chat/> 按官方文档部署。  
   - 或使用 Rocket.Chat Cloud，获得实例 URL。

2. **新增「获取 RC 登录态」接口**  
   - 如上 `GET/POST /system/rocket-chat/auth`。  
   - 校验 yudao Token → 在 RC 创建/匹配用户 → 调 RC login → 返回 `rocketChatUrl` + `authToken` + `userId`。

3. **（可选）代理 RC 请求**  
   - 若不想在 App 里直连 RC 域名，可在 yudao 增加一层代理，例如：  
     - `GET/POST /admin-api/system/rocket-chat/api/*` 转发到 RC 的 `/api/v1/*`，并在后端注入 RC 的 `X-Auth-Token`、`X-User-Id`。  
   - App 则只请求 yudao，RC URL 可写为相对路径或同一域名。

4. **用户同步策略**  
   - 首次用 yudao 账号进消息时在 RC 创建对应用户（username 建议用 yudao userId 或唯一标识，避免冲突）。  
   - 昵称、头像可从 yudao 用户信息同步到 RC（RC API 有更新用户信息接口）。

---

## 六、分阶段实施建议

| 阶段 | 内容 | 产出 |
|------|------|------|
| **1. 环境与后端** | 部署 RC 服务；yudao 实现「获取 RC Token」接口；可选实现 RC 用户创建/同步 | 可用的 RC 实例 + App 能拿到 authToken |
| **2. App 会话列表** | 配置 RC BaseURL/鉴权；调用 subscriptions.get；消息 Tab 展示 RC 会话列表；筛选（全部/未读/单聊/群聊） | 消息 Tab 显示 RC 会话，可点进空会话页 |
| **3. 会话详情** | 新建聊天室页；拉历史、发消息；列表与输入框 UI | 能看历史、发消息 |
| **4. 实时与体验** | WebSocket 订阅新消息；未读红点；右上角「+」发起单聊/群聊 | 实时收消息、完整 IM 流程 |
| **5. 与站内信关系** | 明确「站内信」与「IM」入口（同 Tab 不同数据源，或分 Tab/分区） | 产品清晰、用户不混淆 |

---

## 七、注意事项

- **HTTPS**：生产环境 RC 与 yudao 均使用 HTTPS。  
- **Token 安全**：RC 的 authToken 不要长期明文写在前端；通过 yudao 按需获取、短期使用即可。  
- **多端一致**：同一 yudao 账号在 Web 与 App 若都接 RC，应使用同一套「yudao 用户 ↔ RC 用户」的映射与同步逻辑。  
- **许可**：Rocket.Chat 为 MIT，商用无问题；自建或 Cloud 按需选。

按上述步骤即可在**不改变现有 yudao 登录与主流程**的前提下，把「消息」模块能力交给 Rocket.Chat 实现，并保留站内信或后续扩展能力。
