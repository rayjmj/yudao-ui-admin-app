/**
 * 登录页选中的国家区号（选完区号列表页返回时供登录页读取）
 */
import type { PhoneCodeItem } from '@/src/data/phoneCodes';
import { DEFAULT_PHONE_CODE } from '@/src/data/phoneCodes';

let selected: PhoneCodeItem = { ...DEFAULT_PHONE_CODE };

type Listener = (value: PhoneCodeItem) => void;
const listeners: Listener[] = [];

function notify(): void {
  listeners.forEach((fn) => fn(selected));
}

export function getPhoneCode(): PhoneCodeItem {
  return { ...selected };
}

export function setPhoneCode(item: PhoneCodeItem): void {
  selected = { ...item };
  notify();
}

export function subscribePhoneCode(listener: Listener): () => void {
  listeners.push(listener);
  return () => {
    const i = listeners.indexOf(listener);
    if (i >= 0) listeners.splice(i, 1);
  };
}
