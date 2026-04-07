/**
 * 站内信（与 Web 端同一套接口）
 */
import { get, put } from './api';
import i18n from 'i18next';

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

/** 工作通知分类：审批 / 打卡 / 汇报 / 会议 / 其他（全部纳入统计，其他仅在「全部」Tab 展示） */
export type NotifyCategory = 'approval' | 'attendance' | 'report' | 'meeting' | 'other';

const APPROVAL_KEYWORDS = ['bpm_', '审批', '流程'];
const ATTENDANCE_KEYWORDS = ['attendance', 'clock', 'punch', '考勤', '打卡'];
const REPORT_KEYWORDS = ['report', '汇报'];
const MEETING_KEYWORDS = ['meeting_', '会议'];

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
  if (matchCategory(combined, MEETING_KEYWORDS)) return 'meeting';
  return 'other';
}

/** 各分类的展示名称（i18n） */
export function getNotifyCategoryLabel(category: NotifyCategory): string {
  const key = `notify.category${category.charAt(0).toUpperCase() + category.slice(1)}`;
  return i18n.t(key);
}

/** @deprecated Use getNotifyCategoryLabel() instead */
export const NOTIFY_CATEGORY_LABELS: Record<NotifyCategory, string> = {
  approval: '审批',
  attendance: '打卡',
  report: '汇报',
  meeting: '会议',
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

/** 我的站内信分页（已读+未读，工作通知列表页用） */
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

/** 标记全部站内信已读 */
export async function updateAllNotifyMessageRead(): Promise<void> {
  await put('/system/notify-message/update-all-read');
}

/** 标记指定站内信为已读（与后端 `PUT /system/notify-message/update-read?ids=` 一致） */
export async function updateNotifyMessageRead(ids: number[]): Promise<void> {
  if (ids.length === 0) return;
  const qs = ids.map((id) => `ids=${encodeURIComponent(id)}`).join('&');
  await put(`/system/notify-message/update-read?${qs}`);
}

/** 从消息中提取模板参数字典（用于变量替换） */
function getTemplateParamsMap(msg: NotifyMessageVO): Record<string, string> {
  const map: Record<string, string> = {};
  const add = (obj: unknown) => {
    if (!obj || typeof obj !== 'object') return;
    for (const [k, v] of Object.entries(obj)) {
      if (v != null && typeof v === 'string' && v.length > 0 && v.length < 200) {
        map[k] = v;
      }
    }
  };
  try {
    if (msg.templateParams) {
      const p = typeof msg.templateParams === 'string' ? JSON.parse(msg.templateParams) : msg.templateParams;
      add(p);
    }
    if (msg.businessId) {
      const b = typeof msg.businessId === 'string' ? JSON.parse(msg.businessId) : msg.businessId;
      add(b);
    }
  } catch {
    // ignore
  }
  return map;
}

/** 内部参数 key，不参与展示替换 */
const INTERNAL_PARAM_KEYS = new Set(['processInstanceId', 'taskId', 'reportId', 'id', 'meetingId']);

/** 将模板内容中的 $变量名 替换为实际值；无参时去掉 $ 仅保留变量名 */
export function formatNotifyContent(msg: NotifyMessageVO): string {
  const content = msg.templateContent ?? '';
  const params = getTemplateParamsMap(msg);
  let result = content;
  const keys = Object.keys(params).filter((k) => !INTERNAL_PARAM_KEYS.has(k));
  for (const key of keys.sort((a, b) => b.length - a.length)) {
    result = result.split('$' + key).join(params[key]);
  }
  return result.replace(/\$([a-zA-Z0-9_\u4e00-\u9fa5]+)/g, (_, k) => params[k] ?? k);
}

/** 审批已结束的关键词（审批未通过、已审批通过等，无需再「去审批」） */
const APPROVAL_COMPLETED_KEYWORDS = ['审批未通过', '已审批通过', '审批通过'];

/** 判断审批消息是否已处理完成（无需再显示「去审批」） */
export function isApprovalCompleted(msg: NotifyMessageVO): boolean {
  const content = msg.templateContent ?? '';
  return APPROVAL_COMPLETED_KEYWORDS.some((k) => content.includes(k));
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

/** 解析会议邀请跳转参数（templateParams 或 businessId 中的 meetingId） */
export function parseNotifyMeetingParams(msg: NotifyMessageVO): number | null {
  try {
    if (msg.businessId) {
      const obj = typeof msg.businessId === 'string' ? JSON.parse(msg.businessId) : msg.businessId;
      const id = obj?.meetingId ?? obj?.id;
      if (id != null) return Number(id);
    }
    if (msg.templateParams) {
      const params = typeof msg.templateParams === 'string' ? JSON.parse(msg.templateParams) : msg.templateParams;
      const id = params?.meetingId ?? params?.id;
      if (id != null) return Number(id);
    }
  } catch {
    // ignore
  }
  return null;
}
