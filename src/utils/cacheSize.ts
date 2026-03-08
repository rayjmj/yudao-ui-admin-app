/**
 * 计算 AsyncStorage 缓存大小并支持清理
 * 保留 auth、必要配置；清理业务缓存
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const AUTH_KEY = '@yudao_app_auth';
const USER_PROFILE_KEY = '@yudao_app_user_profile';
const IM_CACHE_PREFIX = 'im_cache_';
const PUSH_PREFS_KEY = '@yudao_app_push_preferences';

/** 需保留的 key 前缀或完整 key */
const KEEP_KEYS = new Set([
  AUTH_KEY,
  USER_PROFILE_KEY,
  PUSH_PREFS_KEY,
  '@yudao_app_phone_code',
]);

function shouldKeep(key: string): boolean {
  if (KEEP_KEYS.has(key)) return true;
  if (key.startsWith('@yudao_app_auth')) return true;
  return false;
}

/** 估算单个 key 的字节大小（UTF-16 约 2 字节/字符） */
function estimateBytes(str: string): number {
  return str.length * 2;
}

export async function getCacheSizeBytes(): Promise<number> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    let total = 0;
    for (const key of keys) {
      if (shouldKeep(key)) continue;
      const val = await AsyncStorage.getItem(key);
      if (val) total += estimateBytes(key) + estimateBytes(val);
    }
    return total;
  } catch {
    return 0;
  }
}

export function formatCacheSize(bytes: number): string {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

export async function clearCache(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const toRemove = keys.filter((k) => !shouldKeep(k));
    await Promise.all(toRemove.map((k) => AsyncStorage.removeItem(k)));
  } catch {
    // ignore
  }
}

/** 格式化后的缓存大小，供 UI 展示 */
export async function getCacheSize(): Promise<string> {
  const bytes = await getCacheSizeBytes();
  return formatCacheSize(bytes);
}

/** 清除应用缓存（含 IM 内存缓存），保留登录态 */
export async function clearAppCache(): Promise<void> {
  try {
    const { clearImCache } = await import('@/src/services/im/imCache');
    clearImCache();
  } catch {
    // ignore
  }
  await clearCache();
}
