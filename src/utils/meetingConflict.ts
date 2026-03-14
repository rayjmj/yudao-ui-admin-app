/**
 * 会议/通话冲突处理 — 主动发起/加入时，若已有会议则弹窗确认
 * 同一会议/通话不弹窗，仅展开
 * 使用 RN Modal 而非 Alert，避免原生弹窗导致 WebView 失焦、小窗被误关
 */
import type { MeetingContextValue } from '@/src/contexts/MeetingContext';
import type { MeetingParams } from '@/src/contexts/MeetingContext';

let confirmingRef = false;
let lastDismissAt = 0;

export const DISMISS_COOLDOWN_MS = 1500;

/** 是否处于冲突弹窗关闭后的冷却期内（此期间内再次点击不会弹窗，用于鸿蒙端禁用按钮） */
export function isInConflictModalCooldown(): boolean {
  return lastDismissAt > 0 && Date.now() - lastDismissAt < DISMISS_COOLDOWN_MS;
}

/** 判断是否为同一会议或通话（供鸿蒙端「仅在不同会议且冷却期内禁用按钮」使用） */
export function isSameMeetingOrCall(current: MeetingParams | null, newParams: MeetingParams): boolean {
  if (!current) return false;
  if (current.type === 'meeting' && newParams.type === 'meeting') {
    return String(current.meetingId ?? '') === String(newParams.meetingId ?? '');
  }
  if (current.type === 'call' && newParams.type === 'call') {
    return String(current.callId ?? '') === String(newParams.callId ?? '');
  }
  return false;
}

/**
 * 下一次调用 confirmReplaceAndStartMeeting 是否会真正弹出冲突框。
 * 用于鸿蒙端：仅在实际会弹窗时才对按钮做冷却，避免弹窗关闭后短时间内再次点击又进入冷却。
 */
export function willShowConflictModal(
  meetingCtx: MeetingContextValue | null | undefined,
  newParams: MeetingParams,
): boolean {
  if (!meetingCtx) return false;
  if (confirmingRef) return false;
  if (Date.now() - lastDismissAt < DISMISS_COOLDOWN_MS) return false;
  if (!meetingCtx.state.active) return false;
  if (isSameMeetingOrCall(meetingCtx.state.params, newParams)) return false;
  return true;
}

/**
 * 在已有会议时，执行「结束当前并开始新会议」的确认流程。
 * 若为同一会议/通话则仅展开，不弹窗；若无会议则直接 startMeeting；若有不同会议则弹窗确认。
 * @returns true 表示已处理（已开始、同会议展开、或用户确认替换），false 表示用户取消
 */
export function confirmReplaceAndStartMeeting(
  meetingCtx: MeetingContextValue | null | undefined,
  newParams: MeetingParams,
  t: (key: string) => string,
): Promise<boolean> {
  if (!meetingCtx) {
    return Promise.resolve(false);
  }
  if (confirmingRef) {
    return Promise.resolve(false);
  }
  if (Date.now() - lastDismissAt < DISMISS_COOLDOWN_MS) {
    return Promise.resolve(false);
  }
  const hasActiveMeeting = meetingCtx.state.active;
  const currentParams = meetingCtx.state.params;

  if (!hasActiveMeeting) {
    meetingCtx.startMeeting(newParams);
    return Promise.resolve(true);
  }

  // 同一会议/通话：仅展开，不弹窗，不结束
  if (isSameMeetingOrCall(currentParams, newParams)) {
    meetingCtx.expandMeeting();
    return Promise.resolve(true);
  }

  confirmingRef = true;
  return meetingCtx
    .showConflictModal({
      title: t('im.outgoingCallConflictTitle'),
      message: t('im.outgoingCallConflictMessage'),
      endAndJoinText: t('im.endCurrentAndJoin'),
      stayText: t('im.stayInCurrentMeeting'),
      onEndAndJoin: () => {
        try {
          meetingCtx?.endMeeting();
          meetingCtx?.startMeeting(newParams);
        } catch (e) {
          if (__DEV__) console.warn('[meetingConflict] onEndAndJoin error:', e);
        }
      },
      onStay: () => {},
    })
    .finally(() => {
      confirmingRef = false;
      lastDismissAt = Date.now();
    });
}
