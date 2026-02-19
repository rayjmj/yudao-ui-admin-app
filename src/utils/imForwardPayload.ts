/**
 * 转发消息临时存储：聊天室发起转发时写入，转发页读取后清除
 */
import type { RcMessage } from '@/src/services/im/rocketChat';

export interface ForwardPayload {
  messages: Array<{
    msg: string;
    attachments?: RcMessage['attachments'];
    /** 发送者信息，用于详情展示 */
    u?: { _id?: string; username?: string; name?: string };
    /** 头像 URL，有则展示，无则用首字 */
    avatar?: string;
  }>;
}

let pendingPayload: ForwardPayload | null = null;

export function setPendingForwardPayload(payload: ForwardPayload): void {
  pendingPayload = payload;
}

export function consumePendingForwardPayload(): ForwardPayload | null {
  const p = pendingPayload;
  pendingPayload = null;
  return p;
}

/** 从 RcMessage 提取可转发的文本内容 */
export function extractForwardText(m: RcMessage): string {
  let text = m.msg || '';
  if (m.attachments?.length) {
    const parts = m.attachments.map((a) => {
      if (a.image_url) return '[图片]';
      if (a.audio_url) return '[语音]';
      if (a.title || a.description) return a.title || a.description || '[文件]';
      return '[附件]';
    });
    if (text) text += '\n' + parts.join('\n');
    else text = parts.join('\n');
  }
  return text.trim();
}
