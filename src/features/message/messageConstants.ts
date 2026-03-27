/**
 * 消息 Tab 常量
 */
import { Easing } from 'react-native';
import { rpx } from '@/constants/theme';

export const MIN_LOAD_INTERVAL_MS = 15000;
export const LOAD_RETRY_DELAYS_MS = [600, 1600];

export const IM_HIDDEN_RIDS_KEY = 'im_hidden_rids';

export const SELECTED_BG = '#ecf5ff';
export const SELECTED_COLOR = '#409eff';
export const TRIGGER_TEXT_COLOR = '#909399';
export const PAGE_BG_NEAR_WHITE = '#f7f8fa';
export const FILTER_BORDER_COLOR = '#e8e9eb';

export const FILTER_OPTION_KEYS: { key: string; i18nKey: string; icon: string; badge?: boolean }[] = [
  { key: 'all', i18nKey: 'filterAll', icon: 'comments-o', badge: true },
  { key: 'unread', i18nKey: 'filterUnread', icon: 'square-o', badge: true },
  { key: 'at', i18nKey: 'filterAt', icon: 'at' },
  { key: 'single', i18nKey: 'filterSingle', icon: 'user-o' },
  { key: 'group', i18nKey: 'filterGroup', icon: 'users' },
];

export const SWIPE_ACTION_WIDTH = rpx(320);
export const SWIPE_BTN_WIDTHS = [rpx(120), rpx(110), rpx(90)] as const;
export const SWIPE_ACTION_COLORS = ['#409eff', '#e6a23c', '#f56c6c'] as const;
export const SWIPE_ANIM_DURATION = 200;
export const SWIPE_EASING = Easing.out(Easing.cubic);
export const SWIPE_OPEN_THRESHOLD = 0.4;
