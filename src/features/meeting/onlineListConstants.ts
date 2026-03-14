/**
 * 在线会议列表常量
 */
import { rpx } from '@/constants/theme';

export const STATUS_FILTERS = ['ALL', 'SCHEDULED', 'ONGOING', 'ENDED', 'CANCELLED'] as const;

export const SELECTED_BG = '#ecf5ff';
export const SELECTED_COLOR = '#409eff';
export const TRIGGER_TEXT_COLOR = '#909399';

export const FILTER_OPTIONS: { key: string; icon: string }[] = [
  { key: 'ALL', icon: 'list' },
  { key: 'SCHEDULED', icon: 'calendar' },
  { key: 'ONGOING', icon: 'play-circle-o' },
  { key: 'ENDED', icon: 'check-circle-o' },
  { key: 'CANCELLED', icon: 'times-circle-o' },
];

export const STATUS_COLORS: Record<string, string> = {
  SCHEDULED: '#3498db',
  ONGOING: '#27ae60',
  ENDED: '#95a5a6',
  CANCELLED: '#e74c3c',
};

export const STATUS_BG: Record<string, string> = {
  SCHEDULED: '#ebf5fb',
  ONGOING: '#eafaf1',
  ENDED: '#f4f4f4',
  CANCELLED: '#fdedec',
};

export function getDropdownWidth(screenWidth: number): number {
  const base = rpx(280);
  const maxByScreen = Math.min(screenWidth * 0.44, 260);
  return Math.round(Math.min(base, Math.max(160, maxByScreen)));
}
