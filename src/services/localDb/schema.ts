/**
 * 数据库 Schema 定义与版本迁移
 *
 * 迁移策略：initDb() 中读取 user_version，按版本差逐步执行 ALTER/CREATE。
 * 新增表或字段时只需追加 migration 条目即可。
 */

export const CURRENT_SCHEMA_VERSION = 2;

/** V1: 初始化建表 */
const V1_CREATE_CONVERSATIONS = `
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
);
`;

const V1_CREATE_MESSAGES = `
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
);
`;

const V1_INDEXES = [
  'CREATE INDEX IF NOT EXISTS idx_conversations_updated ON conversations (updated_at DESC);',
  'CREATE INDEX IF NOT EXISTS idx_messages_rid_ts ON messages (rid, ts DESC);',
  'CREATE INDEX IF NOT EXISTS idx_messages_rid_status ON messages (rid, status);',
];

/** V2: 增量同步元数据表 */
const V2_CREATE_SYNC_META = `
CREATE TABLE IF NOT EXISTS sync_meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

export interface Migration {
  version: number;
  statements: string[];
}

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    statements: [
      V1_CREATE_CONVERSATIONS,
      V1_CREATE_MESSAGES,
      ...V1_INDEXES,
    ],
  },
  {
    version: 2,
    statements: [V2_CREATE_SYNC_META],
  },
];
