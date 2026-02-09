/**
 * 云盘常量（与 Web 端 utils/cloudDrive/constants 一致）
 */
export const SPACE_TYPE = {
  PERSONAL: 1,
  DEPARTMENT: 2,
  ENTERPRISE: 3,
} as const;

/** 可见范围：1-全部门 2-指定人员 3-仅自己（与 Web 部门云盘新建文件夹一致） */
export const VISIBLE_SCOPE = {
  ALL_DEPT: 1,
  SPECIFIED: 2,
  SELF_ONLY: 3,
} as const;

export const VISIBLE_SCOPE_LABELS: Record<number, string> = {
  1: '全部门可见',
  2: '指定人员可见',
  3: '仅自己可见',
};

export const SPACE_TYPE_LABELS: Record<number, string> = {
  [SPACE_TYPE.PERSONAL]: '我的云盘',
  [SPACE_TYPE.DEPARTMENT]: '部门云盘',
  [SPACE_TYPE.ENTERPRISE]: '企业空间',
};

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}
