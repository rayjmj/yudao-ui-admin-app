# App 账号绑定与持久化清单（含 IM 全部）

本文档列出所有需要绑定当前账号并持久化保存的数据：**已持久化到服务端**、**仅本地缓存/临时**、以及 **本次新增服务端持久化** 的项。

---

## 一、已绑定账号且持久化到服务端

| 数据 | 存储位置 | 说明 |
|------|----------|------|
| **登录态** | 后端 `saveAuth` / 本地 AsyncStorage 恢复 | accessToken、refreshToken、tenantId、userId；登出清空 |
| **用户资料** | 后端 `getUserProfile`，本地 `@yudao_app_user_profile` 缓存 | 侧栏头像/昵称；登出清空 |
| **推送 Token** | 后端 `POST /system/push-token/save` | iOS Expo / Android 阿里云 DeviceId，按账号上报 |
| **IM 不显示会话** | 后端 `GET/PUT /system/rocket-chat/hidden-rooms` | 隐藏/删除的会话列表，保证 iOS/Android 一致 |
| **IM 房间设置** | 后端 `GET/PUT /system/rocket-chat/group-user-settings`、`user-room-settings-batch` | 置顶、免打扰、备注、本群昵称等，getImInit 已带 roomSettings |
| **IM 草稿** | 后端 `GET/PUT /system/rocket-chat/drafts`（本次新增） | 各房间/新会话未发送文案，换设备可见 |
| **IM 撤回占位** | 后端 `GET/PUT /system/rocket-chat/recall-placeholders`（本次新增） | 「你撤回了一条消息」等占位，换设备一致 |

---

## 二、本地缓存（按账号从服务端拉取，登出清空）

以下为**加速/离线体验**的本地缓存，数据源均为服务端，不单独“备份到服务端”：

| 数据 | 本地 Key / 模块 | 说明 |
|------|-----------------|------|
| **会话列表** | `im_cache_list` | 来自 getImInit / getSubscriptions，TTL 5 分钟 |
| **最后一条消息** | `im_cache_last_msg` | 列表预览，同上 |
| **房间设置（批量）** | `im_cache_room_settings` | 来自 getBatchUserSettings / init |
| **群展示名** | `im_cache_group_names` | 来自 getGroupDisplayNames / init |
| **群头像** | `im_cache_group_avatars` | 懒加载结果缓存 |
| **单房历史消息** | `im_cache_room_${roomId}_${roomType}` | 预取/进入聊天时写入，TTL 30 分钟 |
| **RC Token** | 内存 + 后端 `/system/rocket-chat/token` 或 init | 不落盘，登出清空 |

登出时 `clearImCache()` 会清理上述 IM 缓存。

---

## 三、仅本地、不跨设备同步（设计如此）

| 数据 | 本地 Key | 说明 |
|------|----------|------|
| **房间设置覆盖** | `im_room_settings_overrides` | 刚保存的置顶/免打扰，列表未刷新前的乐观展示；真实数据在服务端 group-user-settings |
| **刚发送乐观更新** | `im_recent_sent` | 发消息后列表立即展示，等列表接口返回后即被覆盖，短生命周期 |
| **离线发送队列** | `im_send_queue` | 当前设备断网时的待发消息，联网后在本机重发；换设备无此队列 |

---

## 四、IM 相关全部内容小结

- **持久化到服务端（按账号）**：隐藏会话、草稿、撤回占位、房间设置（置顶/免打扰等）。
- **本地缓存（数据源在服务端）**：会话列表、最后一条、房间设置、群名、群头像、单房历史。
- **仅本地临时**：房间设置覆盖、最近发送、发送队列。

实现完成后，换设备/换系统重新登录，同一账号下：会话列表、隐藏列表、草稿、撤回占位、房间设置等均与后端一致。
