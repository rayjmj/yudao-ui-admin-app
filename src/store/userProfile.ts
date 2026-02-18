/**
 * 当前登录用户资料缓存（侧边栏等用本地缓存，不每次请求后台）
 * 登录成功后写入；启动时从 AsyncStorage 恢复；登出时清空。
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { UserProfile } from '@/src/services/user';

const CACHE_KEY = '@yudao_app_user_profile';

let cachedProfile: UserProfile | null = null;

export function getCachedUserProfile(): UserProfile | null {
  return cachedProfile;
}

export async function setCachedUserProfile(profile: UserProfile | null): Promise<void> {
  cachedProfile = profile;
  if (profile != null) {
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(profile));
  } else {
    try {
      await AsyncStorage.removeItem(CACHE_KEY);
    } catch {
      // ignore
    }
  }
}

/** 从本地存储恢复用户资料（App 启动时在 initAuthFromStorage 之后调用） */
export async function initUserProfileFromStorage(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (raw && raw.trim()) {
      const profile = JSON.parse(raw) as UserProfile;
      if (profile && typeof profile.id === 'number' && profile.nickname != null) {
        cachedProfile = profile;
        return;
      }
    }
  } catch {
    // ignore
  }
  cachedProfile = null;
}

/** 登出时清空（由 clearAuth 调用） */
export async function clearUserProfile(): Promise<void> {
  cachedProfile = null;
  try {
    await AsyncStorage.removeItem(CACHE_KEY);
  } catch {
    // ignore
  }
}
