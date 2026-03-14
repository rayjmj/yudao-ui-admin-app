/**
 * 消息列表加载逻辑的纯函数与异步辅助
 */
import { getUnreadNotifyMessageList } from '@/src/services/notify';
import { formatTimeWeChat } from '@/src/features/message/messageUtils';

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
