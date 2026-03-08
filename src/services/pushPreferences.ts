/**
 * 推送偏好 API：与后端 GET/PUT /system/user/push-preferences 同步
 */
import { get, put } from './api';
import type { PushPreferences } from '@/src/utils/pushPreferences';

/** 后端返回格式（0/1 数字） */
export interface PushPreferencesApiVO {
  enabled?: number;
  sound?: number;
  vibration?: number;
  im?: number;
  approval?: number;
  attendance?: number;
  reportReceived?: number;
  reportCommented?: number;
  meetingRemind?: number;
  announcementNews?: number;
}

function toAppPrefs(vo: PushPreferencesApiVO | null): PushPreferences | null {
  if (!vo) return null;
  return {
    enabled: (vo.enabled ?? 1) === 1,
    sound: (vo.sound ?? 1) === 1,
    vibration: (vo.vibration ?? 1) === 1,
    im: (vo.im ?? 1) === 1,
    approval: (vo.approval ?? 1) === 1,
    attendance: (vo.attendance ?? 1) === 1,
    reportReceived: (vo.reportReceived ?? 1) === 1,
    reportCommented: (vo.reportCommented ?? 1) === 1,
    meetingRemind: (vo.meetingRemind ?? 1) === 1,
    announcementNews: (vo.announcementNews ?? 1) === 1,
  };
}

function toApiVO(prefs: Partial<PushPreferences>): PushPreferencesApiVO {
  const toNum = (v: boolean | undefined, def: number) =>
    v === undefined ? def : v ? 1 : 0;
  return {
    enabled: toNum(prefs.enabled, 1),
    sound: toNum(prefs.sound, 1),
    vibration: toNum(prefs.vibration, 1),
    im: toNum(prefs.im, 1),
    approval: toNum(prefs.approval, 1),
    attendance: toNum(prefs.attendance, 1),
    reportReceived: toNum(prefs.reportReceived, 1),
    reportCommented: toNum(prefs.reportCommented, 1),
    meetingRemind: toNum(prefs.meetingRemind, 1),
    announcementNews: toNum(prefs.announcementNews, 1),
  };
}

/** 从后端获取推送偏好（需登录） */
export async function getPushPreferencesFromApi(): Promise<PushPreferences | null> {
  try {
    const vo = await get<PushPreferencesApiVO>('/system/user/push-preferences');
    return toAppPrefs(vo);
  } catch {
    return null;
  }
}

const API_RETRY_COUNT = 2;
const API_RETRY_DELAY_MS = 500;

/** 保存推送偏好到后端（需登录），失败时重试最多 2 次 */
export async function savePushPreferencesToApi(
  prefs: Partial<PushPreferences>
): Promise<boolean> {
  for (let attempt = 0; attempt <= API_RETRY_COUNT; attempt++) {
    try {
      await put('/system/user/push-preferences', toApiVO(prefs));
      return true;
    } catch {
      if (attempt < API_RETRY_COUNT) {
        await new Promise((r) => setTimeout(r, API_RETRY_DELAY_MS));
      } else {
        return false;
      }
    }
  }
  return false;
}
