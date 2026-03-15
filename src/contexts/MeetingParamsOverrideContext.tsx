/**
 * MeetingParamsOverrideContext — 当会议/通话由 MeetingFloatingOverlay 渲染时，
 * 提供 params 覆盖 useLocalSearchParams，以及 onEnd/onMinimize 回调
 */
import React, { createContext, useContext } from 'react';
import type { MeetingParams } from './MeetingContext';

export type MeetingParamsOverrideValue = {
  params: MeetingParams;
  /** 结束通话/会议。仅当 userInitiated === true 时会发送 call_ended/group_call_ended 到会话，避免对方挂断/断线时误发一条新记录 */
  onEnd: (userInitiated?: boolean) => void;
  onMinimize: () => void;
  isOverlay: true;
} | null;

const MeetingParamsOverrideContext = createContext<MeetingParamsOverrideValue>(null);

export function useMeetingParamsOverride() {
  return useContext(MeetingParamsOverrideContext);
}

export const MeetingParamsOverrideProvider = MeetingParamsOverrideContext.Provider;
