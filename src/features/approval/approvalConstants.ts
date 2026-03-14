/**
 * 审批页面常量
 */
import type { ProcessDefinitionItem } from '@/src/services/bpm/definition';

export type BottomTab = 'start' | 'myApproval' | 'submitted';

export const BOTTOM_TABS_KEYS: { key: BottomTab; labelKey: string; icon: string; iconActive: string }[] = [
  { key: 'start', labelKey: 'approval.tabs.start', icon: 'plus-square-o', iconActive: 'plus-square-o' },
  { key: 'myApproval', labelKey: 'approval.tabs.myApproval', icon: 'clipboard', iconActive: 'clipboard' },
  { key: 'submitted', labelKey: 'approval.tabs.submitted', icon: 'list-alt', iconActive: 'list-alt' },
];

export type ApprovalSubTab = 'pending' | 'done' | 'cc';

export const PROCESS_ICON_MAP: Record<string, { iconName: string; color: string }> = {
  attendance_leave: { iconName: 'calendar-o', color: '#4096ff' },
  attendance_outside: { iconName: 'building-o', color: '#4096ff' },
  attendance_trip: { iconName: 'plane', color: '#597ef7' },
  attendance_overtime: { iconName: 'clock-o', color: '#2f54eb' },
  attendance_correction: { iconName: 'pencil-square-o', color: '#1890ff' },
};

export const DEFAULT_COLORS = ['#4096ff', '#69b1ff', '#597ef7', '#2f54eb', '#1890ff'];
export const DEFAULT_ICON = 'list-alt';

export const PROCESS_INSTANCE_STATUS_OPTIONS = (t: (k: string) => string) => [
  { label: t('approval.status.all'), value: undefined as number | undefined },
  { label: t('approval.status.pending'), value: 1 },
  { label: t('approval.status.approved'), value: 2 },
  { label: t('approval.status.rejected'), value: 3 },
  { label: t('approval.status.cancelled'), value: 4 },
];

export const DONE_STATUS_OPTIONS = (t: (k: string) => string) => [
  { label: t('approval.status.all'), value: undefined as number | undefined },
  { label: t('approval.status.approved'), value: 2 },
  { label: t('approval.status.rejectedShort'), value: 3 },
];

export const CC_READ_OPTIONS = (t: (k: string) => string) => [
  { label: t('approval.status.all'), value: 'all' as const },
  { label: t('common.read'), value: 'read' as const },
  { label: t('common.unread'), value: 'unread' as const },
];

export function getDefinitionStyle(def: ProcessDefinitionItem, index: number): { iconName: string; color: string } {
  const mapped = PROCESS_ICON_MAP[def.key];
  if (mapped) return mapped;
  return {
    iconName: DEFAULT_ICON,
    color: DEFAULT_COLORS[index % DEFAULT_COLORS.length],
  };
}
