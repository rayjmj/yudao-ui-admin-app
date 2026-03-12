/**
 * Rocket.Chat 实时 API（WebSocket/DDP）
 * 用于接收新消息、订阅变更等，保证消息收送及时性
 *
 * 协议参考：https://developer.rocket.chat/reference/api/realtime-api
 * 注意：DDP 已标记 deprecated，但 RC 仍支持，用于实时能力
 */
import { Platform } from 'react-native';
import type { RcMessage } from './rocketChat';

export interface RcRealtimeConfig {
  serverUrl: string;
  authToken: string;
  userId: string;
  /** RC 用户名（如 yu_1），用于打字状态等 */
  username?: string;
}

type MessageHandler = (msg: RcMessage) => void;
type SubscriptionsHandler = () => void;
type TypingHandler = (username: string, isTyping: boolean) => void;

export interface IncomingCallPayload {
  callId: number;
  roomName: string;
  mode: 'audio' | 'video';
  callerName: string;
  callerId: number;
  conversationId: string;
  isGroupCall?: boolean;
}
type IncomingCallHandler = (payload: IncomingCallPayload) => void;

let msgId = 0;
function nextId(): string {
  return String(++msgId);
}

function toWebSocketUrl(serverUrl: string): string {
  let u = serverUrl.replace(/\/$/, '');

  // Android 模拟器里 localhost/127.0.0.1 指向虚拟机自身，需要映射到宿主机 10.0.2.2 才能连到本机 Rocket.Chat
  if (Platform.OS === 'android') {
    u = u
      .replace(/^http:\/\/localhost(:\d+)?/i, 'http://10.0.2.2$1')
      .replace(/^http:\/\/127\.0\.0\.1(:\d+)?/i, 'http://10.0.2.2$1')
      .replace(/^https:\/\/localhost(:\d+)?/i, 'https://10.0.2.2$1')
      .replace(/^https:\/\/127\.0\.0\.1(:\d+)?/i, 'https://10.0.2.2$1')
      .replace(/^ws:\/\/localhost(:\d+)?/i, 'ws://10.0.2.2$1')
      .replace(/^ws:\/\/127\.0\.0\.1(:\d+)?/i, 'ws://10.0.2.2$1')
      .replace(/^wss:\/\/localhost(:\d+)?/i, 'wss://10.0.2.2$1')
      .replace(/^wss:\/\/127\.0\.0\.1(:\d+)?/i, 'wss://10.0.2.2$1');
  }

  if (u.startsWith('https://')) return u.replace('https://', 'wss://') + '/websocket';
  if (u.startsWith('http://')) return u.replace('http://', 'ws://') + '/websocket';
  return (u.startsWith('localhost') || u.startsWith('10.0.2.2') ? 'ws://' : 'wss://') + u + '/websocket';
}

/**
 * Rocket.Chat DDP WebSocket 客户端
 */
export class RocketChatRealtimeClient {
  private ws: WebSocket | null = null;
  private config: RcRealtimeConfig | null = null;
  private pendingSubs = new Map<string, { resolve: () => void }>();
  private roomHandlers = new Map<string, Set<MessageHandler>>();
  private roomSubIds = new Map<string, string>();
  private userSubId: string | null = null;
  private userNotifySubId: string | null = null;
  private subscriptionsHandler: SubscriptionsHandler | null = null;
  private typingHandlers = new Map<string, Set<TypingHandler>>();
  private typingSubIds = new Map<string, string>();
  private incomingCallHandlers = new Set<IncomingCallHandler>();
  private loginRequestId: string | null = null;
  private loginResolve: ((value: void) => void) | null = null;
  private loginReject: ((reason: unknown) => void) | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectAttempts = 0;
  private closed = false;
  private readonly RECONNECT_DELAYS = [3000, 6000, 12000, 30000];

  connect(config: RcRealtimeConfig): Promise<void> {
    this.config = config;
    this.closed = false;
    this.reconnectAttempts = 0;
    return this._connect();
  }

  private _connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.config) {
        reject(new Error('No config'));
        return;
      }
      const url = toWebSocketUrl(this.config.serverUrl);
      try {
        this.ws = new WebSocket(url);
      } catch (e) {
        reject(e);
        return;
      }
      this.ws.onopen = () => {
        this.send({ msg: 'connect', version: '1', support: ['1'] });
      };
      this.ws.onmessage = (ev) => this._handleMessage(ev.data, resolve, reject);
      this.ws.onerror = (e) => reject(e);
      this.ws.onclose = () => this._onClose();
    });
  }

  private _onClose(): void {
    this.ws = null;
    this._clearTimers();
    if (this.closed || !this.config) return;
    const delay = this.RECONNECT_DELAYS[Math.min(this.reconnectAttempts, this.RECONNECT_DELAYS.length - 1)];
    this.reconnectAttempts++;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this._connect()
        .then(() => { this.reconnectAttempts = 0; })
        .catch(() => {});
    }, delay);
  }

  private _clearTimers(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private _resubscribeAll(): void {
    this.roomSubIds.clear();
    for (const roomId of this.roomHandlers.keys()) {
      this._subRoom(roomId);
    }
    for (const [roomId, handlers] of this.typingHandlers) {
      if (handlers.size > 0) {
        const id = nextId();
        this.typingSubIds.set(roomId, id);
        this.send({
          msg: 'sub',
          id,
          name: 'stream-notify-room',
          params: [roomId + '/typing', false],
        });
        this.pendingSubs.set(id, { resolve: () => {} });
      }
    }
    if (this.subscriptionsHandler && this.config) {
      const id = nextId();
      this.userSubId = id;
      this.send({
        msg: 'sub',
        id,
        name: 'stream-notify-user',
        params: [`${this.config.userId}/subscriptions-changed`, false],
      });
      this.pendingSubs.set(id, { resolve: () => {} });
    }
  }

  private _subRoom(roomId: string): void {
    const id = nextId();
    this.roomSubIds.set(roomId, id);
    this.send({
      msg: 'sub',
      id,
      name: 'stream-room-messages',
      params: [roomId, false],
    });
    this.pendingSubs.set(id, { resolve: () => {} });
  }

  private send(obj: Record<string, unknown>): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(obj));
    }
  }

  private _handleMessage(
    raw: string,
    connectResolve?: (value: void) => void,
    connectReject?: (reason: unknown) => void
  ): void {
    let data: Record<string, unknown>;
    try {
      data = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return;
    }
    const msg = data.msg as string | undefined;

    switch (msg) {
      case 'connected':
        if (this.config) {
          const id = nextId();
          this.loginRequestId = id;
          this.loginResolve = connectResolve ?? null;
          this.loginReject = connectReject ?? null;
          this.send({
            msg: 'method',
            method: 'login',
            id,
            params: [{ resume: this.config.authToken }],
          });
        }
        break;

      case 'result': {
        const id = data.id as string | undefined;
        if (id === this.loginRequestId) {
          this.loginRequestId = null;
          const err = data.error as Record<string, unknown> | undefined;
          if (err) {
            this.loginReject?.(err);
            this.loginReject = null;
            this.loginResolve = null;
          } else {
            this.loginResolve?.();
            this.loginResolve = null;
            this.loginReject = null;
            this.pingTimer = setInterval(() => this.send({ msg: 'ping' }), 25000);
            this._resubscribeAll();
          }
        } else if (id && this.pendingSubs.has(id)) {
          this.pendingSubs.get(id)?.resolve();
          this.pendingSubs.delete(id);
        }
        break;
      }

      case 'ready':
        (data.subs as string[] | undefined)?.forEach((id) => {
          this.pendingSubs.get(id)?.resolve();
          this.pendingSubs.delete(id);
        });
        break;

      case 'ping':
        this.send({ msg: 'pong' });
        break;

      case 'changed': {
        const collection = data.collection as string | undefined;
        const fields = data.fields as Record<string, unknown> | undefined;
        const args = (fields?.args as unknown[]) ?? [];
        if (collection === 'stream-room-messages' && args.length > 0) {
          const payload = args[0] as Record<string, unknown>;
          const roomId = payload?.rid as string | undefined;
          const message = payload?.message ?? payload?.msg ?? payload;
          if (roomId && message && typeof message === 'object') {
            const m = message as Record<string, unknown>;
            const rcMsg: RcMessage = {
              _id: String(m._id ?? m.id ?? ''),
              msg: String(m.msg ?? m.message ?? ''),
              ts: String(m.ts ?? ''),
              t: m.t as string | undefined,
              u: m.u as RcMessage['u'],
              extra: m.extra as Record<string, unknown> | undefined,
            };
            this._checkIncomingCall(m, roomId!);
            this.roomHandlers.get(roomId)?.forEach((h) => h(rcMsg));
          }
        }
        if (collection === 'stream-notify-user') {
          this.subscriptionsHandler?.();
          const eventName = ((fields?.eventName ?? fields?.name) as string) ?? '';
          if (eventName.endsWith('/rooms-changed') && args.length >= 2) {
            const roomPayload = args[1] as Record<string, unknown> | undefined;
            if (roomPayload) {
              const lastMsg = roomPayload.lastMessage as Record<string, unknown> | undefined;
              const rid = roomPayload._id as string | undefined;
              if (lastMsg && rid) {
                this._checkIncomingCall(lastMsg, rid);
              }
            }
          }
        }
        break;
      }

      case 'added': {
        const collection = data.collection as string | undefined;
        const fields = data.fields as Record<string, unknown> | undefined;
        const args = (fields?.args as unknown[]) ?? [];
        if (collection === 'stream-room-messages' && args.length > 0) {
          const message = args[0] as Record<string, unknown>;
          const roomId = (message?.rid ?? message?.roomId ?? data.roomId) as string | undefined;
          if (roomId && message) {
            const rcMsg: RcMessage = {
              _id: String(message._id ?? message.id ?? ''),
              msg: String(message.msg ?? message.message ?? ''),
              ts: String(message.ts ?? ''),
              t: message.t as string | undefined,
              u: message.u as RcMessage['u'],
              extra: message.extra as Record<string, unknown> | undefined,
            };
            this._checkIncomingCall(message, roomId);
            this.roomHandlers.get(roomId)?.forEach((h) => h(rcMsg));
          }
        }
        if (collection === 'stream-notify-user') {
          this.subscriptionsHandler?.();
          const eventName = ((fields?.eventName ?? fields?.name) as string) ?? '';
          if (eventName.endsWith('/rooms-changed') && args.length >= 2) {
            const roomPayload = args[1] as Record<string, unknown> | undefined;
            if (roomPayload) {
              const lastMsg = roomPayload.lastMessage as Record<string, unknown> | undefined;
              const rid = roomPayload._id as string | undefined;
              if (lastMsg && rid) {
                this._checkIncomingCall(lastMsg, rid);
              }
            }
          }
        }
        if (collection === 'stream-notify-room' && args.length >= 2) {
          const eventName = ((fields?.eventName ?? fields?.name) as string) ?? '';
          const username = String(args[0] ?? '');
          const isTyping = !!args[1];
          const rid = eventName.replace(/\/typing$/, '');
          if (rid && username) {
            this.typingHandlers.get(rid)?.forEach((h) => h(username, isTyping));
          }
        }
        break;
      }

      case 'nosub':
        break;

      default:
        break;
    }
  }

  /** 订阅房间新消息 */
  subscribeRoom(roomId: string, onMessage: MessageHandler): () => void {
    const handlers = this.roomHandlers.get(roomId) ?? new Set();
    const isNew = handlers.size === 0;
    handlers.add(onMessage);
    this.roomHandlers.set(roomId, handlers);
    if (isNew) {
      this._subRoom(roomId);
    }
    return () => {
      handlers.delete(onMessage);
      if (handlers.size === 0) {
        this.roomHandlers.delete(roomId);
        const subId = this.roomSubIds.get(roomId);
        if (subId) {
          this.roomSubIds.delete(roomId);
          this.send({ msg: 'unsub', id: subId });
        }
      }
    };
  }

  /** 发送打字状态 */
  sendTyping(roomId: string, isTyping: boolean): void {
    const username = this.config?.username;
    if (!username) return;
    this.send({
      msg: 'method',
      method: 'stream-notify-room',
      id: nextId(),
      params: [roomId + '/typing', username, isTyping],
    });
  }

  /** 订阅房间打字状态 */
  subscribeTyping(roomId: string, onTyping: TypingHandler): () => void {
    const handlers = this.typingHandlers.get(roomId) ?? new Set();
    handlers.add(onTyping);
    this.typingHandlers.set(roomId, handlers);
    if (handlers.size === 1) {
      const id = nextId();
      this.typingSubIds.set(roomId, id);
      this.send({
        msg: 'sub',
        id,
        name: 'stream-notify-room',
        params: [roomId + '/typing', false],
      });
      this.pendingSubs.set(id, { resolve: () => {} });
    }
    return () => {
      handlers.delete(onTyping);
      if (handlers.size === 0) {
        const subId = this.typingSubIds.get(roomId);
        if (subId) {
          this.typingSubIds.delete(roomId);
          this.send({ msg: 'unsub', id: subId });
        }
      }
    };
  }

  /** 订阅会话列表变更（新消息、未读等）+ 用户级通知（全局来电检测） */
  subscribeUserSubscriptions(onChange: SubscriptionsHandler): () => void {
    this.subscriptionsHandler = onChange;
    if (!this.config) return () => {};
    const id = nextId();
    this.userSubId = id;
    this.send({
      msg: 'sub',
      id,
      name: 'stream-notify-user',
      params: [`${this.config.userId}/subscriptions-changed`, false],
    });
    this.pendingSubs.set(id, { resolve: () => {} });

    const notifyId = nextId();
    this.userNotifySubId = notifyId;
    this.send({
      msg: 'sub',
      id: notifyId,
      name: 'stream-notify-user',
      params: [`${this.config.userId}/rooms-changed`, false],
    });
    this.pendingSubs.set(notifyId, { resolve: () => {} });

    return () => {
      this.subscriptionsHandler = null;
      if (this.userSubId) {
        this.send({ msg: 'unsub', id: this.userSubId });
        this.userSubId = null;
      }
      if (this.userNotifySubId) {
        this.send({ msg: 'unsub', id: this.userNotifySubId });
        this.userNotifySubId = null;
      }
    };
  }

  /** Register a handler for incoming call signals */
  onIncomingCall(handler: IncomingCallHandler): () => void {
    this.incomingCallHandlers.add(handler);
    return () => { this.incomingCallHandlers.delete(handler); };
  }

  private _checkIncomingCall(payload: Record<string, unknown>, conversationId: string): void {
    const t = payload.t as string | undefined;
    const isGroupCall = t === 'group_call_started';
    if (t !== 'call_started' && !isGroupCall) return;
    const extra = (payload.extra ?? payload.callData) as Record<string, unknown> | undefined;
    if (!extra) return;
    const callPayload: IncomingCallPayload = {
      callId: Number(extra.callId ?? 0),
      roomName: String(extra.roomName ?? ''),
      mode: (extra.mode === 'video' ? 'video' : 'audio'),
      callerName: String(extra.callerName ?? (payload.u ? (payload.u as Record<string, unknown>).username : '') ?? ''),
      callerId: Number(extra.callerId ?? 0),
      conversationId,
      isGroupCall,
    };
    if (callPayload.callId > 0) {
      this.incomingCallHandlers.forEach((h) => h(callPayload));
    }
  }

  disconnect(): void {
    this.closed = true;
    this._clearTimers();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.config = null;
    this.roomHandlers.clear();
    this.roomSubIds.clear();
    this.userSubId = null;
    this.userNotifySubId = null;
    this.pendingSubs.clear();
    this.typingHandlers.clear();
    this.typingSubIds.clear();
    this.incomingCallHandlers.clear();
  }

  get isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }
}

let globalClient: RocketChatRealtimeClient | null = null;

export function getRcRealtimeClient(): RocketChatRealtimeClient {
  if (!globalClient) globalClient = new RocketChatRealtimeClient();
  return globalClient;
}
