/**
 * 语音消息时长持久化：msgId -> 秒数
 * 用于退出再进入聊天室后仍能显示时长（后端未在 attachment 回传 description 时）
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const IM_VOICE_DURATIONS_KEY = 'im_voice_durations';
const MAX_KEYS = 500; // 最多保留条数，防止无限增长

export async function getVoiceDurations(): Promise<Record<string, number>> {
  try {
    const raw = await AsyncStorage.getItem(IM_VOICE_DURATIONS_KEY);
    if (!raw) return {};
    const obj = JSON.parse(raw) as Record<string, unknown>;
    if (obj && typeof obj === 'object') {
      const result: Record<string, number> = {};
      for (const [k, v] of Object.entries(obj)) {
        if (typeof v === 'number' && v >= 0 && v <= 60) result[k] = v;
      }
      return result;
    }
  } catch {
    // ignore
  }
  return {};
}

export async function saveVoiceDurations(map: Record<string, number>): Promise<void> {
  try {
    const keys = Object.keys(map);
    if (keys.length > MAX_KEYS) {
      const entries = Object.entries(map).slice(-MAX_KEYS);
      map = Object.fromEntries(entries);
    }
    await AsyncStorage.setItem(IM_VOICE_DURATIONS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export async function setVoiceDuration(msgId: string, seconds: number): Promise<void> {
  const map = await getVoiceDurations();
  map[msgId] = Math.min(60, Math.max(0, Math.round(seconds)));
  await saveVoiceDurations(map);
}
