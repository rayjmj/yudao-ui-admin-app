/**
 * 会议/通话中自动拒接来电设置
 * AsyncStorage key: im_auto_reject_when_busy
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'im_auto_reject_when_busy';

export async function getAutoRejectWhenBusy(): Promise<boolean> {
  try {
    const v = await AsyncStorage.getItem(KEY);
    return v === 'true';
  } catch {
    return false;
  }
}

export async function setAutoRejectWhenBusy(value: boolean): Promise<void> {
  await AsyncStorage.setItem(KEY, value ? 'true' : 'false');
}
