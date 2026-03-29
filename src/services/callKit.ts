/**
 * CallKit (iOS) / ConnectionService (Android) 集成服务
 *
 * 提供系统级来电 UI：
 * - iOS：CallKit 在锁屏/后台显示系统来电界面
 * - Android：ConnectionService 显示来电通知（全屏 Intent）
 *
 * 使用方式：
 * 1. 安装原生模块：npm install react-native-callkeep
 * 2. iOS 需要配置 VoIP Push Certificate 并启用 PushKit
 * 3. Android 需要在 AndroidManifest.xml 注册 ConnectionService
 *
 * 当前为代码框架层，不强依赖 react-native-callkeep 包：
 * - 包已安装时：自动启用系统来电 UI
 * - 包未安装时：静默降级为应用内来电页面（现有逻辑）
 */
import { Platform } from "react-native";

/** CallKeep 模块类型（来自 react-native-callkeep） */
interface CallKeepModule {
  setup: (options: Record<string, unknown>) => Promise<boolean>;
  displayIncomingCall: (
    uuid: string,
    handle: string,
    localizedCallerName: string,
    handleType?: string,
    hasVideo?: boolean,
  ) => void;
  reportConnectingOutgoingCallWithUUID: (uuid: string) => void;
  reportConnectedOutgoingCallWithUUID: (uuid: string) => void;
  endCall: (uuid: string) => void;
  endAllCalls: () => void;
  setAvailable: (available: boolean) => void;
  addEventListener: (event: string, handler: (...args: any[]) => void) => void;
  removeEventListener: (event: string) => void;
  isCallActive: (uuid: string) => Promise<boolean>;
}

let RNCallKeep: CallKeepModule | null = null;
let initialized = false;

/** 尝试加载 react-native-callkeep 包，不存在则返回 null */
function getCallKeep(): CallKeepModule | null {
  if (RNCallKeep) return RNCallKeep;
  try {
    RNCallKeep = require("react-native-callkeep").default as CallKeepModule;
    return RNCallKeep;
  } catch {
    return null;
  }
}

/** CallKit 是否可用（包已安装 + 平台支持） */
export function isCallKitAvailable(): boolean {
  // Android 上 react-native-callkeep 在新架构下有 TurboModule 冲突，暂时禁用
  if (Platform.OS === "android") return false;
  if ((Platform.OS as string) === "harmony") return false;
  return getCallKeep() !== null;
}

/** 初始化 CallKit（App 启动后调用一次） */
export async function setupCallKit(): Promise<boolean> {
  // Android 禁用 CallKit，避免 TurboModule 冲突
  if (Platform.OS === "android") return false;
  if (initialized) return true;
  const ck = getCallKeep();
  if (!ck) return false;

  try {
    const result = await ck.setup({
      ios: {
        appName: "云效",
        maximumCallGroups: 1,
        maximumCallsPerCallGroup: 1,
        supportsVideo: true,
        includesCallsInRecents: true,
      },
      android: {
        alertTitle: "权限请求",
        alertDescription: "需要电话管理权限以在来电时显示系统界面",
        cancelButton: "取消",
        okButton: "确认",
        additionalPermissions: [],
        selfManaged: true,
      },
    });
    initialized = result !== false;
    if (initialized) {
      ck.setAvailable(true);
    }
    return initialized;
  } catch {
    return false;
  }
}

/** 生成来电 UUID（基于 callId 保持幂等） */
function callUuid(callId: number): string {
  // 固定格式 UUID，基于 callId 保证同一个来电 ID 一致
  const hex = callId.toString(16).padStart(8, "0");
  return `00000000-0000-4000-8000-${hex.padStart(12, "0")}`;
}

// 维护活跃的来电 UUID → callId 映射
const activeCallMap = new Map<string, number>();

/**
 * 显示系统来电 UI
 *
 * @param callId   后端来电 ID
 * @param callerName 来电人名字
 * @param hasVideo 是否视频通话
 */
export function displayIncomingCall(
  callId: number,
  callerName: string,
  hasVideo: boolean,
): string | null {
  const ck = getCallKeep();
  if (!ck || !initialized) return null;

  const uuid = callUuid(callId);
  activeCallMap.set(uuid, callId);

  try {
    ck.displayIncomingCall(
      uuid,
      String(callId),
      callerName || "未知来电",
      "generic",
      hasVideo,
    );
    return uuid;
  } catch {
    activeCallMap.delete(uuid);
    return null;
  }
}

/**
 * 报告通话已接通（CallKit 更新 UI 状态）
 */
export function reportCallConnected(callId: number): void {
  const ck = getCallKeep();
  if (!ck || !initialized) return;

  const uuid = callUuid(callId);
  try {
    ck.reportConnectedOutgoingCallWithUUID(uuid);
  } catch {
    /* ignore */
  }
}

/**
 * 结束来电（CallKit 关闭系统 UI）
 */
export function endCallKitCall(callId: number): void {
  const ck = getCallKeep();
  if (!ck || !initialized) return;

  const uuid = callUuid(callId);
  activeCallMap.delete(uuid);
  try {
    ck.endCall(uuid);
  } catch {
    /* ignore */
  }
}

/**
 * 结束所有通话
 */
export function endAllCallKitCalls(): void {
  const ck = getCallKeep();
  if (!ck || !initialized) return;

  activeCallMap.clear();
  try {
    ck.endAllCalls();
  } catch {
    /* ignore */
  }
}

export type CallKitEventHandlers = {
  onAnswerCall?: (callId: number) => void;
  onEndCall?: (callId: number) => void;
};

/**
 * 注册 CallKit 事件监听（在来电上下文中调用）
 *
 * - answerCall：用户在系统 UI 点击接听
 * - endCall：用户在系统 UI 点击拒绝/挂断
 *
 * @returns 清理函数
 */
export function registerCallKitListeners(
  handlers: CallKitEventHandlers,
): () => void {
  const ck = getCallKeep();
  if (!ck || !initialized) return () => {};

  const onAnswer = ({ callUUID }: { callUUID: string }) => {
    const cid = activeCallMap.get(callUUID);
    if (cid && handlers.onAnswerCall) {
      handlers.onAnswerCall(cid);
    }
  };

  const onEnd = ({ callUUID }: { callUUID: string }) => {
    const cid = activeCallMap.get(callUUID);
    activeCallMap.delete(callUUID);
    if (cid && handlers.onEndCall) {
      handlers.onEndCall(cid);
    }
  };

  ck.addEventListener("answerCall", onAnswer);
  ck.addEventListener("endCall", onEnd);

  return () => {
    ck.removeEventListener("answerCall");
    ck.removeEventListener("endCall");
  };
}
