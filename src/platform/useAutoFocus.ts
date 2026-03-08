/**
 * 鸿蒙端不自动呼起键盘：autoFocus 在鸿蒙上强制为 false，其他平台按原值。
 */
import { Platform } from 'react-native';

/** 鸿蒙端统一禁用自动聚焦，避免页面进入时键盘自动弹出 */
export function resolveAutoFocus(wantAutoFocus?: boolean): boolean {
  if ((Platform.OS as string) === 'harmony') return false;
  return !!wantAutoFocus;
}
