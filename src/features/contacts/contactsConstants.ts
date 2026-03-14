/**
 * 通讯录常量
 */
import { rpx } from '@/constants/theme';

/** 首字母（A-Z、#），# 放最下面 */
export const LETTERS = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M',
  'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', '#',
];

/** 商业蓝 */
export const ACCENT = '#1890ff';

/** 拼音检索条整体下移距离，避免压住顶部列表内容 */
export const LETTER_INDEX_TOP_OFFSET = rpx(180);
