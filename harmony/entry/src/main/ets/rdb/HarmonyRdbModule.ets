/**
 * HarmonyRdbModule — RDB Store native module for HarmonyOS
 *
 * Uses @ohos.data.relationalStore for conversations/messages tables.
 * Data passes as JSON strings between JS and Native.
 */
import { AnyThreadTurboModule } from '@rnoh/react-native-openharmony/ts';
import type { AnyThreadTurboModuleContext } from '@rnoh/react-native-openharmony/ts';
import relationalStore from '@ohos.data.relationalStore';
import { getRdbAbilityContext } from './RdbContextHolder';

const TAG = '[HarmonyRdbModule]';
const DB_NAME = 'im.db';
const SCHEMA_VERSION = 1;

const STORE_CONFIG: relationalStore.StoreConfig = {
  name: DB_NAME,
  securityLevel: relationalStore.SecurityLevel.S1,
};

const SQL_CREATE_CONVERSATIONS = `CREATE TABLE IF NOT EXISTS conversations (
  rid TEXT PRIMARY KEY, subscription_id TEXT NOT NULL, type TEXT NOT NULL DEFAULT 'd',
  name TEXT NOT NULL DEFAULT '', fname TEXT, unread INTEGER NOT NULL DEFAULT 0,
  user_mentions INTEGER NOT NULL DEFAULT 0, ts TEXT, last_msg_json TEXT,
  updated_at TEXT NOT NULL DEFAULT '')`;

const SQL_CREATE_MESSAGES = `CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY, rid TEXT NOT NULL, ts TEXT NOT NULL, msg TEXT NOT NULL DEFAULT '',
  msg_type TEXT, sender_id TEXT, sender_username TEXT, sender_name TEXT,
  edited_at TEXT, attachments_json TEXT, file_json TEXT, extra_json TEXT,
  status TEXT NOT NULL DEFAULT 'normal')`;

const SQL_INDEXES: string[] = [
  'CREATE INDEX IF NOT EXISTS idx_conversations_updated ON conversations (updated_at DESC)',
  'CREATE INDEX IF NOT EXISTS idx_messages_rid_ts ON messages (rid, ts DESC)',
  'CREATE INDEX IF NOT EXISTS idx_messages_rid_status ON messages (rid, status)',
];

interface ConvRow {
  rid: string; subscription_id: string; type: string; name: string;
  fname: string | null; unread: number; user_mentions: number;
  ts: string | null; last_msg_json: string | null; updated_at: string;
}

interface MsgRow {
  id: string; rid: string; ts: string; msg: string; msg_type: string | null;
  sender_id: string | null; sender_username: string | null; sender_name: string | null;
  edited_at: string | null; attachments_json: string | null; file_json: string | null;
  extra_json: string | null; status: string;
}

function resultSetToArray<T>(rs: relationalStore.ResultSet, mapper: (rs: relationalStore.ResultSet) => T): T[] {
  const result: T[] = [];
  try { while (rs.goToNextRow()) { result.push(mapper(rs)); } }
  finally { rs.close(); }
  return result;
}

function readConv(rs: relationalStore.ResultSet): ConvRow {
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

function readMsg(rs: relationalStore.ResultSet): MsgRow {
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
    status: rs.getString(rs.getColumnIndex('status')),
  };
}

export class HarmonyRdbModule extends AnyThreadTurboModule {
  static readonly NAME = 'HarmonyRdbModule';
  private store: relationalStore.RdbStore | null = null;

  constructor(ctx: AnyThreadTurboModuleContext) { super(ctx); }

  private async getStore(): Promise<relationalStore.RdbStore> {
    if (this.store) return this.store;
    const ctx = getRdbAbilityContext();
    if (!ctx) throw new Error('RDB: UIAbilityContext not set');
    this.store = await relationalStore.getRdbStore(ctx, STORE_CONFIG);
    return this.store;
  }

  async initDb(): Promise<void> {
    console.info(TAG, 'initDb start');
    const store = await this.getStore();
    const vRs = await store.querySql('PRAGMA user_version');
    let ver = 0;
    if (vRs.goToFirstRow()) ver = vRs.getLong(0);
    vRs.close();
    if (ver < SCHEMA_VERSION) {
      await store.executeSql(SQL_CREATE_CONVERSATIONS);
      await store.executeSql(SQL_CREATE_MESSAGES);
      for (const sql of SQL_INDEXES) await store.executeSql(sql);
      await store.executeSql('PRAGMA user_version = ' + SCHEMA_VERSION);
    }
    console.info(TAG, 'initDb done v=' + SCHEMA_VERSION);
  }

  async upsertConversations(rowsJson: string): Promise<void> {
    const rows: ConvRow[] = JSON.parse(rowsJson);
    if (!rows.length) return;
    const store = await this.getStore();
    for (const r of rows) {
      await store.executeSql(
        `INSERT INTO conversations (rid,subscription_id,type,name,fname,unread,user_mentions,ts,last_msg_json,updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(rid) DO UPDATE SET
         subscription_id=excluded.subscription_id,type=excluded.type,name=excluded.name,
         fname=excluded.fname,unread=excluded.unread,user_mentions=excluded.user_mentions,
         ts=excluded.ts,last_msg_json=excluded.last_msg_json,updated_at=excluded.updated_at`,
        [r.rid, r.subscription_id, r.type, r.name, r.fname ?? '', r.unread, r.user_mentions,
         r.ts ?? '', r.last_msg_json ?? '', r.updated_at]);
    }
  }

  async getConversations(limit: number, offset: number): Promise<string> {
    const store = await this.getStore();
    const rs = await store.querySql('SELECT * FROM conversations ORDER BY updated_at DESC LIMIT ? OFFSET ?', [limit, offset]);
    return JSON.stringify(resultSetToArray(rs, readConv));
  }

  async appendMessages(rid: string, rowsJson: string): Promise<void> {
    const rows: MsgRow[] = JSON.parse(rowsJson);
    if (!rows.length) return;
    const store = await this.getStore();
    for (const r of rows) {
      await store.executeSql(
        `INSERT OR IGNORE INTO messages (id,rid,ts,msg,msg_type,sender_id,sender_username,sender_name,edited_at,attachments_json,file_json,extra_json,status)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [r.id, rid, r.ts, r.msg, r.msg_type ?? '', r.sender_id ?? '', r.sender_username ?? '',
         r.sender_name ?? '', r.edited_at ?? '', r.attachments_json ?? '', r.file_json ?? '',
         r.extra_json ?? '', r.status]);
    }
  }

  async upsertMessages(rowsJson: string): Promise<void> {
    const rows: MsgRow[] = JSON.parse(rowsJson);
    if (!rows.length) return;
    const store = await this.getStore();
    for (const r of rows) {
      await store.executeSql(
        `INSERT INTO messages (id,rid,ts,msg,msg_type,sender_id,sender_username,sender_name,edited_at,attachments_json,file_json,extra_json,status)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET
         rid=excluded.rid,ts=excluded.ts,msg=excluded.msg,msg_type=excluded.msg_type,
         sender_id=excluded.sender_id,sender_username=excluded.sender_username,
         sender_name=excluded.sender_name,edited_at=excluded.edited_at,
         attachments_json=excluded.attachments_json,file_json=excluded.file_json,
         extra_json=excluded.extra_json,status=excluded.status`,
        [r.id, r.rid, r.ts, r.msg, r.msg_type ?? '', r.sender_id ?? '', r.sender_username ?? '',
         r.sender_name ?? '', r.edited_at ?? '', r.attachments_json ?? '', r.file_json ?? '',
         r.extra_json ?? '', r.status]);
    }
  }

  async getMessages(rid: string, limit: number, beforeTs: string): Promise<string> {
    const store = await this.getStore();
    let rs: relationalStore.ResultSet;
    if (beforeTs && beforeTs.length > 0) {
      rs = await store.querySql('SELECT * FROM messages WHERE rid=? AND ts<? ORDER BY ts DESC LIMIT ?', [rid, beforeTs, limit]);
    } else {
      rs = await store.querySql('SELECT * FROM messages WHERE rid=? ORDER BY ts DESC LIMIT ?', [rid, limit]);
    }
    return JSON.stringify(resultSetToArray(rs, readMsg));
  }

  async getLatestMessage(rid: string): Promise<string> {
    const store = await this.getStore();
    const rs = await store.querySql('SELECT * FROM messages WHERE rid=? ORDER BY ts DESC LIMIT 1', [rid]);
    const rows = resultSetToArray(rs, readMsg);
    return rows.length > 0 ? JSON.stringify(rows[0]) : '';
  }

  async markMessageRecalled(msgId: string, placeholderText: string): Promise<void> {
    const store = await this.getStore();
    await store.executeSql("UPDATE messages SET status='recalled',msg=? WHERE id=?", [placeholderText ?? '', msgId]);
  }

  async deleteMessage(msgId: string): Promise<void> {
    const store = await this.getStore();
    await store.executeSql('DELETE FROM messages WHERE id=?', [msgId]);
  }

  async getMessageCount(rid: string): Promise<number> {
    const store = await this.getStore();
    const rs = await store.querySql('SELECT COUNT(*) AS cnt FROM messages WHERE rid=?', [rid]);
    let count = 0;
    if (rs.goToFirstRow()) count = rs.getLong(0);
    rs.close();
    return count;
  }

  async clearAll(): Promise<void> {
    const store = await this.getStore();
    await store.executeSql('DELETE FROM messages');
    await store.executeSql('DELETE FROM conversations');
  }

  async close(): Promise<void> { this.store = null; }
}
