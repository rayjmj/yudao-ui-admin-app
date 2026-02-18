# Rocket.Chat 接入方案（方案 A：REST API 接入 + 后端代理鉴权）

基于当前 **yudao 后端** 与 **yudao-ui-admin-app**，采用「Rocket.Chat 作为 IM 服务端，通过 REST API 接入；yudao 负责账号打通与 Token 代理」的架构。

---

## 一、架构总览

```
┌─────────────────┐     ┌──────────────────────┐     ┌─────────────────────┐
│  yudao-ui-      │     │  yudao 后端           │     │  Rocket.Chat        │
│  admin-app      │────▶│  (Java/Spring)       │────▶│  Server             │
│  (Expo/RN)      │     │  - 登录/刷新 token   │     │  - 用户/房间/消息   │
│                 │     │  - RC 账号绑定/代理   │     │  - REST + WebSocket │
└─────────────────┘     └──────────────────────┘     └─────────────────────┘
        │                            │
        │ 可选：App 直连 RC           │ 管理端创建/同步 RC 用户
        │ (持 RC Token)              │
        └────────────────────────────┘
```

- **Rocket.Chat**：独立部署，提供 IM 能力（用户、频道、私聊、消息、实时）。
- **yudao 后端**：现有登录不变；增加「RC 账号绑定 / 获取 RC 登录 Token」接口，供 App 拿 RC 身份调 RC API。
- **App**：消息 Tab 改为「会话列表 + 聊天室」；先通过 yudao 拿到 RC Token，再调 Rocket.Chat REST API（或经 yudao 代理）。

---

## 二、认证与账号打通

目标：**一次登录 yudao，App 自动具备 Rocket.Chat 身份，无需用户再登 RC。**

### 2.1 推荐流程（后端代理 Token）

1. 用户在 App 完成 **yudao 登录**（账号密码 / 手机验证码），拿到 `accessToken`（及 refreshToken）。
2. App 进入「消息」或首次拉会话时，请求 **yudao 新接口**，例如：  
   `GET /admin-api/system/rocket-chat/token`  
   请求头带 yudao `Authorization: Bearer <accessToken>`。
3. yudao 后端：
   - 校验 yudao token，得到当前用户（userId / username / 昵称等）；
   - 若该用户尚未绑定 RC：调用 Rocket.Chat API 在 RC 侧创建用户（或拉取已有），并建立「yudao 用户 ↔ RC 用户」映射并落库；
   - 使用 RC 的 [login 接口](https://developer.rocket.chat/reference/api/rest-api/endpoints/authentication-endpoints/login) 或 REST API 的「用户 + 密码 / 临时密码」拿到 RC 的 `authToken`、`userId`；
   - 将 `authToken`（及可选 `userId`）返回给 App（可设短期有效，如 2 小时，由后端控制）。
4. App 将拿到的 **RC authToken** 存于内存（或短期安全存储），后续请求 Rocket.Chat REST API 时在 Header 中携带：  
   `X-Auth-Token: <authToken>`、`X-User-Id: <rcUserId>`。

说明：RC 侧用户可由 yudao 用「同一手机号/邮箱或唯一业务 ID」创建并保存密码（或一次性密码），仅后端持有，用于换 Token，不暴露给 App。

### 2.2 可选：App 直连 RC（仍由 yudao 发 Token）

- 若不想经 yudao 代理每条消息，可 **仅用 yudao 换 RC Token**，App 拿到 Token 后 **直连 Rocket.Chat 服务器** 调 REST API 与 WebSocket。
- 配置：App 需配置 `ROCKET_CHAT_SERVER_URL`（如 `https://chat.yourcompany.com`），与 yudao 的 `API_BASE_URL` 分离。

---

## 三、后端（yudao）需新增内容

### 3.1 配置

- **Rocket.Chat 服务地址**：如 `ROCKETCHAT_SERVER_URL=https://chat.xxx.com`
- **RC 管理员账号**（或 Service Account）：用于在后端调用 RC Admin/API 创建用户、拉取用户信息等。
- （可选）**RC 与 yudao 用户映射表**：如 `sys_rocket_chat_user`（yudao_user_id, rc_user_id, rc_username, created_time）。

### 3.2 建议提供的接口

| 接口 | 方法 | 说明 |
|------|------|------|
| 获取 RC Token | `GET /admin-api/system/rocket-chat/token` | 鉴权：yudao accessToken；返回 `{ authToken, userId, serverUrl }`，供 App 调 RC 用。 |
| （可选）代理 RC 请求 | `POST /admin-api/system/rocket-chat/proxy` | Body: `{ path, method, body }`，后端带 RC Token 转发到 RC，用于不想在 App 暴露 RC 地址时。 |

**获取 RC Token 接口逻辑简述**：

1. 从请求头取 yudao token，校验并解析出当前用户。
2. 查映射表是否存在该用户的 `rc_user_id`。
3. 若无：调 RC API 创建用户（username 可用 yudao userId 或唯一标识），写映射表；并设定 RC 侧密码（仅后端保存）。
4. 用该 RC 用户 + 密码调 RC login，拿到 `authToken`、`userId`。
5. 返回给 App：`{ authToken, userId, serverUrl: 配置的 RC 地址 }`。

（若采用「App 直连 RC」，则 serverUrl 直接给 App 使用；若采用「全部经 yudao 代理」，则可不返回 serverUrl，由后端代理所有 RC 请求。）

---

## 四、App 端（yudao-ui-admin-app）改造

### 4.1 配置

- 在 `src/config` 中增加 **Rocket.Chat 相关配置**（可与 yudao 接口返回的 `serverUrl` 合并使用）：
  - `ROCKET_CHAT_SERVER_URL`：RC 服务根地址（若后端返回则优先用返回的）。
  - 若仅用后端代理，可不暴露 RC 地址，只保留「获取 RC Token」的 yudao 接口地址。

### 4.2 新建服务层

- **`src/services/rocketChat.ts`**（或 `src/services/im/rocketChat.ts`）：
  - `getRcToken()`：调 yudao `GET /admin-api/system/rocket-chat/token`，返回 `{ authToken, userId, serverUrl }`。
  - `rcRequest(path, method, body)`：带 `X-Auth-Token`、`X-User-Id` 调 RC REST API（或封装成 getRooms、getRoomHistory、sendMessage 等）。
  - Token 存于内存或短期 AsyncStorage；可在 App 启动或进入消息 Tab 时调用 `getRcToken()` 刷新。

### 4.3 消息 Tab 改造（沿用现有 UI 风格）

- **当前**：消息 Tab 使用 `getUnreadNotifyMessageList`（站内通知），列表为「通知」维度。
- **改造后**：
  - **保留**：顶部标题「消息」、搜索框、筛选栏（全部 / 未读 / @我 / 单聊 / 群聊）的 UI 与交互。
  - **数据源切换**：
    - 先调 `getRcToken()` 拿到 RC 身份；
    - 使用 Rocket.Chat [订阅/房间列表接口](https://developer.rocket.chat/reference/api/rest-api/endpoints/rooms)（如 `rooms.get` 或 `subscriptions.get`）拉取「会话列表」；
    - 按「全部 / 单聊 / 群聊」等用现有筛选逻辑过滤；未读、@我 用 RC 返回的未读与 mention 字段。
  - 列表项展示：会话名称、最后一条消息摘要、时间、未读数（与现有样式统一）。
  - 点击某项进入「聊天室」页（新建路由，如 `/chat/[roomId]` 或 `/im/room/[roomId]`）。

### 4.4 聊天室页（新建）

- **路由**：如 `app/chat/[roomId].tsx`（或放在 `app/im/` 下），需在根 Stack 注册。
- **能力**：
  - 拉取该房间历史消息：Rocket.Chat [chat.history](https://developer.rocket.chat/reference/api/rest-api/endpoints/chat/chat-endpoints/history) 或 rooms 相关 history 接口；
  - 展示消息列表（气泡、时间、发送者）；
  - 底部输入框 + 发送：调 RC [chat.sendMessage](https://developer.rocket.chat/reference/api/rest-api/endpoints/chat/chat-endpoints/send-message)；
  - （可选）上拉加载更多历史。
- **实时**：见下节。

### 4.5 实时消息（方案 A 下可选）

- Rocket.Chat 支持 **WebSocket**（DDP/Realtime API），可收「新消息」等事件。
- 方案 A 下可 **分阶段**：
  - **一期**：仅用 REST API，消息列表进入时拉一次历史，发送后刷新列表或就地追加；可加「下拉刷新」或短轮询。
  - **二期**：在 App 内建 WebSocket 连接（或使用官方/社区 RC React Native SDK 若与 Expo 兼容），连接时带 RC `authToken`，订阅当前房间消息流，实现实时收消息。

---

## 五、Rocket.Chat 服务部署（简要）

- **自建**：按 [官方文档](https://docs.rocket.chat/) 在自有服务器部署（Docker 推荐），保证与 yudao、App 网络互通（HTTPS）。
- **Rocket.Chat Cloud**：使用托管版，减少运维；需在管理后台配置域名与权限。
- 部署后需在 RC 管理后台创建 Admin（或 Service 账号），供 yudao 后端调用 API 创建/管理用户。

---

## 六、分阶段实施建议

| 阶段 | 内容 | 产出 |
|------|------|------|
| **1. 后端基础** | yudao 配置 RC 地址与管理员；实现「获取 RC Token」接口；实现 RC 用户创建与映射 | App 能拿到 RC authToken |
| **2. App 对接** | 配置 + `getRcToken()`；封装 RC REST 调用（rooms 列表、room 信息） | 消息 Tab 可展示 RC 会话列表（可先写死一个房间测通） |
| **3. 消息 Tab 改造** | 数据源改为 RC 会话列表；筛选/未读与现有 UI 联动 | 消息 Tab 展示真实 RC 会话 |
| **4. 聊天室页** | 新建聊天路由；历史消息 + 发送消息 | 可进入会话并收发消息 |
| **5. 实时与体验** | WebSocket 或轮询；未读红点、通知栏等 | 接近完整 IM 体验 |

---

## 七、与现有「站内信」的关系

- **站内信**（notify）：现有 `getUnreadNotifyMessageList` 等仍可保留，用于「审批/系统类通知」。
- **IM 消息**：由 Rocket.Chat 提供，用于「同事间聊天、群聊」。
- 产品上可：
  - 消息 Tab 只做 RC 会话（推荐），或
  - 消息 Tab 顶部保留「通知」入口跳现有站内信，下方为 RC 会话列表。

---

## 八、参考链接

- [Rocket.Chat REST API](https://developer.rocket.chat/reference/api/rest-api/endpoints)
- [Rocket.Chat Authentication](https://developer.rocket.chat/reference/api/rest-api/endpoints/authentication-endpoints/login)
- [Rocket.Chat React Native（参考，非 Expo 可直接用）](https://github.com/RocketChat/Rocket.Chat.ReactNative)

以上为按 **方案 A（REST API 接入 + yudao 后端鉴权与账号打通）** 的完整设计，可直接作为开发与排期依据。

---

## 九、已实现内容与配置说明（可上线标准）

### 9.1 后端（yudao-cloud）

- **配置**：`yudao-module-system-server/src/main/resources/application.yaml` 中增加：
  ```yaml
  yudao:
    rocket-chat:
      enabled: true
      server-url: 'https://chat.yourcompany.com'   # RC 服务根地址，勿以 / 结尾
      admin-username: 'admin'
      admin-password: 'your-admin-password'
      user-password-secret: 'yudao-rc-secret'     # 可选，用于派生 RC 用户密码
  ```
- **数据库**：执行 `sql/mysql/system_rocket_chat_user.sql` 创建映射表。
- **接口**：
  - `GET /admin-api/system/rocket-chat/token`：获取当前用户 RC Token（未绑定则自动创建 RC 用户）。
  - `POST /admin-api/system/rocket-chat/proxy`：Body `{ path, method, params }`，代理请求 RC API（Web 端免 CORS）。

### 9.2 App 端（yudao-ui-admin-app）

- **服务层**：`src/services/im/rocketChat.ts`（getRcToken、getSubscriptions、getRoomHistory、sendMessage、getOrCreateDmRoom）。
- **消息 Tab**：数据源改为 RC 会话列表；顶部保留「通知」入口跳站内信；筛选全部/未读/单聊/群聊。
- **聊天室**：`app/im/room/[roomId].tsx`，历史消息 + 发送；路由 `/im/room/:roomId`。
- **通讯录发消息**：人员详情页「发消息」改为打开 IM 单聊（RC 用户名约定 `yu_` + 芋道用户 ID）。
- **登出**：`_layout.tsx` 中通过 `subscribeAuth` 统一监听登出，自动清除 RC Token 缓存。

### 9.3 Web 端（yudao-ui-admin-vue3）

- **API**：`src/api/system/rocketChat/index.ts`（getRocketChatToken、rocketChatProxy）。
- **IM 页**：`src/views/im/index.vue`，左侧会话列表（经 proxy 调 RC subscriptions.get）、右侧聊天（history + sendMessage 经 proxy）；路由 `/im`，侧栏菜单「即时通讯」。

### 9.4 IM 离线推送（RC Push Gateway 方案）

**推送架构（两条独立通道，互不干扰）：**

| 通道 | 消息来源 | 推送方式 | App 端操作 |
|------|----------|----------|-----------|
| 审批/站内信 | yudao 后端 | iOS: Expo Push / Android: 阿里云推送 | App 上报 Expo/阿里云 Token 给 yudao 后端 |
| IM 聊天消息 | Rocket.Chat 服务端 | RC Push Gateway → APNs + FCM | **App 无需额外操作**，RC 服务端自动发送 |

**RC Push Gateway 配置步骤：**

1. 进入 RC 管理后台 → Administration → Push Notifications
2. 启用 Gateway，注册 [cloud.rocket.chat](https://cloud.rocket.chat/) 工作区（免费版 10,000 推送/月）
3. 确认 "Gateway" 选项已开启，RC 会自动通过 Gateway 发送 APNs（iOS）和 FCM（Android）推送
4. **无需在 RC 中配置 APNs 证书或 FCM 密钥**（Gateway 代理处理）

**通知点击跳转：**

- App 通过 `notificationSetup.ts` 中的 `isRcPushData()` 判断通知来源：
  - RC Push Gateway 推送 → 解析 `ejson`/`rid` 字段 → 跳转 `/im/room/[roomId]` 聊天室
  - yudao 后端推送 → 解析 `processInstanceId` → 跳转 `/approval/[id]` 审批详情

### 9.5 上线前检查

1. 后端：`yudao.rocket-chat.enabled=true`，并正确配置 server-url、admin 账号；执行映射表 SQL。
2. Rocket.Chat 服务：HTTPS、与后端/App/Web 网络互通；管理员账号可调用 users.create、login。
3. IM 离线推送：在 RC 管理后台 → Push Notifications → 开启 Gateway，注册 cloud.rocket.chat 工作区。
4. Web：通过后端 proxy 访问 RC，无需在 RC 侧配置 CORS。
5. 推送测试：确认 IM 消息在 App 后台时能收到通知，点击跳转至对应聊天室。
