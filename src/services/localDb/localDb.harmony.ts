/**
 * LocalDb HarmonyOS 实现
 *
 * 通过 RNOH TurboModule 调用原生 HarmonyRdbModule，底层使用 HarmonyOS RDB Store。
 * 数据以 JSON 字符串跨桥传递，JS 侧做序列化/反序列化。
 *
 * 若原生模块不可用（如旧版本 RNOH 或调试环境），
 * 自动降级到 AsyncStorage 实现保证不崩溃。
 */
import { TurboModuleRegistry } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { DbConversation, DbMessage, LocalDbApi } from './types';

interface NativeRdbModule {
  initDb(): Promise<void>;
  upsertConversations(rowsJson: string): Promise<void>;
  getConversations(limit: number, offset: number): Promise<string>;
  appendMessages(rid: string, rowsJson: string): Promise<void>;
  upsertMessages(rowsJson: string): Promise<void>;
  getMessages(rid: string, limit: number, beforeTs: string): Promise<string>;
  getLatestMessage(rid: string): Promise<string>;
  markMessageRecalled(msgId: string, placeholderText: string): Promise<void>;
  deleteMessage(msgId: string): Promise<void>;
  getMessageCount(rid: string): Promise<number>;
  getSyncMeta(key: string): Promise<string>;
  setSyncMeta(key: string, value: string): Promise<void>;
  clearAll(): Promise<void>;
  close(): Promise<void>;
}

let _nativeModule: NativeRdbModule | null = null;
let _nativeChecked = false;

function getNative(): NativeRdbModule | null {
  if (_nativeChecked) return _nativeModule;
  _nativeChecked = true;
  try {
    _nativeModule = TurboModuleRegistry.get('LocalDbModule') as NativeRdbModule | null;
  } catch {
    _nativeModule = null;
  }
  return _nativeModule;
}

// ── AsyncStorage fallback helpers ──

const PREFIX = 'ldb_';
const CONV_KEY = PREFIX + 'conversations';
const MSG_KEY_PREFIX = PREFIX + 'msg_';

async function readJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

async function writeJson(key: string, value: unknown): Promise<void> {
  try { await AsyncStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
}

function msgKey(rid: string): string { return MSG_KEY_PREFIX + rid; }

// ── LocalDbApi ──

async function initDb(): Promise<void> {
  const nm = getNative();
  if (nm) await nm.initDb();
}

async function upsertConversations(rows: DbConversation[]): Promise<void> {
  if (rows.length === 0) return;
  const nm = getNative();
  if (nm) { await nm.upsertConversations(JSON.stringify(rows)); return; }
  const existing = (await readJson<DbConversation[]>(CONV_KEY)) ?? [];
  const map = new Map(existing.map((c) => [c.rid, c]));
  for (const r of rows) map.set(r.rid, r);
  const list = Array.from(map.values()).sort(
    (a, b) => (b.updated_at > a.updated_at ? 1 : b.updated_at < a.updated_at ? -1 : 0)
  );
  await writeJson(CONV_KEY, list);
}

async function getConversations(limit = 200, offset = 0): Promise<DbConversation[]> {
  const nm = getNative();
  if (nm) {
    const json = await nm.getConversations(limit, offset);
    return json ? JSON.parse(json) : [];
  }
  const all = (await readJson<DbConversation[]>(CONV_KEY)) ?? [];
  return all.slice(offset, offset + limit);
}

async function appendMessages(rid: string, rows: DbMessage[]): Promise<void> {
  if (rows.length === 0) return;
  const nm = getNative();
  if (nm) { await nm.appendMessages(rid, JSON.stringify(rows)); return; }
  const existing = (await readJson<DbMessage[]>(msgKey(rid))) ?? [];
  const idSet = new Set(existing.map((m) => m.id));
  const newOnes = rows.filter((r) => !idSet.has(r.id));
  if (newOnes.length === 0) return;
  const merged = [...existing, ...newOnes].sort(
    (a, b) => (b.ts > a.ts ? 1 : b.ts < a.ts ? -1 : 0)
  );
  await writeJson(msgKey(rid), merged);
}

async function upsertMessages(rows: DbMessage[]): Promise<void> {
  if (rows.length === 0) return;
  const nm = getNative();
  if (nm) { await nm.upsertMessages(JSON.stringify(rows)); return; }
  const byRid = new Map<string, DbMessage[]>();
  for (const r of rows) {
    const arr = byRid.get(r.rid) ?? [];
    arr.push(r);
    byRid.set(r.rid, arr);
  }
  for (const [rid, msgs] of byRid) {
    const existing = (await readJson<DbMessage[]>(msgKey(rid))) ?? [];
    const map = new Map(existing.map((m) => [m.id, m]));
    for (const m of msgs) map.set(m.id, m);
    const list = Array.from(map.values()).sort(
      (a, b) => (b.ts > a.ts ? 1 : b.ts < a.ts ? -1 : 0)
    );
    await writeJson(msgKey(rid), list);
  }
}

async function getMessages(rid: string, limit: number, beforeTs?: string): Promise<DbMessage[]> {
  const nm = getNative();
  if (nm) {
    const json = await nm.getMessages(rid, limit, beforeTs ?? '');
    return json ? JSON.parse(json) : [];
  }
  const all = (await readJson<DbMessage[]>(msgKey(rid))) ?? [];
  const filtered = beforeTs ? all.filter((m) => m.ts < beforeTs) : all;
  return filtered.slice(0, limit);
}

async function getLatestMessage(rid: string): Promise<DbMessage | null> {
  const nm = getNative();
  if (nm) {
    const json = await nm.getLatestMessage(rid);
    return json ? JSON.parse(json) : null;
  }
  const all = (await readJson<DbMessage[]>(msgKey(rid))) ?? [];
  return all.length > 0 ? all[0] : null;
}

async function markMessageRecalled(msgId: string, placeholderText?: string): Promise<void> {
  const nm = getNative();
  if (nm) { await nm.markMessageRecalled(msgId, placeholderText ?? ''); return; }
  const allKeys = await AsyncStorage.getAllKeys();
  const ridKeys = allKeys.filter((k) => k.startsWith(MSG_KEY_PREFIX));
  for (const key of ridKeys) {
    const msgs = (await readJson<DbMessage[]>(key)) ?? [];
    const idx = msgs.findIndex((m) => m.id === msgId);
    if (idx >= 0) {
      msgs[idx] = { ...msgs[idx], status: 'recalled', msg: placeholderText ?? '' };
      await writeJson(key, msgs);
      return;
    }
  }
}

async function deleteMessage(msgId: string): Promise<void> {
  const nm = getNative();
  if (nm) { await nm.deleteMessage(msgId); return; }
  const allKeys = await AsyncStorage.getAllKeys();
  const ridKeys = allKeys.filter((k) => k.startsWith(MSG_KEY_PREFIX));
  for (const key of ridKeys) {
    const msgs = (await readJson<DbMessage[]>(key)) ?? [];
    const filtered = msgs.filter((m) => m.id !== msgId);
    if (filtered.length < msgs.length) {
      await writeJson(key, filtered);
      return;
    }
  }
}

async function getMessageCount(rid: string): Promise<number> {
  const nm = getNative();
  if (nm) return nm.getMessageCount(rid);
  const all = (await readJson<DbMessage[]>(msgKey(rid))) ?? [];
  return all.length;
}

const SYNC_META_PREFIX = PREFIX + 'sync_';

async function getSyncMeta(key: string): Promise<string | null> {
  const nm = getNative();
  if (nm) {
    const val = await nm.getSyncMeta(key);
    return val || null;
  }
  try {
    return await AsyncStorage.getItem(SYNC_META_PREFIX + key);
  } catch { return null; }
}

async function setSyncMeta(key: string, value: string): Promise<void> {
  const nm = getNative();
  if (nm) { await nm.setSyncMeta(key, value); return; }
  try { await AsyncStorage.setItem(SYNC_META_PREFIX + key, value); } catch { /* ignore */ }
}

async function clearAll(): Promise<void> {
  const nm = getNative();
  if (nm) await nm.clearAll();
  const allKeys = await AsyncStorage.getAllKeys();
  const ldbKeys = allKeys.filter((k) => k.startsWith(PREFIX));
  if (ldbKeys.length > 0) await AsyncStorage.multiRemove(ldbKeys);
}

async function close(): Promise<void> {
  const nm = getNative();
  if (nm) await nm.close();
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
