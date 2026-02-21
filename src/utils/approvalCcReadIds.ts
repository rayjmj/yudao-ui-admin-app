/**
 * 抄送我 - 阅读状态：本地持久化已读任务 id，用于「阅读状态」筛选与未读角标
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const CC_READ_IDS_KEY = 'approval_cc_read_ids';

export async function getApprovalCcReadIds(): Promise<Set<string>> {
  try {
    const raw = await AsyncStorage.getItem(CC_READ_IDS_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw) as unknown;
    if (!Array.isArray(arr)) return new Set();
    return new Set(arr.filter((x) => typeof x === 'string'));
  } catch {
    return new Set();
  }
}

export async function markApprovalCcAsRead(taskId: string): Promise<void> {
  try {
    const set = await getApprovalCcReadIds();
    set.add(taskId);
    await AsyncStorage.setItem(CC_READ_IDS_KEY, JSON.stringify([...set]));
  } catch {
    // ignore
  }
}

export async function setApprovalCcReadIds(ids: string[]): Promise<void> {
  try {
    await AsyncStorage.setItem(CC_READ_IDS_KEY, JSON.stringify(ids));
  } catch {
    // ignore
  }
}
