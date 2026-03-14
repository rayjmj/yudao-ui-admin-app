/**
 * MyApprovalFilterBar 常量与类型
 */

export type FilterModalType =
  | 'status'
  | 'ccRead'
  | 'ccStatus'
  | 'category'
  | 'process'
  | 'date'
  | null;

export type Applicant = { id: number; name: string };

export const FILTER_BAR_ACTIVE_COLOR = '#1890ff';
