/**
 * 推送偏好：本地 AsyncStorage + 后端 GET/PUT /system/user/push-preferences 同步
 * 已登录时优先从后端拉取，保存时同时写本地和后端
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getPushPreferencesFromApi, savePushPreferencesToApi } from '@/src/services/pushPreferences';
import { isLoggedIn } from '@/src/store/auth';

const KEY = '@yudao_app_push_preferences';

export interface PushPreferences {
  enabled: boolean;
  sound: boolean;
  vibration: boolean;
  im: boolean;
  approval: boolean;
  attendance: boolean;
  reportReceived: boolean;
  reportCommented: boolean;
  meetingRemind: boolean;
  announcementNews: boolean;
}

export const DEFAULT_PUSH_PREFERENCES: PushPreferences = {
  enabled: true,
  sound: true,
  vibration: true,
  im: true,
  approval: true,
  attendance: true,
  reportReceived: true,
  reportCommented: true,
  meetingRemind: true,
  announcementNews: true,
};

const DEFAULTS = DEFAULT_PUSH_PREFERENCES;

function fromStorage(raw: string | null): PushPreferences {
  if (!raw) return { ...DEFAULTS };
  try {
    const parsed = JSON.parse(raw) as Partial<PushPreferences>;
    return { ...DEFAULTS, ...parsed };
  } catch {
    return { ...DEFAULTS };
  }
}

/** 获取推送偏好：已登录时先请求后端，失败则用本地 */
export async function getPushPreferences(): Promise<PushPreferences> {
  if (isLoggedIn()) {
    const api = await getPushPreferencesFromApi();
    if (api) {
      await AsyncStorage.setItem(KEY, JSON.stringify(api));
      return api;
    }
  }
  const raw = await AsyncStorage.getItem(KEY);
  return fromStorage(raw);
}

export interface SetPushPreferencesResult {
  /** 本地保存是否成功 */
  localOk: boolean;
  /** 后端同步是否成功（未登录时为 true） */
  apiOk: boolean;
}

/** 保存推送偏好：写本地，已登录时同步到后端 */
export async function setPushPreferences(prefs: Partial<PushPreferences>): Promise<SetPushPreferencesResult> {
  const current = await getPushPreferences();
  const next = { ...current, ...prefs };
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
  const localOk = true;
  if (!isLoggedIn()) {
    return { localOk, apiOk: true };
  }
  const apiOk = await savePushPreferencesToApi(next);
  return { localOk, apiOk };
}
