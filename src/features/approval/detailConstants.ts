/**
 * 审批详情页常量
 */
import { ApprovalTheme } from '@/constants/theme';

// 流程实例状态：与后端 BpmProcessInstanceStatus 一致；文案由 t('approval.status.*') 提供
export const PROCESS_STATUS_KEYS: Record<number, string> = {
  0: 'draft',
  1: 'pending',
  2: 'approved',
  3: 'rejected',
  4: 'cancelled',
};

// 节点类型（与 Web NodeType 一致，用于时间线图标颜色）
export const NODE_TYPE = { END: 1, START_USER: 10, USER_TASK: 11, TRANSACTOR: 13 } as const;

// 任务状态（与 Web TaskStatusEnum 一致）
export const TASK_STATUS = {
  SKIP: -2,
  NOT_START: -1,
  PENDING: 0,
  RUNNING: 1,
  APPROVE: 2,
  REJECT: 3,
  CANCEL: 4,
} as const;

export const STATUS_COLOR: Record<number, string> = {
  [TASK_STATUS.SKIP]: '#cccccc',
  [TASK_STATUS.NOT_START]: '#909398',
  [TASK_STATUS.PENDING]: '#00b32a',
  [TASK_STATUS.RUNNING]: '#448ef7',
  [TASK_STATUS.APPROVE]: '#00b32a',
  [TASK_STATUS.REJECT]: '#f46b6c',
  [TASK_STATUS.CANCEL]: '#cccccc',
};

export const NODE_TYPE_COLOR: Record<number, string> = {
  [NODE_TYPE.END]: '#909398',
  [NODE_TYPE.START_USER]: ApprovalTheme.primary,
  [NODE_TYPE.USER_TASK]: ApprovalTheme.primary,
  [NODE_TYPE.TRANSACTOR]: ApprovalTheme.primary,
};

// 表单字段英文 key -> i18n key（approval.formFields.*）
export const FORM_FIELD_I18N_KEYS: Record<string, string> = {
  reason: 'reason',
  leaveType: 'leaveType',
  startTime: 'startTime',
  endTime: 'endTime',
  remark: 'remark',
  remarks: 'remarks',
  destination: 'destination',
  workDate: 'workDate',
  workHours: 'workHours',
  attendanceDate: 'attendanceDate',
  correctionTime: 'correctionTime',
  type: 'type',
  place: 'place',
  correctionType: 'correctionType',
};

// 表单信息展示顺序（备注项目紧接在结束时间后）
export const FORM_FIELD_ORDER = [
  'reason',
  'leaveType',
  'startTime',
  'endTime',
  'remark',
  'remarks',
  'destination',
  'workDate',
  'workHours',
  'attendanceDate',
  'correctionTime',
  'type',
  'place',
  'correctionType',
];

/** 更多菜单中「操作按钮」的 key、i18n key 与图标（文案由 t('approval.moreOps.*') 提供） */
export const MORE_OPERATION_DEFAULTS: Record<string, { labelKey: string; icon: string }> = {
  reject: { labelKey: 'reject', icon: 'close-circle-outline' },
  copy: { labelKey: 'copy', icon: 'copy-outline' },
  transfer: { labelKey: 'transfer', icon: 'swap-horizontal-outline' },
  delegate: { labelKey: 'delegate', icon: 'person-outline' },
  sign: { labelKey: 'sign', icon: 'person-add-outline' },
  return: { labelKey: 'return', icon: 'arrow-undo-outline' },
};

export const MORE_OPERATION_ORDER: (keyof typeof MORE_OPERATION_DEFAULTS)[] = [
  'reject',
  'copy',
  'transfer',
  'delegate',
  'sign',
  'return',
];

/** yudao-cloud 后端 buttonsSetting 的 Integer id 与 App 操作 key 的对应（1=通过由底部主按钮处理，不在此列） */
export const BACKEND_BUTTON_ID_TO_APP_KEY: Record<number, keyof typeof MORE_OPERATION_DEFAULTS> = {
  2: 'reject',
  3: 'copy',
  4: 'transfer',
  5: 'delegate',
  6: 'sign',
  7: 'return',
};
