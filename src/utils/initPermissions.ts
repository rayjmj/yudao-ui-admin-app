/**
 * App 初始化权限请求 — 商业级实现
 *
 * 对标企业微信/钉钉：首次登录后依次弹出系统授权弹窗，
 * 已授权或已拒绝的权限不再重复弹窗，整个流程每次安装只执行一次。
 *
 * 请求顺序（每项之间有足够间隔，避免 iOS 抑制连续弹窗）：
 * 1. 推送通知
 * 2. 麦克风（IM 通话/会议需要）
 * 3. 定位（考勤打卡需要）
 * 4. 网络访问（iOS 国行「无线局域网与蜂窝数据」弹窗）
 */
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { config } from '@/src/config';

const isHarmony = (Platform as { OS: string }).OS === 'harmony';

/** 标记 key — 记录是否已完成过初始化权限请求 */
const PERMISSION_INIT_DONE_KEY = '@yudao_permission_init_done';

// ---------- 内部工具 ----------

function delay(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * iOS 连续弹出两个系统授权弹窗时，第二个容易被系统抑制。
 * 间隔足够长（≥2.5s）可让前一个弹窗的 dismiss 动画完成。
 */
const DIALOG_GAP_MS = 2800;

// ---------- 各项权限请求 ----------

/** 1. 推送通知 */
async function requestPushPermission(): Promise<void> {
  if (isHarmony) {
    const { registerForPushNotificationsAsync } = await import('./notificationSetup.harmony');
    await registerForPushNotificationsAsync();
    return;
  }
  const { registerForPushNotificationsAsync } = await import('./notificationSetup');
  await registerForPushNotificationsAsync();
}

/**
 * 2. 麦克风
 * 用于 IM 语音/视频通话和会议 — 提前授权，避免首次通话时才弹窗导致体验差。
 * iOS: expo-audio requestPermission
 * Android: expo-audio requestPermission (RECORD_AUDIO)
 * 鸿蒙: 跳过（由原生侧在通话时按需请求）
 */
async function requestMicrophonePermission(): Promise<void> {
  if (isHarmony) return; // 鸿蒙 WebView 通话方案，麦克风由原生管理
  try {
    const Audio = await import('expo-audio');
    if (Audio.requestPermission) {
      await Audio.requestPermission();
    } else if ((Audio as any).Audio?.requestPermissionsAsync) {
      // expo-av 兼容路径
      await (Audio as any).Audio.requestPermissionsAsync();
    }
  } catch {
    // expo-audio 未安装或鸿蒙构建中被 shim，静默跳过
  }
}

/**
 * 3. 位置
 * 用于考勤打卡 GPS 定位。仅请求前台权限（WhenInUse）。
 */
async function requestLocationPermission(): Promise<void> {
  if (isHarmony) return; // 鸿蒙端暂不通过 expo-location 请求
  try {
    const Location = await import('expo-location');
    const { status } = await Location.getForegroundPermissionsAsync();
    if (status === 'undetermined') {
      await Location.requestForegroundPermissionsAsync();
    }
    // 已 granted 或 denied 均不再弹窗
  } catch {
    // expo-location 未安装（如鸿蒙 shim）时静默跳过
  }
}

/**
 * 4. 网络访问（iOS 国行特有）
 * 首次发起网络请求时，iOS 会弹出「是否允许使用无线局域网与蜂窝数据」。
 * 仅在 iOS 上有意义，Android/鸿蒙无此限制。
 */
export async function triggerNetworkPermissionPrompt(): Promise<void> {
  if (Platform.OS !== 'ios') return;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    await fetch(config.API_BASE_URL, {
      method: 'HEAD',
      signal: controller.signal,
    }).catch(() => {
      // 401、404、网络错误等均忽略，仅需触发网络访问以唤起系统弹窗
    });
    clearTimeout(timeout);
  } catch {
    // 忽略
  }
}

// ---------- 持久化检查 ----------

async function hasCompletedPermissionInit(): Promise<boolean> {
  try {
    const val = await AsyncStorage.getItem(PERMISSION_INIT_DONE_KEY);
    return val === '1';
  } catch {
    return false;
  }
}

async function markPermissionInitDone(): Promise<void> {
  try {
    await AsyncStorage.setItem(PERMISSION_INIT_DONE_KEY, '1');
  } catch {
    // 写入失败不影响功能，下次启动会重新请求
  }
}

// ---------- 对外入口 ----------

/** 内部锁，防止并发调用（如 _layout mount + 登录回调同时触发） */
let _running = false;

/**
 * 首次登录后的权限初始化 — 每次安装仅执行一次。
 *
 * 调用时机：登录成功后（或冷启动已有 token 时），
 * 由 _layout.tsx (iOS/Android) 和 App.harmony.tsx (鸿蒙) 统一调用。
 *
 * 行为：
 * - 已完成过（AsyncStorage 标记）→ 立即返回，不弹任何窗
 * - 未完成 → 依次请求各项权限，每项之间间隔 2.8 秒
 * - 全部完成后写入标记，后续启动不再执行
 */
export async function requestInitPermissions(): Promise<void> {
  if (_running) return;
  _running = true;
  try {
    const done = await hasCompletedPermissionInit();
    if (done) return;

    // Step 1: 推送通知
    try {
      await requestPushPermission();
    } catch {
      // 权限被拒或 SDK 不可用，继续下一项
    }

    await delay(DIALOG_GAP_MS);

    // Step 2: 麦克风
    try {
      await requestMicrophonePermission();
    } catch {
      // 继续
    }

    await delay(DIALOG_GAP_MS);

    // Step 3: 位置
    try {
      await requestLocationPermission();
    } catch {
      // 继续
    }

    await delay(DIALOG_GAP_MS);

    // Step 4: 网络访问（iOS 专属）
    try {
      await triggerNetworkPermissionPrompt();
    } catch {
      // 继续
    }

    // 全部完成，写入标记
    await markPermissionInitDone();
  } finally {
    _running = false;
  }
}

/**
 * 清除权限初始化标记 — 用于测试或重装后重新触发。
 * 也在用户主动退出登录时调用，确保下次登录时重新走授权流程。
 */
export async function resetPermissionInitFlag(): Promise<void> {
  try {
    await AsyncStorage.removeItem(PERMISSION_INIT_DONE_KEY);
  } catch {
    // 忽略
  }
}
