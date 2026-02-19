/**
 * Rocket.Chat IM 服务：通过 yudao 获取 Token，直连 RC REST API
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { get, post, put } from '@/src/services/api';

const IM_ROOM_SETTINGS_OVERRIDES_KEY = 'im_room_settings_overrides';

const TOKEN_PATH = '/system/rocket-chat/token';

export interface RcTokenResult {
  authToken: string;
  userId: string;
  serverUrl: string;
}

let cachedToken: RcTokenResult | null = null;
let cacheTs = 0;
const CACHE_TTL_MS = 55 * 60 * 1000; // 55 分钟

/** 从 yudao 获取 RC 登录 Token（带短期缓存） */
export async function getRcToken(): Promise<RcTokenResult | null> {
  if (cachedToken && Date.now() - cacheTs < CACHE_TTL_MS) {
    return cachedToken;
  }
  try {
    const res = await get<{ authToken: string; userId: string; serverUrl: string }>(TOKEN_PATH);
    if (res?.authToken && res?.userId && res?.serverUrl) {
      cachedToken = { authToken: res.authToken, userId: res.userId, serverUrl: res.serverUrl.replace(/\/$/, '') };
      cacheTs = Date.now();
      return cachedToken;
    }
  } catch {
    // 未启用或网络错误
  }
  return null;
}

/** 从 init 聚合结果更新本地 Token 缓存（避免重复请求 token） */
export function updateTokenFromInit(init: ImInitResult): void {
  const t = init?.token;
  if (t?.authToken && t?.userId && t?.serverUrl) {
    cachedToken = {
      authToken: t.authToken,
      userId: t.userId,
      serverUrl: t.serverUrl.replace(/\/$/, ''),
    };
    cacheTs = Date.now();
  }
}

/** 清除缓存的 Token（登出时调用） */
export function clearRcTokenCache(): void {
  cachedToken = null;
  cacheTs = 0;
  try {
    const { getRcRealtimeClient } = require('./rocketChatRealtime');
    getRcRealtimeClient().disconnect();
  } catch {
    // 模块未加载时忽略
  }
}

/** 带 RC 鉴权头的请求 */
async function rcRequest<T>(
  serverUrl: string,
  authToken: string,
  userId: string,
  path: string,
  options: { method?: 'GET' | 'POST'; params?: Record<string, string | number>; body?: object } = {}
): Promise<T | null> {
  const { method = 'GET', params, body } = options;
  let url = `${serverUrl.replace(/\/$/, '')}/api/v1${path}`;
  if (params && Object.keys(params).length > 0) {
    const search = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => search.set(k, String(v)));
    url += (url.includes('?') ? '&' : '?') + search.toString();
  }
  const headers: Record<string, string> = {
    'X-Auth-Token': authToken,
    'X-User-Id': userId,
    'Content-Type': 'application/json',
  };
  try {
    const res = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json as T;
  } catch {
    return null;
  }
}

export interface RcSubscription {
  _id: string;
  rid: string;
  name: string;
  fname?: string; // RC friendly name（频道/用户显示名）
  t: string; // d=dm, c=channel, p=group
  unread?: number;
  userMentions?: number;
  ts?: string;
  /** RC 可能返回 msg / message 等，兼容多种字段 */
  lastMessage?: { msg?: string; message?: string; text?: string; ts?: string; [k: string]: unknown };
}

/** IM 聚合初始化响应（一次请求拿到 token、subscriptions、roomSettings、groupDisplayNames） */
export interface ImInitResult {
  token?: { authToken: string; userId: string; serverUrl: string };
  subscriptions?: RcSubscription[];
  roomSettings?: Record<string, { mute?: boolean; pin?: boolean }>;
  groupDisplayNames?: Record<string, string>;
}

/** IM 聚合初始化：一次请求减少 App 端多次调用，后端统一限流与缓存 */
export async function getImInit(): Promise<ImInitResult | null> {
  try {
    const res = await get<ImInitResult>('/system/rocket-chat/init');
    if (res && res.token) return res;
  } catch {
    // 未启用或网络错误
  }
  return null;
}

/** 获取当前用户的会话（订阅）列表（走后端代理，带 2 分钟缓存）
 * @param forceRefresh WebSocket subscriptions-changed 时传 true，跳过后端缓存，立即可见新消息
 */
export async function getSubscriptions(forceRefresh = false): Promise<RcSubscription[]> {
  try {
    const list = await get<RcSubscription[]>('/system/rocket-chat/subscriptions', forceRefresh ? { forceRefresh: 'true' } : undefined);
    if (!list || !Array.isArray(list)) return [];
    return list.filter((s) => s.rid && s.name);
  } catch {
    return [];
  }
}

/** 根据房间类型取历史消息的 API 路径 */
function getHistoryPath(roomType: string): string {
  if (roomType === 'd') return '/im.history';
  if (roomType === 'p') return '/groups.history';
  return '/channels.history';
}

export interface RcAttachment {
  title?: string;
  title_link?: string;
  image_url?: string;
  image_type?: string;
  audio_url?: string;
  audio_type?: string;
  type?: string;
  description?: string;
}

export interface RcFile {
  _id: string;
  name?: string;
  type?: string;
}

export interface RcMessage {
  _id: string;
  msg: string;
  ts: string;
  /** 消息类型：空为用户消息；room_created / room_changed_name 等为系统消息，不展示为气泡 */
  t?: string;
  u?: { _id?: string; username?: string; name?: string };
  editedAt?: string;
  attachments?: RcAttachment[];
  file?: RcFile;
}

interface HistoryRes {
  success?: boolean;
  messages?: RcMessage[];
}

/** 主流 IM 方案：指数退避重试，应对瞬时网络/限流/RC 429 */
const RETRY_DELAYS_MS = [800, 1600, 3200];

async function withRetry<T>(
  fn: () => Promise<T | null>,
  check: (r: T | null) => boolean
): Promise<T | null> {
  for (let i = 0; i <= RETRY_DELAYS_MS.length; i++) {
    const r = await fn();
    if (check(r)) return r;
    if (i < RETRY_DELAYS_MS.length) {
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS_MS[i]));
    }
  }
  return null;
}

/** 获取房间历史消息（指数退避重试，应对瞬时网络/限流）
 * @param latest 加载更早消息时传当前最旧消息的 ts，不传则拉取最新 count 条
 */
export async function getRoomHistory(
  roomId: string,
  roomType: string,
  count = 50,
  latest?: string
): Promise<RcMessage[]> {
  const token = await getRcToken();
  if (!token) return [];
  const path = getHistoryPath(roomType);
  const params: Record<string, string | number> = { roomId, count };
  if (latest) params.latest = latest;
  const res = await withRetry(
    () =>
      rcRequest<HistoryRes>(token.serverUrl, token.authToken, token.userId, path, {
        method: 'GET',
        params,
      }),
    (r) => !!(r?.messages && Array.isArray(r.messages))
  );
  if (!res?.messages || !Array.isArray(res.messages)) return [];
  return res.messages;
}

/** 获取房间最新一条消息（用于会话列表预览） */
export async function getRoomLastMessage(roomId: string, roomType: string): Promise<RcMessage | null> {
  const messages = await getRoomHistory(roomId, roomType, 1);
  return messages[0] ?? null;
}

interface SendMessageRes {
  success?: boolean;
  message?: RcMessage;
}

/** 发送文本消息（失败时自动重试一次，应对瞬时网络/限流） */
export async function sendMessage(roomId: string, text: string): Promise<RcMessage | null> {
  const token = await getRcToken();
  if (!token) return null;
  const doSend = () =>
    rcRequest<SendMessageRes>(token.serverUrl, token.authToken, token.userId, '/chat.sendMessage', {
      method: 'POST',
      body: { message: { rid: roomId, msg: text } },
    });
  let res = await doSend();
  if (!res?.message) res = await doSend();
  const msg = res?.message ?? null;
  if (msg) {
    notifyMessageSent(roomId, text, msg.ts).catch(() => {});
  }
  return msg;
}

/** 发送消息后通知后端更新 lastMessage 缓存（列表返回时立即可见） */
export async function notifyMessageSent(
  roomId: string,
  msg: string,
  ts?: string
): Promise<void> {
  try {
    const preview = msg.length > 200 ? msg.slice(0, 200) + '…' : msg;
    const params = new URLSearchParams({ roomId, msg: preview });
    if (ts) params.set('ts', ts);
    await post<void>(
      '/system/rocket-chat/notify-message-sent?' + params.toString(),
      undefined
    );
  } catch {
    // 静默忽略
  }
}

/** 撤回/删除消息（仅本人消息可撤回，走后端） */
export async function deleteMessage(msgId: string, roomId: string): Promise<boolean> {
  try {
    const q = new URLSearchParams({ msgId, roomId });
    const res = await post<boolean>(`/system/rocket-chat/message-delete?${q.toString()}`, undefined);
    return res === true;
  } catch {
    return false;
  }
}

/** 已读回执项（RC chat.getMessageReadReceipts 返回） */
export interface ReadReceiptItem {
  user?: { _id?: string; username?: string };
  readAt?: string;
}

/** 获取消息已读回执（走后端，用于私聊展示已读/未读） */
export async function getMessageReadReceipts(messageId: string): Promise<ReadReceiptItem[]> {
  try {
    const res = await get<{ receipts?: ReadReceiptItem[] }>(
      '/system/rocket-chat/message-read-receipts',
      { messageId }
    );
    return Array.isArray(res?.receipts) ? res.receipts : [];
  } catch {
    return [];
  }
}

/** 编辑消息（走后端） */
export async function updateMessage(msgId: string, roomId: string, text: string): Promise<RcMessage | null> {
  try {
    const q = new URLSearchParams({ msgId, roomId, text });
    const res = await post<RcMessage | Record<string, unknown>>(`/system/rocket-chat/message-update?${q.toString()}`, undefined);
    if (res && typeof res === 'object' && '_id' in res) return res as RcMessage;
    return null;
  } catch {
    return null;
  }
}

/** 标记房间已读 */
export async function markRoomRead(roomId: string): Promise<void> {
  const token = await getRcToken();
  if (!token) return;
  await rcRequest(token.serverUrl, token.authToken, token.userId, '/subscriptions.read', {
    method: 'POST',
    body: { rid: roomId },
  });
}

/** 离开房间（群聊/频道会真正离开，私聊仅本地隐藏） */
export async function leaveRoom(roomId: string, roomType: string): Promise<boolean> {
  const token = await getRcToken();
  if (!token) return false;
  if (roomType === 'd') return true; // 私聊无 leave API，由前端隐藏即可
  const path = roomType === 'p' ? '/groups.leave' : '/channels.leave';
  const res = await rcRequest<{ success?: boolean }>(token.serverUrl, token.authToken, token.userId, path, {
    method: 'POST',
    body: { roomId },
  });
  return res?.success === true;
}

/** 上传进度回调：(loaded, total) => void，total 可能为 0 */
export type UploadProgressCallback = (loaded: number, total: number) => void;

/**
 * 上传文件到 RC 房间（RC 8.x 两步流程）
 * Step 1: rooms.media  — 上传文件（仅存储，不创建消息）
 * Step 2: rooms.mediaConfirm — 确认上传（创建消息 + 附件）
 * @param onProgress 可选，Step 1 上传时的进度回调
 */
export async function uploadFile(
  roomId: string,
  fileUri: string,
  fileName: string,
  mimeType: string,
  description?: string,
  onProgress?: UploadProgressCallback
): Promise<RcMessage | null> {
  const token = await getRcToken();
  if (!token) return null;

  const uploadUrl = `${token.serverUrl}/api/v1/rooms.media/${roomId}`;
  const formData = new FormData();
  formData.append('file', {
    uri: fileUri,
    name: fileName,
    type: mimeType,
  } as unknown as Blob);
  if (description) formData.append('description', description);

  const doUpload = (): Promise<{ fileId?: string }> =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', uploadUrl, true);
      xhr.setRequestHeader('X-Auth-Token', token!.authToken);
      xhr.setRequestHeader('X-User-Id', token!.userId);
      if (onProgress) {
        xhr.upload.addEventListener('progress', (e) => {
          onProgress(e.loaded, e.lengthComputable ? e.total : 0);
        });
      }
      xhr.onload = () => {
        if (xhr.status < 200 || xhr.status >= 300) {
          resolve({});
          return;
        }
        try {
          const json = JSON.parse(xhr.responseText);
          const fileId = json?.file?._id;
          resolve({ fileId });
        } catch {
          resolve({});
        }
      };
      xhr.onerror = () => resolve({});
      xhr.send(formData as unknown as XMLHttpRequestBodyInit);
    });

  try {
    let { fileId } = await doUpload();
    if (!fileId) {
      const retry = await doUpload();
      fileId = retry.fileId;
    }
    if (!fileId) return null;
    const confirmUrl = `${token.serverUrl}/api/v1/rooms.mediaConfirm/${roomId}/${fileId}`;
    const confirmBody: Record<string, string> = {};
    if (description) confirmBody.msg = description;
    const confirmRes = await fetch(confirmUrl, {
      method: 'POST',
      headers: {
        'X-Auth-Token': token.authToken,
        'X-User-Id': token.userId,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(confirmBody),
    });
    if (!confirmRes.ok) return null;
    const confirmJson = await confirmRes.json();
    const msg = (confirmJson?.message as RcMessage) ?? null;
    if (msg) {
      const preview = msg.msg?.trim() || (msg.attachments?.some((a) => a.image_url) ? '[图片]' : msg.attachments?.some((a) => a.audio_url) ? '语音消息' : '[文件]');
      notifyMessageSent(roomId, preview, msg.ts).catch(() => {});
    }
    return msg;
  } catch {
    return null;
  }
}

/** 获取 RC 服务器地址（用于拼接附件 URL） */
export async function getRcServerUrl(): Promise<string> {
  const token = await getRcToken();
  return token?.serverUrl ?? '';
}

export interface CreateDmResult {
  roomId: string;
  displayName: string;
}

/** 发起私聊（通过后端自动为双方创建 RC 账号） */
export async function createDm(targetUserId: number): Promise<CreateDmResult | null> {
  try {
    const res = await post<CreateDmResult>(`/system/rocket-chat/create-dm?targetUserId=${targetUserId}`);
    if (res?.roomId) return res;
  } catch {
    // 接口失败
  }
  return null;
}

export interface CreateGroupResult {
  roomId: string;
  name: string;
}

/** 发起群聊（走后端 create-group：自动为创建者及成员创建 RC 账号并建群） */
export async function createGroup(groupName: string, memberUserIds: number[]): Promise<CreateGroupResult | null> {
  try {
    const res = await post<CreateGroupResult>('/system/rocket-chat/create-group', {
      name: groupName?.trim() || undefined,
      memberUserIds,
    });
    if (res?.roomId) return res;
  } catch {
    // 接口失败
  }
  return null;
}

/** 批量获取群组展示名（会话列表用，避免显示 g-1-xxx） */
export async function getGroupDisplayNames(roomIds: string[]): Promise<Record<string, string>> {
  if (!roomIds.length) return {};
  try {
    const res = await get<Record<string, string>>('/system/rocket-chat/group-display-names', {
      roomIds: roomIds.join(','),
    });
    return res && typeof res === 'object' ? res : {};
  } catch {
    return {};
  }
}

/** 获取群/频道成员列表（p=groups.members，c=channels.members，不传则后端自动尝试） */
export async function getGroupMembers(
  roomId: string,
  roomType?: 'p' | 'c'
): Promise<Record<string, unknown> | null> {
  try {
    const params: Record<string, string> = { roomId };
    if (roomType) params.roomType = roomType;
    const res = await get<Record<string, unknown>>('/system/rocket-chat/group-members', params);
    return res && typeof res === 'object' ? res : null;
  } catch {
    return null;
  }
}

/** 群组信息（含创建者 RC userId，用于判断是否可解散群聊） */
export interface GroupInfo {
  createdByUserId?: string;
}

/** 获取群组信息（含创建者），后端需调用 RC groups.info 并返回 u._id */
export async function getGroupInfo(roomId: string): Promise<GroupInfo | null> {
  try {
    const res = await get<{ createdByUserId?: string }>('/system/rocket-chat/group-info', { roomId });
    if (res && typeof res === 'object' && res.createdByUserId) {
      return { createdByUserId: res.createdByUserId };
    }
    return null;
  } catch {
    return null;
  }
}

/** 修改群名称（展示名） */
export async function renameGroup(roomId: string, name: string): Promise<boolean> {
  try {
    const res = await post<boolean>(
      `/system/rocket-chat/group-rename?roomId=${encodeURIComponent(roomId)}&name=${encodeURIComponent(name)}`
    );
    return res === true;
  } catch {
    return false;
  }
}

/** 解散群聊 */
export async function deleteGroup(roomId: string): Promise<boolean> {
  try {
    const res = await post<boolean>(`/system/rocket-chat/group-delete?roomId=${encodeURIComponent(roomId)}`);
    return res === true;
  } catch {
    return false;
  }
}

/** 邀请用户加入群聊 */
export async function inviteToGroup(roomId: string, memberUserIds: number[]): Promise<boolean> {
  try {
    const res = await post<boolean>('/system/rocket-chat/group-invite', { roomId, memberUserIds });
    return res === true;
  } catch {
    return false;
  }
}

/** 当前用户在某群/房间内的设置（与后端 RocketChatGroupUserSettingsRespVO 一致） */
export interface GroupUserSettings {
  mute: boolean;
  pin: boolean;
  remind?: boolean;
  saveToContacts: boolean;
  remark: string;
  myNickname: string;
}

/** 保存群/房间用户设置时的请求体（与后端 SaveReqVO 一致） */
export interface GroupUserSettingsSave {
  mute?: boolean;
  pin?: boolean;
  remind?: boolean;
  saveToContacts?: boolean;
  remark?: string;
  myNickname?: string;
}

/** 获取当前用户在某群内的设置（免打扰、置顶、保存到通讯录、备注、本群昵称） */
export async function getGroupUserSettings(roomId: string): Promise<GroupUserSettings | null> {
  try {
    const res = await get<GroupUserSettings>('/system/rocket-chat/group-user-settings', { roomId });
    if (res && typeof res === 'object') return res;
  } catch {
    // 接口未实现或网络错误
  }
  return null;
}

/** 保存当前用户在某群/房间内的设置（置顶、免打扰、提醒等，持久化） */
export async function saveGroupUserSettings(roomId: string, data: GroupUserSettingsSave): Promise<boolean> {
  try {
    const res = await put<boolean>(
      `/system/rocket-chat/group-user-settings?roomId=${encodeURIComponent(roomId)}`,
      data
    );
    return res === true;
  } catch {
    return false;
  }
}

/** 批量获取当前用户在多个房间的设置（置顶、免打扰），用于消息列表排序与免打扰图标 */
export async function getBatchUserSettings(
  roomIds: string[]
): Promise<Record<string, { mute?: boolean; pin?: boolean; remind?: boolean }>> {
  if (!roomIds?.length) return {};
  try {
    const res = await get<Record<string, GroupUserSettings>>('/system/rocket-chat/user-room-settings-batch', {
      roomIds: roomIds.join(','),
    });
    if (res && typeof res === 'object') return res;
  } catch {
    // 接口未实现或网络错误
  }
  return {};
}

/** 本地覆盖：用户刚保存的置顶/免打扰，消息列表优先用此排序与展示，不依赖批量接口 */
export async function getRoomSettingsOverrides(): Promise<Record<string, { pin?: boolean; mute?: boolean }>> {
  try {
    const raw = await AsyncStorage.getItem(IM_ROOM_SETTINGS_OVERRIDES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, { pin?: boolean; mute?: boolean }>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

/** 保存某房间的置顶/免打扰到本地，列表刷新时会合并到 roomSettingsMap，置顶立即生效 */
export async function saveRoomSettingsOverride(
  roomId: string,
  settings: { pin?: boolean; mute?: boolean }
): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(IM_ROOM_SETTINGS_OVERRIDES_KEY);
    const overrides: Record<string, { pin?: boolean; mute?: boolean }> = raw
      ? (JSON.parse(raw) as Record<string, { pin?: boolean; mute?: boolean }>) || {}
      : {};
    overrides[String(roomId)] = { ...overrides[String(roomId)], ...settings };
    await AsyncStorage.setItem(IM_ROOM_SETTINGS_OVERRIDES_KEY, JSON.stringify(overrides));
  } catch {
    // 忽略
  }
}

/** 获取群公告（后端未实现时返回 null） */
export async function getGroupAnnouncement(roomId: string): Promise<string | null> {
  try {
    const res = await get<{ announcement?: string }>('/system/rocket-chat/group-announcement', { roomId });
    if (res && typeof res === 'object' && res.announcement != null) return res.announcement;
  } catch {
    // 接口未实现或网络错误
  }
  return null;
}

/** 设置群公告（后端未实现时返回 false） */
export async function setGroupAnnouncement(roomId: string, announcement: string): Promise<boolean> {
  try {
    const res = await put<boolean>(
      `/system/rocket-chat/group-announcement?roomId=${encodeURIComponent(roomId)}`,
      { announcement }
    );
    return res === true;
  } catch {
    return false;
  }
}

/**
 * IM 离线推送说明：
 * 采用 RC Push Gateway 方案，由 Rocket.Chat 服务端自动通过 Push Gateway 发送离线推送（APNs + FCM）。
 * App 端无需向 RC 注册设备 push token。
 * 只需在 RC 管理后台：Administration > Push 开启 Gateway 并注册 cloud.rocket.chat 工作区。
 *
 * 审批/站内信推送继续走现有通道（Expo Push iOS / 阿里云 Android），两条通道完全独立。
 */
