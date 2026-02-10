/**
 * 站内信（与 Web 端同一套接口）
 */
import { get } from './api';

export interface NotifyMessageVO {
  id: number;
  userId: number;
  userType: number;
  templateId: number;
  templateCode: string;
  templateNickname: string;
  templateContent: string;
  templateType: number;
  templateParams?: string;
  readStatus: boolean;
  readTime?: string;
  createTime: string;
}

/** 未读站内信列表 */
export async function getUnreadNotifyMessageList(): Promise<NotifyMessageVO[]> {
  const res = await get<NotifyMessageVO[]>('/system/notify-message/get-unread-list');
  return Array.isArray(res) ? res : [];
}

/** 解析审批跳转参数（与 Web parseNotifyBpmParams 一致） */
export function parseNotifyBpmParams(msg: NotifyMessageVO): { processInstanceId: string; taskId?: string } | null {
  try {
    if (msg.templateCode?.startsWith('bpm_') && msg.templateParams) {
      const params = typeof msg.templateParams === 'string' ? JSON.parse(msg.templateParams) : msg.templateParams;
      if (params?.processInstanceId) {
        return {
          processInstanceId: params.processInstanceId,
          taskId: params.taskId,
        };
      }
    }
  } catch {
    // ignore
  }
  return null;
}
