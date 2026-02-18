# Rocket.Chat 撤回消息服务端改造说明

> **已实现**：yudao-cloud 中已完成撤回记录持久化及 lastMessage 缓存更新，见 `RocketChatServiceImpl.deleteMessage`、`system_rocket_chat_recall_record` 表。

## 一、目标

贴近微信体验：撤回消息后，服务端持久化「你撤回了一条消息」的系统记录，并更新会话的 lastMessage，使：
- **消息列表**：返回会话时 lastMessage 显示「你撤回了一条消息」
- **聊天历史**：拉取历史时包含撤回占位，三分钟内带「重新编辑」，超时后仅显示「你撤回了一条消息」

## 二、现状

- 当前接口 `GET/POST /system/rocket-chat/message-delete?msgId=&roomId=` 仅执行 RC 的删除操作，返回 `boolean`
- 删除后，RC 侧该消息被移除，会话的 lastMessage 可能仍指向已删除消息或未及时更新
- 客户端目前通过**本地持久化**补充占位，进房时合并历史，作为过渡方案

## 三、服务端改造建议

### 3.1 撤回接口增强

**接口**：`POST /system/rocket-chat/message-delete`（或保持 GET，按现有实现）

**请求**：`msgId`, `roomId`

**改造要点**：
1. 调用 RC 删除消息前，先**查询并缓存**被删消息的 `msg`（文本）、`ts`、`u` 等字段（用于系统占位）
2. 执行 RC 删除
3. **在 RC 房间内发送一条系统消息**，作为撤回占位：
   - 方案 A：调用 RC 接口发送一条「伪用户消息」，内容为 `你撤回了一条消息`，附带自定义字段（如 `type: "recalled"`, `originalMsgId`, `originalMsg`, `recalledAt`）
   - 方案 B：若 RC 支持，写入房间的「系统消息」类型
   - 方案 C：在后端自有 DB 存储撤回记录（roomId, msgId, originalMsg, ts, recalledAt），历史接口合并返回

4. **更新会话 lastMessage**：
   - 通过 RC 的 `subscriptions.read` 或管理接口，将会话 lastMessage 更新为上述系统消息，或
   - 在聚合接口 `getImInit` / `subscriptions` 返回时，对 lastMessage 做覆盖：若 lastMessage 的 msgId 为已删除，则替换为 `{ msg: "你撤回了一条消息", ts, ... }`

### 3.2 历史消息接口增强

**接口**：`/system/rocket-chat/proxy` 或直接调 RC `im.history` / `groups.history` / `channels.history`

**改造要点**：
- 拉取历史后，将「撤回占位」插入到正确时间序位置
- 占位结构建议：
```json
{
  "_id": "recall_<原msgId>",
  "t": "recalled",
  "msg": "<原文，用于 3 分钟内重新编辑>",
  "ts": "<原消息时间>",
  "recalledAt": "<撤回时间 ISO8601>",
  "u": { "<原发送者>" }
}
```
- 客户端根据 `recalledAt` 与当前时间差：≤3 分钟显示「重新编辑」，>3 分钟只显示「你撤回了一条消息」

### 3.3 可选：纯后端存储

若 RC 不支持系统消息或 lastMessage 覆盖，可：
- 在 yudao 库中新增表 `im_recall_record`：`room_id`, `msg_id`, `original_msg`, `ts`, `recalled_at`, `user_id`
- 撤回时写入记录
- `getImInit` / `subscriptions` 返回时，对 lastMessage 做合并：若当前 lastMessage 对应消息已撤回，则覆盖为 `{ msg: "你撤回了一条消息", ts: recalled_at }`
- 历史接口拉取后，根据 `im_recall_record` 在对应位置插入占位消息

## 四、客户端配合

- App 端已实现**本地持久化**：撤回占位写入 AsyncStorage，进房时与历史合并
- 服务端改造完成后，客户端可逐步移除本地占位逻辑，改为完全依赖服务端返回
- 兼容策略：若接口返回中包含 `t: "recalled"` 的占位，优先使用；否则继续使用本地合并

## 五、验收标准

1. 撤回后，消息列表该会话 lastMessage 显示「你撤回了一条消息」
2. 进入聊天室，历史中包含撤回占位，时间序正确
3. 三分钟内显示「重新编辑」，超时后仅显示「你撤回了一条消息」
