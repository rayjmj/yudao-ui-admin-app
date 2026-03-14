/**
 * 会议挂断回调存储 — 避免在 AppStorage 中存 function（ArkUI 不允许）
 * 供 MeetingTurboModule 注册、HarmonyMeetingBridge 调用
 */
let meetingOnEndCallback: (() => void) | null = null;

export function setMeetingOnEndCallback(cb: () => void): void {
  meetingOnEndCallback = cb;
}

export function getAndClearMeetingOnEndCallback(): (() => void) | null {
  const cb = meetingOnEndCallback;
  meetingOnEndCallback = null;
  return cb;
}

export function clearMeetingOnEndCallback(): void {
  meetingOnEndCallback = null;
}
