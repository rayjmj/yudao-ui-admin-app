/**
 * LocalDbModule — 鸿蒙 RDB Store 实现 IM 本地数据库
 *
 * 提供 conversations / messages 两张表，接口与 JS 侧 LocalDbApi 一一对应。
 * 使用 @ohos.data.relationalStore 实现事务、索引、分页查询。
 */
import { AnyThreadTurboModule } from '@rnoh/react-native-openharmony/ts';
import type { AnyThreadTurboModuleContext } from '@rnoh/react-native-openharmony/ts';
import relationalStore from '@ohos.data.relationalStore';

const TAG = '[LocalDbModule]';
const DB_NAME = 'im.db';
const SCHEMA_VERSION = 2;

// ── 表结构 SQL ──────────────────────────────────────────

const SQL_CREATE_CONVERSATIONS = `
CREATE TABLE IF NOT EXISTS conversations (
  rid              TEXT PRIMARY KEY,
  subscription_id  TEXT NOT NULL,
  type             TEXT NOT NULL DEFAULT 'd',
  name             TEXT NOT NULL DEFAULT '',
  fname            TEXT,
  unread           INTEGER NOT NULL DEFAULT 0,
  user_mentions    INTEGER NOT NULL DEFAULT 0,
  ts               TEXT,
  last_msg_json    TEXT,
  updated_at       TEXT NOT NULL DEFAULT ''
)`;

const SQL_CREATE_MESSAGES = `
CREATE TABLE IF NOT EXISTS messages (
  id               TEXT PRIMARY KEY,
  rid              TEXT NOT NULL,
  ts               TEXT NOT NULL,
  msg              TEXT NOT NULL DEFAULT '',
  msg_type         TEXT,
  sender_id        TEXT,
  sender_username  TEXT,
  sender_name      TEXT,
  edited_at        TEXT,
  attachments_json TEXT,
  file_json        TEXT,
  extra_json       TEXT,
  status           TEXT NOT NULL DEFAULT 'normal'
)`;

const SQL_INDEXES: string[] = [
  'CREATE INDEX IF NOT EXISTS idx_conversations_updated ON conversations (updated_at DESC)',
  'CREATE INDEX IF NOT EXISTS idx_messages_rid_ts ON messages (rid, ts DESC)',
  'CREATE INDEX IF NOT EXISTS idx_messages_rid_status ON messages (rid, status)',
];

const SQL_CREATE_SYNC_META = `
CREATE TABLE IF NOT EXISTS sync_meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
)`;

// ── RDB Store 配置 ──────────────────────────────────────

const STORE_CONFIG: relationalStore.StoreConfig = {
  name: DB_NAME,
  securityLevel: relationalStore.SecurityLevel.S1,
};

export class LocalDbModule extends AnyThreadTurboModule {
  static readonly NAME = 'LocalDbModule';

  private rdbStore: relationalStore.RdbStore | null = null;
  private initPromise: Promise<void> | null = null;

  constructor(ctx: AnyThreadTurboModuleContext) {
    super(ctx);
  }

  // ── 内部辅助 ────────────────────────────────────────

  private async getStore(): Promise<relationalStore.RdbStore> {
    if (this.rdbStore) return this.rdbStore;
    if (!this.initPromise) {
      this.initPromise = this.doInit();
    }
    await this.initPromise;
    return this.rdbStore!;
  }

  private async doInit(): Promise<void> {
    try {
      const ctx = this.ctx.uiAbilityContext;
      this.rdbStore = await relationalStore.getRdbStore(ctx, STORE_CONFIG);
      await this.runMigrations();
      console.info(TAG, 'RDB Store initialized');
    } catch (e) {
      console.error(TAG, 'doInit failed:', e);
      this.initPromise = null;
      throw (e instanceof Error) ? e : new Error(String(e));
    }
  }

  private async runMigrations(): Promise<void> {
    const store = this.rdbStore!;
    const currentVersion = store.version;

    if (currentVersion < 1) {
      await store.executeSql(SQL_CREATE_CONVERSATIONS);
      await store.executeSql(SQL_CREATE_MESSAGES);
      for (const sql of SQL_INDEXES) {
        await store.executeSql(sql);
      }
    }
    if (currentVersion < 2) {
      await store.executeSql(SQL_CREATE_SYNC_META);
    }
    if (currentVersion < SCHEMA_VERSION) {
      store.version = SCHEMA_VERSION;
    }
  }

  // ── 公开 API（与 JS 侧 LocalDbApi 一一对应） ──────────

  /**
   * 初始化数据库
   */
  public async initDb(): Promise<void> {
    await this.getStore();
  }

  /**
   * 批量 upsert 会话
   * @param rowsJson - JSON 字符串，DbConversation[] 格式
   */
  public async upsertConversations(rowsJson: string): Promise<void> {
    const store = await this.getStore();
    const rows: DbConversationRow[] = JSON.parse(rowsJson);
    if (rows.length === 0) return;

    await store.beginTransaction();
    try {
      for (const r of rows) {
        const sql = `INSERT INTO conversations (rid, subscription_id, type, name, fname, unread, user_mentions, ts, last_msg_json, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(rid) DO UPDATE SET
            subscription_id = excluded.subscription_id,
            type            = excluded.type,
            name            = excluded.name,
            fname           = excluded.fname,
            unread          = excluded.unread,
            user_mentions   = excluded.user_mentions,
            ts              = excluded.ts,
            last_msg_json   = excluded.last_msg_json,
            updated_at      = excluded.updated_at`;
        await store.executeSql(sql, [
          r.rid, r.subscription_id, r.type, r.name,
          r.fname ?? null, r.unread, r.user_mentions,
          r.ts ?? null, r.last_msg_json ?? null, r.updated_at,
        ]);
      }
      await store.commit();
    } catch (e) {
      await store.rollBack();
      console.error(TAG, 'upsertConversations failed:', e);
      throw (e instanceof Error) ? e : new Error(String(e));
    }
  }

  /**
   * 获取会话列表（按 updated_at DESC）
   * @returns JSON 字符串，DbConversation[] 格式
   */
  public async getConversations(limit: number, offset: number): Promise<string> {
    const store = await this.getStore();
    const predicates = new relationalStore.RdbPredicates('conversations');
    predicates.orderByDesc('updated_at');
    predicates.limitAs(limit > 0 ? limit : 200);
    predicates.offsetAs(offset >= 0 ? offset : 0);

    const resultSet = await store.query(predicates);
    const results: DbConversationRow[] = [];
    try {
      while (resultSet.goToNextRow()) {
        results.push(this.readConversationRow(resultSet));
      }
    } finally {
      resultSet.close();
    }
    return JSON.stringify(results);
  }

  /**
   * 批量追加消息（INSERT OR IGNORE）
   * @param rid - 房间 ID
   * @param rowsJson - JSON 字符串，DbMessage[] 格式
   */
  public async appendMessages(rid: string, rowsJson: string): Promise<void> {
    const store = await this.getStore();
    const rows: DbMessageRow[] = JSON.parse(rowsJson);
    if (rows.length === 0) return;

    await store.beginTransaction();
    try {
      for (const r of rows) {
        const sql = `INSERT OR IGNORE INTO messages
          (id, rid, ts, msg, msg_type, sender_id, sender_username, sender_name, edited_at, attachments_json, file_json, extra_json, status)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
        await store.executeSql(sql, [
          r.id, rid, r.ts, r.msg,
          r.msg_type ?? null, r.sender_id ?? null,
          r.sender_username ?? null, r.sender_name ?? null,
          r.edited_at ?? null, r.attachments_json ?? null,
          r.file_json ?? null, r.extra_json ?? null, r.status,
        ]);
      }
      await store.commit();
    } catch (e) {
      await store.rollBack();
      console.error(TAG, 'appendMessages failed:', e);
      throw (e instanceof Error) ? e : new Error(String(e));
    }
  }

  /**
   * 批量 upsert 消息（覆盖已有）
   * @param rowsJson - JSON 字符串，DbMessage[] 格式
   */
  public async upsertMessages(rowsJson: string): Promise<void> {
    const store = await this.getStore();
    const rows: DbMessageRow[] = JSON.parse(rowsJson);
    if (rows.length === 0) return;

    await store.beginTransaction();
    try {
      for (const r of rows) {
        const sql = `INSERT INTO messages
          (id, rid, ts, msg, msg_type, sender_id, sender_username, sender_name, edited_at, attachments_json, file_json, extra_json, status)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            rid              = excluded.rid,
            ts               = excluded.ts,
            msg              = excluded.msg,
            msg_type         = excluded.msg_type,
            sender_id        = excluded.sender_id,
            sender_username  = excluded.sender_username,
            sender_name      = excluded.sender_name,
            edited_at        = excluded.edited_at,
            attachments_json = excluded.attachments_json,
            file_json        = excluded.file_json,
            extra_json       = excluded.extra_json,
            status           = excluded.status`;
        await store.executeSql(sql, [
          r.id, r.rid, r.ts, r.msg,
          r.msg_type ?? null, r.sender_id ?? null,
          r.sender_username ?? null, r.sender_name ?? null,
          r.edited_at ?? null, r.attachments_json ?? null,
          r.file_json ?? null, r.extra_json ?? null, r.status,
        ]);
      }
      await store.commit();
    } catch (e) {
      await store.rollBack();
      console.error(TAG, 'upsertMessages failed:', e);
      throw (e instanceof Error) ? e : new Error(String(e));
    }
  }

  /**
   * 按房间 + 时间倒序分页获取消息
   * @param rid - 房间 ID
   * @param limit - 每页条数
   * @param beforeTs - 早于此时间戳（空字符串表示从最新开始）
   * @returns JSON 字符串，DbMessage[] 格式
   */
  public async getMessages(rid: string, limit: number, beforeTs: string): Promise<string> {
    const store = await this.getStore();
    let sql: string;
    let args: (string | number)[];

    if (beforeTs && beforeTs.length > 0) {
      sql = 'SELECT * FROM messages WHERE rid = ? AND ts < ? ORDER BY ts DESC LIMIT ?';
      args = [rid, beforeTs, limit];
    } else {
      sql = 'SELECT * FROM messages WHERE rid = ? ORDER BY ts DESC LIMIT ?';
      args = [rid, limit];
    }

    const resultSet = await store.querySql(sql, args as string[]);
    const results: DbMessageRow[] = [];
    try {
      while (resultSet.goToNextRow()) {
        results.push(this.readMessageRow(resultSet));
      }
    } finally {
      resultSet.close();
    }
    return JSON.stringify(results);
  }

  /**
   * 获取某房间最新一条消息
   * @returns JSON 字符串，DbMessage | null
   */
  public async getLatestMessage(rid: string): Promise<string> {
    const store = await this.getStore();
    const sql = 'SELECT * FROM messages WHERE rid = ? ORDER BY ts DESC LIMIT 1';
    const resultSet = await store.querySql(sql, [rid]);
    try {
      if (resultSet.goToNextRow()) {
        return JSON.stringify(this.readMessageRow(resultSet));
      }
    } finally {
      resultSet.close();
    }
    return 'null';
  }

  /**
   * 标记消息为已撤回
   */
  public async markMessageRecalled(msgId: string, placeholderText: string): Promise<void> {
    const store = await this.getStore();
    const sql = `UPDATE messages SET status = 'recalled', msg = ? WHERE id = ?`;
    await store.executeSql(sql, [placeholderText || '', msgId]);
  }

  /**
   * 删除消息
   */
  public async deleteMessage(msgId: string): Promise<void> {
    const store = await this.getStore();
    await store.executeSql('DELETE FROM messages WHERE id = ?', [msgId]);
  }

  /**
   * 获取房间消息数量
   */
  public async getMessageCount(rid: string): Promise<number> {
    const store = await this.getStore();
    const resultSet = await store.querySql(
      'SELECT COUNT(*) AS cnt FROM messages WHERE rid = ?', [rid]
    );
    try {
      if (resultSet.goToNextRow()) {
        return resultSet.getLong(resultSet.getColumnIndex('cnt'));
      }
    } finally {
      resultSet.close();
    }
    return 0;
  }

  /**
   * 获取同步元数据
   * @returns 值字符串，不存在时返回空字符串
   */
  public async getSyncMeta(key: string): Promise<string> {
    const store = await this.getStore();
    const resultSet = await store.querySql(
      'SELECT value FROM sync_meta WHERE key = ?', [key]
    );
    try {
      if (resultSet.goToNextRow()) {
        return resultSet.getString(resultSet.getColumnIndex('value'));
      }
    } finally {
      resultSet.close();
    }
    return '';
  }

  /**
   * 设置同步元数据
   */
  public async setSyncMeta(key: string, value: string): Promise<void> {
    const store = await this.getStore();
    const sql = `INSERT INTO sync_meta (key, value) VALUES (?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value`;
    await store.executeSql(sql, [key, value]);
  }

  /**
   * 清空所有数据（登出时调用）
   */
  public async clearAll(): Promise<void> {
    const store = await this.getStore();
    await store.executeSql('DELETE FROM messages');
    await store.executeSql('DELETE FROM conversations');
    await store.executeSql('DELETE FROM sync_meta');
  }

  /**
   * 关闭数据库连接
   */
  public async closeDb(): Promise<void> {
    if (this.rdbStore) {
      this.rdbStore = null;
      this.initPromise = null;
    }
  }

  // ── ResultSet 行读取 ──────────────────────────────────

  private readConversationRow(rs: relationalStore.ResultSet): DbConversationRow {
    return {
      rid: rs.getString(rs.getColumnIndex('rid')),
      subscription_id: rs.getString(rs.getColumnIndex('subscription_id')),
      type: rs.getString(rs.getColumnIndex('type')),
      name: rs.getString(rs.getColumnIndex('name')),
      fname: rs.isColumnNull(rs.getColumnIndex('fname')) ? null : rs.getString(rs.getColumnIndex('fname')),
      unread: rs.getLong(rs.getColumnIndex('unread')),
      user_mentions: rs.getLong(rs.getColumnIndex('user_mentions')),
      ts: rs.isColumnNull(rs.getColumnIndex('ts')) ? null : rs.getString(rs.getColumnIndex('ts')),
      last_msg_json: rs.isColumnNull(rs.getColumnIndex('last_msg_json')) ? null : rs.getString(rs.getColumnIndex('last_msg_json')),
      updated_at: rs.getString(rs.getColumnIndex('updated_at')),
    };
  }

  private readMessageRow(rs: relationalStore.ResultSet): DbMessageRow {
    return {
      id: rs.getString(rs.getColumnIndex('id')),
      rid: rs.getString(rs.getColumnIndex('rid')),
      ts: rs.getString(rs.getColumnIndex('ts')),
      msg: rs.getString(rs.getColumnIndex('msg')),
      msg_type: rs.isColumnNull(rs.getColumnIndex('msg_type')) ? null : rs.getString(rs.getColumnIndex('msg_type')),
      sender_id: rs.isColumnNull(rs.getColumnIndex('sender_id')) ? null : rs.getString(rs.getColumnIndex('sender_id')),
      sender_username: rs.isColumnNull(rs.getColumnIndex('sender_username')) ? null : rs.getString(rs.getColumnIndex('sender_username')),
      sender_name: rs.isColumnNull(rs.getColumnIndex('sender_name')) ? null : rs.getString(rs.getColumnIndex('sender_name')),
      edited_at: rs.isColumnNull(rs.getColumnIndex('edited_at')) ? null : rs.getString(rs.getColumnIndex('edited_at')),
      attachments_json: rs.isColumnNull(rs.getColumnIndex('attachments_json')) ? null : rs.getString(rs.getColumnIndex('attachments_json')),
      file_json: rs.isColumnNull(rs.getColumnIndex('file_json')) ? null : rs.getString(rs.getColumnIndex('file_json')),
      extra_json: rs.isColumnNull(rs.getColumnIndex('extra_json')) ? null : rs.getString(rs.getColumnIndex('extra_json')),
      status: rs.getString(rs.getColumnIndex('status')) as MessageStatus,
    };
  }
}

// ── 行类型（与 JS 侧 DbConversation / DbMessage 对齐）──

interface DbConversationRow {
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

type MessageStatus = 'normal' | 'recalled' | 'edited' | 'local_pending';

interface DbMessageRow {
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
  status: MessageStatus;
}
