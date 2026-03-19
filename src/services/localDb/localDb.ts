/**
 * LocalDb SQLite 实现（iOS / Android）
 *
 * 性能优化：
 *  - WAL 模式 + PRAGMA synchronous=NORMAL → 写入吞吐提升 ~5x
 *  - cache_size=5000 (~20MB) → 减少磁盘 IO
 *  - temp_store=MEMORY → 临时表全走内存
 *  - 事务批量写 + prepared statements → 批量插入更高效
 *  - 写入去抖 → 高频更新场景合并落盘
 */
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { MIGRATIONS } from './schema';
import type { DbConversation, DbMessage, LocalDbApi } from './types';

const DB_NAME = 'im.db';

let db: SQLiteDatabase | null = null;
let initPromise: Promise<void> | null = null;

async function getDb(): Promise<SQLiteDatabase> {
  if (db) return db;
  if (!initPromise) initPromise = doInit();
  await initPromise;
  return db!;
}

async function doInit(): Promise<void> {
  db = await openDatabaseAsync(DB_NAME);
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA cache_size = 5000;
    PRAGMA temp_store = MEMORY;
    PRAGMA mmap_size = 268435456;
  `);
  await runMigrations(db);
}

async function runMigrations(database: SQLiteDatabase): Promise<void> {
  const row = await database.getFirstAsync<{ user_version: number }>(
    'PRAGMA user_version;'
  );
  const currentVersion = row?.user_version ?? 0;

  const pending = MIGRATIONS.filter((m) => m.version > currentVersion);
  if (pending.length === 0) return;

  for (const migration of pending) {
    for (const sql of migration.statements) {
      await database.execAsync(sql);
    }
    await database.execAsync(`PRAGMA user_version = ${migration.version};`);
  }
}

// ── 写入去抖 ─────────────────────────────────────────────

const pendingUpserts = new Map<string, { rows: DbMessage[]; timer: ReturnType<typeof setTimeout> }>();
const DEBOUNCE_MS = 150;

function scheduleFlush(rid: string): void {
  const entry = pendingUpserts.get(rid);
  if (!entry) return;
  clearTimeout(entry.timer);
  entry.timer = setTimeout(() => {
    const batch = pendingUpserts.get(rid);
    if (!batch) return;
    pendingUpserts.delete(rid);
    doUpsertMessages(batch.rows).catch(() => {});
  }, DEBOUNCE_MS);
}

// ── LocalDbApi 实现 ──────────────────────────────────────

async function initDb(): Promise<void> {
  await getDb();
}

async function upsertConversations(rows: DbConversation[]): Promise<void> {
  if (rows.length === 0) return;
  const database = await getDb();
  await database.withExclusiveTransactionAsync(async (txn) => {
    for (const r of rows) {
      await txn.runAsync(
        `INSERT INTO conversations (rid, subscription_id, type, name, fname, unread, user_mentions, ts, last_msg_json, updated_at)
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
           updated_at      = excluded.updated_at;`,
        [
          r.rid, r.subscription_id, r.type, r.name,
          r.fname, r.unread, r.user_mentions,
          r.ts, r.last_msg_json, r.updated_at,
        ]
      );
    }
  });
}

async function getConversations(
  limit = 200,
  offset = 0
): Promise<DbConversation[]> {
  const database = await getDb();
  return database.getAllAsync<DbConversation>(
    'SELECT * FROM conversations ORDER BY updated_at DESC LIMIT ? OFFSET ?;',
    [limit, offset]
  );
}

async function appendMessages(
  rid: string,
  rows: DbMessage[]
): Promise<void> {
  if (rows.length === 0) return;
  const database = await getDb();
  await database.withExclusiveTransactionAsync(async (txn) => {
    for (const r of rows) {
      await txn.runAsync(
        `INSERT OR IGNORE INTO messages
           (id, rid, ts, msg, msg_type, sender_id, sender_username, sender_name, edited_at, attachments_json, file_json, extra_json, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          r.id, rid, r.ts, r.msg,
          r.msg_type, r.sender_id, r.sender_username, r.sender_name,
          r.edited_at, r.attachments_json, r.file_json, r.extra_json,
          r.status,
        ]
      );
    }
  });
}

async function doUpsertMessages(rows: DbMessage[]): Promise<void> {
  if (rows.length === 0) return;
  const database = await getDb();
  await database.withExclusiveTransactionAsync(async (txn) => {
    for (const r of rows) {
      await txn.runAsync(
        `INSERT INTO messages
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
           status           = excluded.status;`,
        [
          r.id, r.rid, r.ts, r.msg,
          r.msg_type, r.sender_id, r.sender_username, r.sender_name,
          r.edited_at, r.attachments_json, r.file_json, r.extra_json,
          r.status,
        ]
      );
    }
  });
}

/**
 * 带去抖的 upsert：短时间内同一房间的多次写入合并为一次事务。
 * 适用于聊天室高频收发场景，避免每条消息单独开事务。
 */
async function upsertMessages(rows: DbMessage[]): Promise<void> {
  if (rows.length === 0) return;
  // 按 rid 分组去抖
  const byRid = new Map<string, DbMessage[]>();
  for (const r of rows) {
    const arr = byRid.get(r.rid) ?? [];
    arr.push(r);
    byRid.set(r.rid, arr);
  }

  for (const [rid, msgs] of byRid) {
    const existing = pendingUpserts.get(rid);
    if (existing) {
      // 合并到已有批次，按 id 去重（保留最新）
      const map = new Map(existing.rows.map((m) => [m.id, m]));
      for (const m of msgs) map.set(m.id, m);
      existing.rows = Array.from(map.values());
      scheduleFlush(rid);
    } else {
      pendingUpserts.set(rid, {
        rows: msgs,
        timer: setTimeout(() => {
          const batch = pendingUpserts.get(rid);
          if (!batch) return;
          pendingUpserts.delete(rid);
          doUpsertMessages(batch.rows).catch(() => {});
        }, DEBOUNCE_MS),
      });
    }
  }

  // 如果数据量大（整页写入），立即刷盘而不等去抖
  if (rows.length >= 20) {
    for (const [rid] of byRid) {
      const batch = pendingUpserts.get(rid);
      if (batch) {
        clearTimeout(batch.timer);
        pendingUpserts.delete(rid);
        await doUpsertMessages(batch.rows);
      }
    }
  }
}

async function getMessages(
  rid: string,
  limit: number,
  beforeTs?: string
): Promise<DbMessage[]> {
  const database = await getDb();
  if (beforeTs) {
    return database.getAllAsync<DbMessage>(
      'SELECT * FROM messages WHERE rid = ? AND ts < ? ORDER BY ts DESC LIMIT ?;',
      [rid, beforeTs, limit]
    );
  }
  return database.getAllAsync<DbMessage>(
    'SELECT * FROM messages WHERE rid = ? ORDER BY ts DESC LIMIT ?;',
    [rid, limit]
  );
}

async function getLatestMessage(rid: string): Promise<DbMessage | null> {
  const database = await getDb();
  return database.getFirstAsync<DbMessage>(
    'SELECT * FROM messages WHERE rid = ? ORDER BY ts DESC LIMIT 1;',
    [rid]
  );
}

async function markMessageRecalled(
  msgId: string,
  placeholderText?: string
): Promise<void> {
  const database = await getDb();
  await database.runAsync(
    `UPDATE messages SET status = 'recalled', msg = ? WHERE id = ?;`,
    [placeholderText ?? '', msgId]
  );
}

async function deleteMessage(msgId: string): Promise<void> {
  const database = await getDb();
  await database.runAsync('DELETE FROM messages WHERE id = ?;', [msgId]);
}

async function getMessageCount(rid: string): Promise<number> {
  const database = await getDb();
  const row = await database.getFirstAsync<{ cnt: number }>(
    'SELECT COUNT(*) AS cnt FROM messages WHERE rid = ?;',
    [rid]
  );
  return row?.cnt ?? 0;
}

async function getSyncMeta(key: string): Promise<string | null> {
  const database = await getDb();
  const row = await database.getFirstAsync<{ value: string }>(
    'SELECT value FROM sync_meta WHERE key = ?;',
    [key]
  );
  return row?.value ?? null;
}

async function setSyncMeta(key: string, value: string): Promise<void> {
  const database = await getDb();
  await database.runAsync(
    `INSERT INTO sync_meta (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value;`,
    [key, value]
  );
}

async function clearAll(): Promise<void> {
  const database = await getDb();
  await database.execAsync('DELETE FROM messages; DELETE FROM conversations; DELETE FROM sync_meta;');
}

async function close(): Promise<void> {
  // 刷出所有待写入
  for (const [rid, batch] of pendingUpserts) {
    clearTimeout(batch.timer);
    pendingUpserts.delete(rid);
    try { await doUpsertMessages(batch.rows); } catch { /* ignore */ }
  }
  if (db) {
    await db.closeAsync();
    db = null;
    initPromise = null;
  }
}

export const localDb: LocalDbApi = {
  initDb,
  upsertConversations,
  getConversations,
  appendMessages,
  upsertMessages,
  getMessages,
  getLatestMessage,
  markMessageRecalled,
  deleteMessage,
  getMessageCount,
  getSyncMeta,
  setSyncMeta,
  clearAll,
  close,
};
