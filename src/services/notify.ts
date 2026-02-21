/**
 * 站内信（与 Web 端同一套接口）
 */
import { get, put } from './api';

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
  /** 业务类型，如 bpm_task；后端可选 */
  businessType?: string;
  /** 业务主键；后端可选 */
  businessId?: string;
}

/** 工作通知分类：审批 / 打卡 / 汇报 / 其他（全部纳入统计，其他仅在「全部」Tab 展示） */
export type NotifyCategory = 'approval' | 'attendance' | 'report' | 'other';

const APPROVAL_KEYWORDS = ['bpm_', '审批', '流程'];
const ATTENDANCE_KEYWORDS = ['attendance', 'clock', 'punch', '考勤', '打卡'];
const REPORT_KEYWORDS = ['report', '汇报'];

function matchCategory(text: string, keywords: string[]): boolean {
  if (!text) return false;
  const lower = text.toLowerCase();
  return keywords.some((k) => lower.includes(k.toLowerCase()) || text.includes(k));
}

/** 根据 templateCode、templateNickname、templateContent、businessType 将站内信归类 */
export function getNotifyCategory(msg: NotifyMessageVO): NotifyCategory {
  const code = msg.templateCode ?? '';
  const nickname = msg.templateNickname ?? '';
  const content = msg.templateContent ?? '';
  const businessType = msg.businessType ?? '';
  const combined = [code, nickname, content, businessType].join(' ');
  if (matchCategory(combined, APPROVAL_KEYWORDS) || businessType === 'bpm_task') return 'approval';
  if (matchCategory(combined, ATTENDANCE_KEYWORDS)) return 'attendance';
  if (matchCategory(combined, REPORT_KEYWORDS)) return 'report';
  return 'other';
}

/** 各分类的展示名称 */
export const NOTIFY_CATEGORY_LABELS: Record<NotifyCategory, string> = {
  approval: '审批',
  attendance: '打卡',
  report: '汇报',
  other: '其他',
};

/** 未读站内信列表（用于消息页红圈角标数量） */
export async function getUnreadNotifyMessageList(): Promise<NotifyMessageVO[]> {
  const res = await get<NotifyMessageVO[]>('/system/notify-message/get-unread-list');
  return Array.isArray(res) ? res : [];
}

/** 分页结果 */
export interface NotifyMessagePageResult {
  list: NotifyMessageVO[];
  total: number;
}

/** 我的站内信分页（全部：已读+未读，工作通知列表页用，只清角标不清空列表） */
export async function getMyNotifyMessagePage(params?: {
  pageNo?: number;
  pageSize?: number;
}): Promise<NotifyMessagePageResult> {
  const pageNo = params?.pageNo ?? 1;
  const pageSize = params?.pageSize ?? 100;
  const res = await get<NotifyMessagePageResult>(
    `/system/notify-message/my-page?pageNo=${pageNo}&pageSize=${pageSize}`
  );
  return {
    list: Array.isArray(res?.list) ? res.list : [],
    total: typeof res?.total === 'number' ? res.total : 0,
  };
}

/** 标记全部站内信已读（进入工作通知列表时调用，仅清红圈角标，不清空列表） */
export async function updateAllNotifyMessageRead(): Promise<void> {
  await put('/system/notify-message/update-all-read');
}

/** 解析审批跳转参数（与 Web parseNotifyBpmParams 一致，支持 businessId 或 templateParams） */
export function parseNotifyBpmParams(msg: NotifyMessageVO): { processInstanceId: string; taskId?: string } | null {
  try {
    if (msg.businessType === 'bpm_task' && msg.businessId) {
      const obj = typeof msg.businessId === 'string' ? JSON.parse(msg.businessId) : msg.businessId;
      if (obj?.processInstanceId) {
        return { processInstanceId: obj.processInstanceId, taskId: obj.taskId };
      }
    }
    if (msg.templateCode?.startsWith('bpm_') && msg.templateParams) {
      const params = typeof msg.templateParams === 'string' ? JSON.parse(msg.templateParams) : msg.templateParams;
      if (params?.processInstanceId) {
        return { processInstanceId: params.processInstanceId, taskId: params.taskId };
      }
    }
  } catch {
    // ignore
  }
  return null;
}

/** 解析汇报跳转参数（businessId 或 templateParams 中的 reportId） */
export function parseNotifyReportParams(msg: NotifyMessageVO): number | null {
  try {
    if (msg.businessId) {
      const obj = typeof msg.businessId === 'string' ? JSON.parse(msg.businessId) : msg.businessId;
      const id = obj?.reportId ?? obj?.id;
      if (id != null) return Number(id);
    }
    if (msg.templateParams) {
      const params = typeof msg.templateParams === 'string' ? JSON.parse(msg.templateParams) : msg.templateParams;
      const id = params?.reportId ?? params?.id;
      if (id != null) return Number(id);
    }
  } catch {
    // ignore
  }
  return null;
}
