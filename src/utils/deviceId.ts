/**
 * 设备唯一标识管理（单设备登录）
 * 生成规则：UUID v4 + 持久化存储，卸载重装后重新生成
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeModules, Platform } from 'react-native';

const DEVICE_ID_KEY = '@yudao_device_id';
const DEVICE_NAME_KEY = '@yudao_device_name';

let cachedDeviceId: string | null = null;
let cachedDeviceName: string | null = null;

/**
 * 生成 UUID v4
 */
function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * 获取设备名称（用于后端展示"在 iPhone 15 Pro 上登录"）
 */
async function getDeviceName(): Promise<string> {
  if (cachedDeviceName) return cachedDeviceName;

  try {
    const stored = await AsyncStorage.getItem(DEVICE_NAME_KEY);
    if (stored) {
      cachedDeviceName = stored;
      return stored;
    }
  } catch {
    // ignore
  }

  // 首次生成：根据平台生成默认名称
  let name = 'Unknown Device';
  if (Platform.OS === 'ios') {
    name = 'iPhone';
  } else if (Platform.OS === 'android') {
    name = 'Android Device';
  } else if ((Platform.OS as string) === 'harmony') {
    name = 'HarmonyOS Device';
  }

  // 可选：集成 react-native-device-info 获取真实设备型号
  try {
    const rnDeviceInfo = (NativeModules as any)?.RNDeviceInfo;
    if (rnDeviceInfo) {
      const DeviceInfo = require('react-native-device-info');
      if (DeviceInfo?.getDeviceName) {
        const realName = await DeviceInfo.getDeviceName();
        if (realName) name = realName;
      } else if (DeviceInfo?.getModel) {
        name = DeviceInfo.getModel();
      }
    }
  } catch {
    // react-native-device-info 未安装，使用默认名称
  }

  cachedDeviceName = name;
  AsyncStorage.setItem(DEVICE_NAME_KEY, name).catch(() => {});
  return name;
}

/**
 * 获取设备唯一标识（持久化，卸载重装后重新生成）
 */
export async function getDeviceId(): Promise<string> {
  if (cachedDeviceId) return cachedDeviceId;

  try {
    const stored = await AsyncStorage.getItem(DEVICE_ID_KEY);
    if (stored) {
      cachedDeviceId = stored;
      return stored;
    }
  } catch {
    // ignore
  }

  // 首次生成
  const newId = generateUUID();
  cachedDeviceId = newId;
  AsyncStorage.setItem(DEVICE_ID_KEY, newId).catch(() => {});
  return newId;
}

/**
 * 获取设备信息（登录时使用）
 */
export async function getDeviceInfo(): Promise<{
  deviceId: string;
  deviceName: string;
  deviceType: string;
}> {
  const [deviceId, deviceName] = await Promise.all([getDeviceId(), getDeviceName()]);
  return {
    deviceId,
    deviceName,
    deviceType: (Platform.OS as string) === 'harmony' ? 'harmony' : Platform.OS,
  };
}

/**
 * 清除设备 ID（仅用于测试，生产环境不应调用）
 */
export async function clearDeviceId(): Promise<void> {
  cachedDeviceId = null;
  cachedDeviceName = null;
  await Promise.all([
    AsyncStorage.removeItem(DEVICE_ID_KEY),
    AsyncStorage.removeItem(DEVICE_NAME_KEY),
  ]);
}
