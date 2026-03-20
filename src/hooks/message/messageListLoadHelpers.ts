/**
 * 消息列表加载逻辑的纯函数与异步辅助
 */
import { getUnreadNotifyMessageList } from '@/src/services/notify';
import { formatTimeWeChat, customMsgPreview } from '@/src/features/message/messageUtils';
import { getRoomMessagesMemory } from '@/src/services/im/imCache';
import type { RcSubscription } from '@/src/services/im/rocketChat';
import { getRoomHistory } from '@/src/services/im/rocketChat';
import { getDeletedMsgIds, getDeletedMsgIdsSync } from '@/src/utils/imDeletedMessages';

export type LastMsgMapEntry = { msg: string; ts?: string };

/** Rocket.Chat / 本地库可能出现 ts 字段形态不一致，统一成字符串供排序与展示 */
export function normalizeMessageTs(fm: Record<string, unknown>): string | undefined {
  const raw = fm.ts ?? fm._updatedAt;
  if (raw == null) return undefined;
  if (typeof raw === 'string' || typeof raw === 'number') return String(raw);
  if (typeof raw === 'object' && raw !== null && '$date' in (raw as object)) {
    const d = (raw as { $date?: string | number }).$date;
    if (d != null) return String(d);
  }
  return undefined;
}

/** 内存中当前列表首条（已按时间倒序）的时间戳，用于删除后补排序 */
export function getFirstVisibleMemoryMessageTs(rid: string, roomType: string): string | undefined {
  const mem = getRoomMessagesMemory(rid, roomType);
  if (!mem?.length) return undefined;
  const fm = mem[0] as unknown as Record<string, unknown>;
  return normalizeMessageTs(fm);
}

/**
 * 冷启动首帧：在不发请求的前提下，用内存里的消息同步填满仍为空的 lastMessageMap，
 * 减少「置顶下第一条」等位置依赖 500ms supplement 造成的预览闪动。
 */
export function syncHydrateLastMsgMapFromMemory(
  subs: RcSubscription[],
  base: Record<string, LastMsgMapEntry>,
  t: (key: string) => string
): Record<string, LastMsgMapEntry> {
  const next = { ...base };
  for (const sub of subs) {
    const rid = sub.rid;
    if (!rid || next[rid]?.msg?.trim()) continue;
    const roomType = sub.t || 'd';
    const mem = getRoomMessagesMemory(rid, roomType);
    if (!mem?.length) continue;
    const deletedSet = getDeletedMsgIdsSync(rid);
    for (const m of mem) {
      const fm = m as unknown as Record<string, unknown>;
      if (fm._id && deletedSet.has(fm._id as string)) continue;
      let text = customMsgPreview(fm.t as string | undefined, t);
      if (!text) text = ((fm.msg ?? fm.message ?? fm.text ?? '') as string).trim();
      if (!text) {
        const atts = fm.attachments as Array<Record<string, unknown>> | undefined;
        if (Array.isArray(atts) && atts.length > 0) {
          const a = atts[0];
          if (a?.image_url || a?.image_type) text = t('im.imageLabel');
          else if (a?.audio_url || a?.audio_type) text = t('im.voiceLabel');
          else if (a?.title_link || a?.title || fm.file) text = t('im.fileLabel');
          else text = t('im.attachmentLabel');
        }
      }
      if (text) {
        const ts = normalizeMessageTs(fm);
        next[rid] = ts ? { msg: text, ts } : { msg: text };
        break;
      }
    }
  }
  return next;
}

/** 从内存或 API 获取「有效最后一条」预览（跳过已删除消息，用于删除后补全上一条） */
export async function getEffectiveLastMessagePreview(
  rid: string,
  roomType: string,
  t: (key: string) => string
): Promise<{ msg: string; ts?: string } | null> {
  const deletedSet = await getDeletedMsgIds(rid);
  const toPreview = (fm: Record<string, unknown>) => {
    let text = customMsgPreview(fm.t as string | undefined, t);
    if (!text) text = ((fm.msg ?? fm.message ?? fm.text ?? '') as string).trim();
    if (!text) {
      const atts = fm.attachments as Array<Record<string, unknown>> | undefined;
      if (Array.isArray(atts) && atts.length > 0) {
        const a = atts[0];
        if (a?.image_url || a?.image_type) text = t('im.imageLabel');
        else if (a?.audio_url || a?.audio_type) text = t('im.voiceLabel');
        else if (a?.title_link || a?.title || fm.file) text = t('im.fileLabel');
        else text = t('im.attachmentLabel');
      }
    }
    const ts = normalizeMessageTs(fm);
    return text ? { msg: text, ts } : null;
  };

  const cached = getRoomMessagesMemory(rid, roomType);
  if (cached?.length) {
    for (const m of cached) {
      const fm = m as unknown as Record<string, unknown>;
      if (fm._id && deletedSet.has(fm._id as string)) continue;
      const p = toPreview(fm);
      if (p) return p;
    }
  }

  const msgs = await getRoomHistory(rid, roomType, 15);
  for (const m of msgs) {
    if (m._id && deletedSet.has(m._id)) continue;
    const fm = m as unknown as Record<string, unknown>;
    const p = toPreview(fm);
    if (p) return p;
  }
  return null;
}

export async function loadNotifyData(
  t: (key: string) => string
): Promise<{ count: number; hasUnread: boolean; latestTime: string }> {
  try {
    const notifyList = await getUnreadNotifyMessageList();
    const count = notifyList?.length ?? 0;
    const hasUnread = count > 0;
    let latestTime = '';
    if (hasUnread && notifyList?.length) {
      const latest = notifyList.reduce((a, b) =>
        a.createTime && b.createTime && new Date(b.createTime) > new Date(a.createTime)
          ? b
          : a
      );
      latestTime = formatTimeWeChat(latest.createTime, t);
    }
    return { count, hasUnread, latestTime };
  } catch {
    return { count: 0, hasUnread: false, latestTime: '' };
  }
}
