/**
 * 在项目内兜住 expo-keep-awake 在 Android 上的未处理 Promise 拒绝。
 * 原因：开发时 Expo 会调用 keep-awake，若当前 Activity 未就绪会抛出
 * "Unable to activate keep awake"，此处统一忽略，避免红屏。
 * 不修改 node_modules，不依赖 patch。
 *
 * 若红屏仍出现，可能是当前 RN/Hermes 未触发 global.onunhandledrejection，
 * 可考虑用 patch-package 对 node_modules/expo-keep-awake 打补丁（在
 * useKeepAwake 内对 activateKeepAwakeAsync(...).catch(() => {})）。
 */
const KEEP_AWAKE_ERROR_MSG = 'Unable to activate keep awake';

function isKeepAwakeError(reason: unknown): boolean {
  if (reason instanceof Error) return reason.message.includes(KEEP_AWAKE_ERROR_MSG);
  if (reason && typeof reason === 'object' && 'message' in reason) {
    return String((reason as { message: unknown }).message).includes(KEEP_AWAKE_ERROR_MSG);
  }
  return false;
}

declare const global: typeof globalThis & {
  onunhandledrejection?: ((event: { reason?: unknown; preventDefault?: () => void }) => void) | null;
};

if (typeof global !== 'undefined') {
  const prev = global.onunhandledrejection;
  global.onunhandledrejection = function (event: { reason?: unknown; preventDefault?: () => void }) {
    if (event?.reason != null && isKeepAwakeError(event.reason)) {
      event.preventDefault?.();
      return;
    }
    if (typeof prev === 'function') prev(event);
  };
}

export {};
