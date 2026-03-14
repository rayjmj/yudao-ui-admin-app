/**
 * 在项目内兜住 expo-keep-awake 在 Android 上的未处理 Promise 拒绝。
 * 原因：开发时 Expo 会调用 keep-awake，若当前 Activity 未就绪会抛出
 * "Unable to activate keep awake"，此处统一忽略，避免红屏。
 * 不修改 node_modules，不依赖 patch。
 *
 * 若红屏仍出现，可能是当前 RN/Hermes 未触发 global.onunhandledrejection，
 * 可考虑用 patch-package 对 node_modules/expo-keep-awake 打补丁（在
 * useKeepAwake 内对 activateKeepAwakeAsync(...).catch(() => {})）。
 *
 * 同时兜住 LiveKit 在 RN/Hermes 下的 "Closing of undefined" TypeError：
 * livekit-client 内部引用 EngineEvent.Closing 时，因模块加载顺序可能为 undefined，
 * 导致连接/断开时抛出未处理 rejection，但通话功能正常，故忽略。
 */
const KEEP_AWAKE_ERROR_MSG = 'Unable to activate keep awake';
const LIVEKIT_CLOSING_ERROR = "Closing' of undefined";

function isKeepAwakeError(reason: unknown): boolean {
  if (reason instanceof Error) return reason.message.includes(KEEP_AWAKE_ERROR_MSG);
  if (reason && typeof reason === 'object' && 'message' in reason) {
    return String((reason as { message: unknown }).message).includes(KEEP_AWAKE_ERROR_MSG);
  }
  return false;
}

function isLiveKitClosingError(reason: unknown): boolean {
  const msg = reason instanceof Error
    ? reason.message
    : (reason && typeof reason === 'object' && 'message' in reason)
      ? String((reason as { message: unknown }).message)
      : '';
  return msg.includes(LIVEKIT_CLOSING_ERROR) || msg.includes("'Closing' of undefined");
}

declare const global: typeof globalThis & {
  onunhandledrejection?: ((event: { reason?: unknown; preventDefault?: () => void }) => void) | null;
};

if (typeof global !== 'undefined') {
  const prev = global.onunhandledrejection;
  global.onunhandledrejection = function (event: { reason?: unknown; preventDefault?: () => void }) {
    if (event?.reason != null) {
      if (isKeepAwakeError(event.reason) || isLiveKitClosingError(event.reason)) {
        event.preventDefault?.();
        return;
      }
    }
    if (typeof prev === 'function') prev(event);
  };
}

export {};
