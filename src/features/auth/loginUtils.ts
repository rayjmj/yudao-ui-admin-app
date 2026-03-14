/**
 * 登录页面工具函数
 */

import type { PhoneCodeItem } from '@/src/data/phoneCodes';

/** 格式化完整手机号：国家码 + 手机号，去除非数字 */
export function formatFullMobile(phoneCountry: PhoneCodeItem, mobile: string): string {
  return (phoneCountry.code + mobile.trim()).replace(/\D/g, '');
}
