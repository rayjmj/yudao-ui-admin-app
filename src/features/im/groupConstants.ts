/**
 * 群聊信息页常量
 */
import { Dimensions } from 'react-native';
import { rpx } from '@/constants/theme';

const { width: SCREEN_W } = Dimensions.get('window');

export const GROUP_SCREEN_WIDTH = SCREEN_W;
export const MEMBER_GRID_COLS = 6;
export const MEMBER_COLLAPSE_THRESHOLD = 18;
export const MEMBER_AVATAR_SIZE = rpx(100);
export const SECTION_MARGIN = rpx(24);
export const SECTION_RADIUS = rpx(8);
export const MEMBER_GRID_GAP = rpx(24);
