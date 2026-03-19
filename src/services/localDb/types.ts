/**
 * LocalDb 类型定义：数据库行模型与统一接口
 */

// ── 数据库行模型 ──────────────────────────────────────────

export interface DbConversation {
  rid: string;
  subscription_id: string;
  type: string;
  name: string;
  fname: string | null;
  unread: number;
  user_mentions: number;
  ts: string | null;
  last_msg_json: string | null;
  updated_at: string;
}

export interface DbMessage {
  id: string;
  rid: string;
  ts: string;
  msg: string;
  msg_type: string | null;
  sender_id: string | null;
  sender_username: string | null;
  sender_name: string | null;
  edited_at: string | null;
  attachments_json: string | null;
  file_json: string | null;
  extra_json: string | null;
  status: 'normal' | 'recalled' | 'edited' | 'local_pending';
}

// ── 统一 LocalDb 接口 ────────────────────────────────────

export interface LocalDbApi {
  initDb(): Promise<void>;

  /** 批量插入/更新会话，按 rid 去重 */
  upsertConversations(rows: DbConversation[]): Promise<void>;

  /** 获取会话列表（按 updated_at DESC） */
  getConversations(limit?: number, offset?: number): Promise<DbConversation[]>;

  /** 批量插入消息，已存在的 id 跳过 */
  appendMessages(rid: string, rows: DbMessage[]): Promise<void>;

  /** 批量 upsert 消息（覆盖已有行），用于服务端合并 */
  upsertMessages(rows: DbMessage[]): Promise<void>;

  /** 按房间倒序分页获取消息 */
  getMessages(rid: string, limit: number, beforeTs?: string): Promise<DbMessage[]>;

  /** 获取某房间最新一条消息 */
  getLatestMessage(rid: string): Promise<DbMessage | null>;

  /** 标记消息为已撤回 */
  markMessageRecalled(msgId: string, placeholderText?: string): Promise<void>;

  /** 按 id 删除消息 */
  deleteMessage(msgId: string): Promise<void>;

  /** 获取某房间的消息数量 */
  getMessageCount(rid: string): Promise<number>;

  /** 获取同步元数据（如 lastSyncTs） */
  getSyncMeta(key: string): Promise<string | null>;

  /** 设置同步元数据 */
  setSyncMeta(key: string, value: string): Promise<void>;

  /** 清空所有数据（登出时调用） */
  clearAll(): Promise<void>;

  /** 关闭数据库连接 */
  close(): Promise<void>;
}
