/**
 * 消息 Tab 工具函数
 */
import { rpx } from '@/constants/theme';
import type { RcSubscription } from '@/src/services/im/rocketChat';

export function isSubscriptionSame(a: RcSubscription, b: RcSubscription): boolean {
  if (a.rid !== b.rid) return false;
  if ((a.unread ?? 0) !== (b.unread ?? 0)) return false;
  if (a.ts !== b.ts) return false;
  const am = a.lastMessage as { ts?: string } | undefined;
  const bm = b.lastMessage as { ts?: string } | undefined;
  return (am?.ts ?? '') === (bm?.ts ?? '');
}

/** 解析 Rocket.Chat / 本地库可能出现的多种 ts 形态，避免解析失败变成 0 导致排序退化成 rid 字典序 */
export function parseActivityTsMs(ts: unknown): number {
  if (ts == null) return 0;
  if (typeof ts === 'number') return ts > 1e12 ? ts : ts * 1000;
  if (typeof ts === 'string') {
    const n = new Date(ts).getTime();
    return Number.isFinite(n) ? n : 0;
  }
  if (typeof ts === 'object' && ts !== null && '$date' in (ts as object)) {
    return parseActivityTsMs((ts as { $date: unknown }).$date);
  }
  return 0;
}

/**
 * 从会话项取最后活动时间戳（仅用 item 自身字段，用于排序）
 */
function getItemLastActivityTs(item: RcSubscription): number {
  const lm = item.lastMessage as Record<string, unknown> | undefined;
  if (lm && typeof lm === 'object') {
    const fromLm =
      parseActivityTsMs(lm.ts) ||
      parseActivityTsMs(lm._updatedAt) ||
      parseActivityTsMs(lm.updatedAt);
    if (fromLm > 0) return fromLm;
  }
  return parseActivityTsMs(item.ts);
}

export type CachedLastMsgEntry = { msg?: string; ts?: string };

/**
 * 对有本地删除记录的会话，用持久化的 im_cache_last_msg 中的 ts 覆盖订阅上的排序字段，
 * 避免服务端 lastMessage 仍指向已删消息时，重载/静默刷新后又按「错误时间」重排。
 */
export function patchSubscriptionSortFromCachedLastMsg(
  list: RcSubscription[],
  cachedLastMsg: Record<string, CachedLastMsgEntry> | null | undefined,
  deletedRids: Set<string>
): RcSubscription[] {
  if (!cachedLastMsg || deletedRids.size === 0) return list;
  let changed = false;
  const out = list.map((s) => {
    const rid = s.rid;
    if (!rid || !deletedRids.has(rid)) return s;
    const entry = cachedLastMsg[rid];
    const ts = entry?.ts?.trim();
    if (!ts) return s;
    if (!Number.isFinite(new Date(ts).getTime()) || new Date(ts).getTime() <= 0) return s;
    const lm = s.lastMessage as Record<string, unknown> | undefined;
    const curTs = lm && typeof lm === 'object' ? String(lm.ts ?? '') : '';
    const curTop = String(s.ts ?? '');
    if (curTs === ts && curTop === ts) return s;
    changed = true;
    return {
      ...s,
      ts: ts as RcSubscription['ts'],
      lastMessage: {
        ...(typeof lm === 'object' && lm ? lm : {}),
        ts,
      },
    } as RcSubscription;
  });
  return changed ? out : list;
}

/**
 * 按最后活动时间倒序排序会话列表，避免服务端顺序不稳定导致翻页/刷新后顺序乱串
 */
export function sortSubscriptionsByLastActivity(list: RcSubscription[]): RcSubscription[] {
  return [...list].sort((a, b) => {
    const ta = getItemLastActivityTs(a);
    const tb = getItemLastActivityTs(b);
    const diff = tb - ta;
    if (diff !== 0) return diff;
    return (a.rid || '').localeCompare(b.rid || '');
  });
}

export type MergeListWithServerOpts = {
  cachedLastMsg?: Record<string, CachedLastMsgEntry> | null;
  deletedRids?: Set<string>;
};

/**
 * 以服务端顺序合并列表，未变更的项保留原引用以减小 FlatList 重绘、避免整表闪动
 */
export function mergeListWithServerData(
  prev: RcSubscription[],
  data: RcSubscription[],
  opts?: MergeListWithServerOpts
): RcSubscription[] {
  const prevByRid = new Map(prev.map((s) => [s.rid, s]));
  const merged = data.map((item) => {
    const prevItem = prevByRid.get(item.rid);
    return prevItem && isSubscriptionSame(prevItem, item) ? prevItem : item;
  });
  const patched = patchSubscriptionSortFromCachedLastMsg(
    merged,
    opts?.cachedLastMsg,
    opts?.deletedRids ?? new Set()
  );
  return sortSubscriptionsByLastActivity(patched);
}

/**
 * 合并 lastMessageMap：保留更新的消息，不用空消息覆盖已有内容。
 * 优先使用 next 中有内容的条目；若 next 为空但 prev 有内容，保留 prev（避免通话后丢失最近消息）。
 * 若 next 有更新的时间戳且有内容，使用 next。
 */
export function mergeLastMsgMap(
  prev: Record<string, { msg: string; ts?: string }>,
  next: Record<string, { msg: string; ts?: string }>
): Record<string, { msg: string; ts?: string }> {
  const out = { ...prev };
  for (const [rid, nextVal] of Object.entries(next)) {
    const prevVal = prev[rid];
    // next 有内容 → 仅当实际文案变化时替换，避免仅 ts 格式差异导致的无效重渲染
    if (nextVal?.msg?.trim()) {
      if (prevVal?.msg?.trim() === nextVal.msg.trim()) continue;
      out[rid] = nextVal;
      continue;
    }
    // next 无内容但有更新的时间戳 → 使用 next（会话确实没有消息）
    if (!prevVal?.msg?.trim()) {
      out[rid] = nextVal;
      continue;
    }
    // next 无内容但 prev 有内容 → 保留 prev（避免丢失最近消息）
    // 不覆盖
  }
  // 添加 next 中有但 prev 中没有的新会话
  for (const [rid, nextVal] of Object.entries(next)) {
    if (!(rid in out)) {
      out[rid] = nextVal;
    }
  }
  return out;
}

/** 比较两个 lastMessageMap 是否对展示等价（用于避免无意义的 setState 触发的整表重渲染） */
export function isLastMessageMapEqual(
  a: Record<string, { msg: string; ts?: string }>,
  b: Record<string, { msg: string; ts?: string }>
): boolean {
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const rid of keysB) {
    const va = a[rid];
    const vb = b[rid];
    if (va?.msg !== vb?.msg || va?.ts !== vb?.ts) return false;
  }
  return true;
}

/** 比较两个 roomSettingsMap 是否等价 */
export function isRoomSettingsMapEqual(
  a: Record<string, { mute?: boolean; pin?: boolean }>,
  b: Record<string, { mute?: boolean; pin?: boolean }>
): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    const va = a[k];
    const vb = b[k];
    if (!!va?.mute !== !!vb?.mute || !!va?.pin !== !!vb?.pin) return false;
  }
  return true;
}

/** 合并后列表是否与 prev 展示等价（同序、同项且未变更项保留原引用，用于避免整表重渲染） */
export function isMergedListSame(
  prev: RcSubscription[],
  next: RcSubscription[]
): boolean {
  if (prev.length !== next.length) return false;
  for (let i = 0; i < next.length; i++) {
    const p = prev[i];
    const n = next[i];
    if (p !== n && !isSubscriptionSame(p, n)) return false;
  }
  return true;
}

export function shouldCacheLastMsg(
  lastMsgMap: Record<string, { msg: string; ts?: string }>,
  listLength: number
): boolean {
  if (listLength === 0) return false;
  const nonEmpty = Object.values(lastMsgMap).filter((v) => v?.msg?.trim()).length;
  return nonEmpty >= Math.max(1, listLength * 0.15);
}

export function customMsgPreview(msgType: string | undefined, tr: (key: string) => string): string {
  if (!msgType) return '';
  const map: Record<string, string> = {
    group_call_started: tr('im.groupCallInProgress'),
    group_call_ended: tr('im.groupCallEnded'),
    call_started: tr('im.voiceCallMsg'),
    call_ended: tr('im.callEnded'),
    call_missed: tr('im.callMissed'),
    recalled: tr('im.recallMessage'),
    meeting_invite: tr('im.meetingInviteTitle'),
  };
  return map[msgType] || '';
}

export function extractLastMessagePreview(
  lm: Record<string, unknown> | undefined,
  t: (key: string) => string
): string {
  if (!lm || typeof lm !== 'object') return '';

  const preview = customMsgPreview(lm.t as string | undefined, t);
  if (preview) return preview;

  const raw = (lm.msg ?? lm.message ?? lm.text ?? lm.content) as string | undefined;
  const text = typeof raw === 'string' ? raw.trim() : String(raw ?? '').trim();
  if (text) return text;

  const atts = lm.attachments as Array<Record<string, unknown> | undefined> | undefined;
  if (Array.isArray(atts) && atts.length > 0) {
    const hasImg = atts.some((a) => a && (a.image_url || a.image_type));
    const hasAud = atts.some((a) => a && (a.audio_url || a.audio_type));
    const hasFile = atts.some(
      (a) => a && (a.title_link || a.title) && !a.image_url && !a.audio_url
    );
    if (hasImg) return t('im.imageLabel');
    if (hasAud) return t('im.voiceLabel');
    if (hasFile) return t('im.fileLabel');
    return t('im.attachmentLabel');
  }
  return '';
}

export function formatTimeWeChat(ts: string | undefined, t: (key: string) => string): string {
  if (!ts) return '';
  try {
    const d = new Date(ts);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today.getTime() - 86400000);
    const msgDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const hh = d.getHours();
    const mm = d.getMinutes();
    const timeStr = (hh < 10 ? '0' + hh : hh) + ':' + (mm < 10 ? '0' + mm : mm);
    if (msgDay.getTime() === today.getTime()) return timeStr;
    if (msgDay.getTime() === yesterday.getTime()) return `${t('im.yesterday')} ${timeStr}`;
    const diffDays = Math.floor((today.getTime() - msgDay.getTime()) / 86400000);
    if (diffDays < 7 && d.getDay() !== now.getDay()) {
      return t(`im.weekday${d.getDay()}`);
    }
    if (d.getFullYear() === now.getFullYear()) {
      return `${d.getMonth() + 1}/${d.getDate()}`;
    }
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
  } catch {
    return '';
  }
}

export function buildLastMessageMapFromSubs(
  subs: RcSubscription[],
  t: (key: string) => string
): Record<string, { msg: string; ts?: string }> {
  const map: Record<string, { msg: string; ts?: string }> = {};
  subs.forEach((s) => {
    const lm = s.lastMessage as Record<string, unknown> | undefined;
    const msg = extractLastMessagePreview(lm, t);
    const ts =
      (lm && typeof lm === 'object' ? (lm.ts as string) : undefined) ?? s.ts;
    // 只写入有内容的条目，避免空 msg 覆盖已有的最近消息
    if (msg || !map[s.rid]) {
      map[s.rid] = { msg, ts };
    }
  });
  return map;
}

export function normalizeRoomSettings(
  initSettings?: Record<string, unknown>,
  batch?: Record<string, unknown>,
  overrides?: Record<string, unknown>
): Record<string, { mute?: boolean; pin?: boolean }> {
  const normalized: Record<string, { mute?: boolean; pin?: boolean }> = {};
  if (initSettings && typeof initSettings === 'object') {
    for (const [k, v] of Object.entries(initSettings)) {
      if (v && typeof v === 'object') {
        normalized[String(k)] = { mute: !!(v as { mute?: boolean }).mute, pin: !!(v as { pin?: boolean }).pin };
      }
    }
  }
  if (batch && typeof batch === 'object') {
    for (const [k, v] of Object.entries(batch)) {
      if (v && typeof v === 'object') {
        const entry = v as { mute?: boolean; pin?: boolean };
        normalized[String(k)] = { mute: !!entry.mute, pin: !!entry.pin };
      }
    }
  }
  if (overrides && typeof overrides === 'object') {
    for (const [rid, s] of Object.entries(overrides)) {
      if (s && typeof s === 'object') {
        const key = String(rid);
        normalized[key] = { ...normalized[key], ...(s as { mute?: boolean; pin?: boolean }) };
      }
    }
  }
  return normalized;
}

export function getDropdownWidth(screenWidth: number): number {
  const base = rpx(280);
  const maxByScreen = Math.min(screenWidth * 0.44, 260);
  return Math.round(Math.min(base, Math.max(160, maxByScreen)));
}
