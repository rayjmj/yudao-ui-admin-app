/**
 * 补卡申请接口（走 BPM 审批）
 * 对应后端 /attendance/correction 相关 API
 */
import { get, post } from '@/src/services/api';

// ─── 类型定义 ───────────────────────────────────────────────────

/** 补卡申请参数 */
export type CorrectionCreateParams = {
  attendanceDate: string;    // "2026-02-06"
  type: number;              // 1=上班补卡 2=下班补卡
  correctionTime: string;    // ISO datetime（声称的打卡时间）
  reason: string;            // 补卡原因
};

/** 补卡申请列表项 */
export type CorrectionItem = {
  id: number;
  userId: number;
  attendanceDate: string;
  type: number;              // 1=上班补卡 2=下班补卡
  correctionTime: string;
  reason: string;
  status: number;            // 0=审批中 1=已通过 2=已拒绝 3=已撤销
  processInstanceId?: string;
  createTime: string;
  // 关联
  userName?: string;
};

export type PageResult<T> = { list: T[]; total: number };

// ─── API 方法 ───────────────────────────────────────────────────

/** 发起补卡申请 */
export function createCorrection(data: CorrectionCreateParams): Promise<number> {
  return post<number>('/attendance/correction/create', data);
}

/** 我的补卡申请列表 */
export function getMyCorrectionPage(params: {
  pageNo?: number;
  pageSize?: number;
}): Promise<PageResult<CorrectionItem>> {
  const q: Record<string, string | number | undefined> = {
    pageNo: params.pageNo ?? 1,
    pageSize: params.pageSize ?? 20,
  };
  return get<PageResult<CorrectionItem>>('/attendance/correction/my-page', q);
}
