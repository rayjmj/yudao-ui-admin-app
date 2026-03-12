/**
 * 会议参与人选择结果 — 在 select-participants 与 online-create 之间传递
 */
import type { SystemUserVO } from '@/src/services/systemUser';

let lastResult: SystemUserVO[] | null = null;

export function setMeetingParticipantResult(users: SystemUserVO[]) {
  lastResult = users;
}

export function consumeMeetingParticipantResult(): SystemUserVO[] | null {
  const r = lastResult;
  lastResult = null;
  return r;
}
