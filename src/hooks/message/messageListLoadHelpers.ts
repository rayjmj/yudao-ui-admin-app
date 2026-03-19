/**
 * 消息列表加载逻辑的纯函数与异步辅助
 */
import { getUnreadNotifyMessageList } from '@/src/services/notify';
import { formatTimeWeChat, customMsgPreview } from '@/src/features/message/messageUtils';
import { getRoomMessagesMemory } from '@/src/services/im/imCache';
import { getRoomHistory } from '@/src/services/im/rocketChat';
import { getDeletedMsgIds } from '@/src/utils/imDeletedMessages';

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
    return text ? { msg: text, ts: fm.ts as string | undefined } : null;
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
