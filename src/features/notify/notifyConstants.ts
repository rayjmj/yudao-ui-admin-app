/**
 * 工作通知列表常量
 */
import { Theme } from '@/constants/theme';
import type { NotifyCategory } from '@/src/services/notify';

export const TABS: { key: 'all' | NotifyCategory; i18nKey: string }[] = [
  { key: 'all', i18nKey: 'notify.tabAll' },
  { key: 'approval', i18nKey: 'notify.tabApproval' },
  { key: 'attendance', i18nKey: 'notify.tabAttendance' },
  { key: 'report', i18nKey: 'notify.tabReport' },
  { key: 'meeting', i18nKey: 'notify.tabMeeting' },
  { key: 'other', i18nKey: 'notify.tabOther' },
];

export const CATEGORY_LABEL_KEYS: Record<NotifyCategory, string> = {
  approval: 'notify.tabApproval',
  attendance: 'notify.tabAttendance',
  report: 'notify.tabReport',
  meeting: 'notify.tabMeeting',
  other: 'notify.tabOther',
};

/** 分类标签颜色（商业风格） */
export const TAG_STYLES: Record<NotifyCategory, { bg: string; text: string }> = {
  approval: { bg: '#e8f4ff', text: '#1890ff' },
  attendance: { bg: '#e6f7ed', text: Theme.primary },
  report: { bg: '#fff7e6', text: '#fa8c16' },
  meeting: { bg: '#e6f7ff', text: '#1890ff' },
  other: { bg: '#f5f5f5', text: Theme.textSecondary },
};
