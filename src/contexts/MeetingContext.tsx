/**
 * MeetingContext — 会议/通话全局状态，支持 App 内小窗与系统 PiP
 * iOS/Android/鸿蒙: 均使用 RN Overlay 渲染，拖拽/点击展开/结束体验一致
 */
import React, { createContext, useContext, useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { Platform, DeviceEventEmitter, AppState, InteractionManager, type AppStateStatus } from 'react-native';
import { setTabJustSwitched } from '@/src/utils/tabSwitchGuard';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MeetingNative } from '@/src/platform/MeetingNativeModule';

const PREFER_SYSTEM_PIP_KEY = '@yudao_meeting_prefer_system_pip';

export type MeetingParams = {
  type: 'meeting' | 'call';
  roomName: string;
  token: string;
  serverUrl: string;
  mode: 'audio' | 'video';
  title?: string;
  meetingId?: string;
  callId?: string;
  conversationId?: string;
  otherName?: string;
  isGroupCall?: string;
  [key: string]: string | number | undefined;
};

export type MinimizeMode = 'overlay' | 'system-pip';

/** 鸿蒙通话进行中时的 callId/conversationId，用于订阅 call_rejected */
export type HarmonyActiveCall = { callId: number; conversationId: string } | null;

type MeetingState = {
  active: boolean;
  minimized: boolean;
  params: MeetingParams | null;
  roomRef: unknown | null;
  minimizeMode: MinimizeMode;
  /** 鸿蒙：通话中，用于 call_rejected 时结束 */
  harmonyActiveCall: HarmonyActiveCall;
  /** 通话开始时间戳（ms），用于小窗计时；由 H5 call-connected 上报 */
  meetingStartTimeMs: number;
};

export type ShowConflictModalOptions = {
  title: string;
  message: string;
  endAndJoinText: string;
  stayText: string;
  onEndAndJoin: () => void;
  onStay: () => void;
};

type MeetingDispatchValue = {
  startMeeting: (params: MeetingParams) => void | Promise<void | { navigated: true }>;
  minimizeMeeting: () => void;
  expandMeeting: () => void;
  endMeeting: () => void;
  setRoomRef: (ref: unknown | null) => void;
  setMinimizeMode: (mode: MinimizeMode) => void;
  setMeetingStartTimeMs: (ms: number) => void;
  setPreferSystemPiP: (v: boolean) => void;
  showConflictModal: (options: ShowConflictModalOptions) => Promise<boolean>;
  onConflictEndAndJoin: () => void;
  onConflictStay: () => void;
  addLocallyEndedCallId: (callId: number) => void;
};

type MeetingStateValue = {
  state: MeetingState;
  preferSystemPiP: boolean;
  conflictModal: ShowConflictModalOptions | null;
  locallyEndedCallIds: Set<number>;
};

export type MeetingContextValue = MeetingStateValue & MeetingDispatchValue;

const MeetingContext = createContext<MeetingContextValue | null>(null);
const MeetingStateContext = createContext<MeetingStateValue | null>(null);
const MeetingDispatchContext = createContext<MeetingDispatchValue | null>(null);

const isHarmony = (Platform.OS as string) === 'harmony';

export function useMeetingContext() {
  const ctx = useContext(MeetingContext);
  if (!ctx && !isHarmony) {
    throw new Error('useMeetingContext must be used within MeetingProvider');
  }
  return ctx;
}

export function useMeetingContextOptional() {
  return useContext(MeetingContext);
}

/** Read-only state — components that only read state won't re-render on dispatch changes */
export function useMeetingState() {
  return useContext(MeetingStateContext);
}

/** Actions only — components that only dispatch won't re-render on state changes */
export function useMeetingDispatch() {
  return useContext(MeetingDispatchContext);
}

export function MeetingProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<MeetingState>({
    active: false,
    minimized: false,
    params: null,
    roomRef: null,
    minimizeMode: 'overlay',
    harmonyActiveCall: null,
    meetingStartTimeMs: 0,
  });
  const [preferSystemPiP, setPreferSystemPiPState] = useState(false);
  const [conflictModal, setConflictModal] = useState<ShowConflictModalOptions | null>(null);
  const conflictResolveRef = useRef<((value: boolean) => void) | null>(null);
  const [locallyEndedList, setLocallyEndedList] = useState<number[]>([]);
  const addLocallyEndedCallId = useCallback((callId: number) => {
    if (callId <= 0) return;
    setLocallyEndedList((prev) => [...prev.filter((id) => id !== callId), callId].slice(-50));
  }, []);
  const locallyEndedCallIds = useMemo(() => new Set(locallyEndedList), [locallyEndedList]);

  const showConflictModal = useCallback((options: ShowConflictModalOptions) => {
    setTabJustSwitched();
    return new Promise<boolean>((resolve) => {
      conflictResolveRef.current = resolve;
      setConflictModal(options);
    });
  }, []);

  const handleConflictEndAndJoin = useCallback(() => {
    if (!conflictModal) return;
    const opts = conflictModal;
    setConflictModal(null);
    conflictResolveRef.current?.(true);
    conflictResolveRef.current = null;
    setTabJustSwitched();
    InteractionManager.runAfterInteractions(() => {
      try {
        opts.onEndAndJoin();
      } catch (e) {
        if (__DEV__) console.warn('[MeetingContext] onEndAndJoin error:', e);
      }
    });
  }, [conflictModal]);

  const handleConflictStay = useCallback(() => {
    if (!conflictModal) return;
    const opts = conflictModal;
    setConflictModal(null);
    conflictResolveRef.current?.(false);
    conflictResolveRef.current = null;
    setTabJustSwitched();
    InteractionManager.runAfterInteractions(() => {
      try {
        opts.onStay();
      } catch (e) {
        if (__DEV__) console.warn('[MeetingContext] onStay error:', e);
      }
    });
  }, [conflictModal]);

  useEffect(() => {
    AsyncStorage.getItem(PREFER_SYSTEM_PIP_KEY).then((v) => {
      setPreferSystemPiPState(v === 'true');
    });
  }, []);

  const setPreferSystemPiP = useCallback((v: boolean) => {
    setPreferSystemPiPState(v);
    AsyncStorage.setItem(PREFER_SYSTEM_PIP_KEY, v ? 'true' : 'false').catch(() => {});
  }, []);

  const startMeeting = useCallback((params: MeetingParams): void | Promise<void | { navigated: true }> => {
    const nowMs = Date.now();
    if ((Platform.OS as string) === 'harmony') {
      // 鸿蒙改用 RN Overlay 小窗，与 Android 一致，拖拽/点击/结束均丝滑
      setState({
        active: true,
        minimized: false,
        params,
        roomRef: null,
        minimizeMode: 'overlay',
        harmonyActiveCall: params.type === 'call' && params.callId && params.conversationId
          ? { callId: Number(params.callId), conversationId: String(params.conversationId) }
          : null,
        meetingStartTimeMs: nowMs,
      });
      return;
    }
    setState({
      active: true,
      minimized: false,
      params,
      roomRef: null,
      minimizeMode: 'overlay',
      harmonyActiveCall: null,
      meetingStartTimeMs: nowMs,
    });
    if (Platform.OS === 'android') {
      const meetingId = params.meetingId ? Number(params.meetingId) : params.callId ? Number(params.callId) : 0;
      const title = params.title || params.otherName || '会议进行中';
      MeetingNative.requestNotificationPermission()
        .then(() => MeetingNative.startForegroundService(String(title), meetingId))
        .catch(() => {});
    }
  }, []);

  const minimizeMeeting = useCallback(() => {
    if (Platform.OS === 'android' && preferSystemPiP) {
      MeetingNative.enterPiPMode()
        .then((ok) => {
          setState((prev) =>
            prev.active
              ? { ...prev, minimized: true, minimizeMode: ok ? 'system-pip' : 'overlay' }
              : prev
          );
        })
        .catch(() => {
          setState((prev) => (prev.active ? { ...prev, minimized: true } : prev));
        });
    } else {
      setState((prev) => (prev.active ? { ...prev, minimized: true } : prev));
    }
  }, [preferSystemPiP]);

  const expandMeeting = useCallback(() => {
    setState((prev) => (prev.active ? { ...prev, minimized: false } : prev));
  }, []);

  const endMeeting = useCallback(() => {
    const wasSystemPiP = state.minimizeMode === 'system-pip';
    const hadHarmonyCall = state.harmonyActiveCall != null;
    const conversationId = state.params?.conversationId ?? state.params?.roomName ?? null;
    const callId = state.params?.type === 'call' && state.params?.callId != null
      ? Number(state.params.callId)
      : null;
    if (callId != null && callId > 0) {
      addLocallyEndedCallId(callId);
    }
    setState({
      active: false,
      minimized: false,
      params: null,
      roomRef: null,
      minimizeMode: 'overlay',
      harmonyActiveCall: null,
      meetingStartTimeMs: 0,
    });
    if (typeof conversationId === 'string' && conversationId) {
      const cid = conversationId;
      const payload: { conversationId: string; callId?: number } = { conversationId: cid };
      if (callId != null && callId > 0) payload.callId = callId;
      setTimeout(() => {
        try {
          DeviceEventEmitter.emit('MeetingEnded', payload);
        } catch {
          // ignore
        }
      }, 400);
    }
    if (Platform.OS === 'android') {
      MeetingNative.stopForegroundService().catch(() => {});
      if (wasSystemPiP) {
        MeetingNative.moveTaskToFront().catch(() => {});
      }
    }
    if ((Platform.OS as string) === 'harmony' && hadHarmonyCall) {
      MeetingNative.closeMeeting().catch(() => {});
    }
  }, [state.minimizeMode, state.harmonyActiveCall, state.params]);

  const setRoomRef = useCallback((ref: unknown | null) => {
    setState((prev) => {
      if (prev.roomRef === ref) return prev;
      return { ...prev, roomRef: ref };
    });
  }, []);

  const setMinimizeMode = useCallback((mode: MinimizeMode) => {
    setState((prev) => ({ ...prev, minimizeMode: mode }));
  }, []);

  const setMeetingStartTimeMs = useCallback((ms: number) => {
    setState((prev) => (prev.active && prev.meetingStartTimeMs !== ms ? { ...prev, meetingStartTimeMs: ms } : prev));
  }, []);

  // Android: 监听系统 PiP 窗口被点击展开
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = DeviceEventEmitter.addListener('MeetingPiPExpanded', () => {
      setState((prev) =>
        prev.active && prev.minimized && prev.minimizeMode === 'system-pip'
          ? { ...prev, minimized: false, minimizeMode: 'overlay' }
          : prev
      );
    });
    return () => sub.remove();
  }, []);

  // AppState: 用户按 Home 切到桌面时，若通话/会议进行中且开启系统 PiP，则自动进入 PiP
  const stateRef = useRef(state);
  stateRef.current = state;
  const preferSystemPiPRef = useRef(preferSystemPiP);
  preferSystemPiPRef.current = preferSystemPiP;
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = AppState.addEventListener('change', (next: AppStateStatus) => {
      const prev = appStateRef.current;
      appStateRef.current = next;
      if (prev === 'active' && (next === 'background' || next === 'inactive')) {
        const s = stateRef.current;
        const wantPiP = preferSystemPiPRef.current;
        if (s.active && wantPiP && s.minimizeMode !== 'system-pip') {
          MeetingNative.enterPiPMode().then((ok) => {
            if (ok) setState((p) => (p.active ? { ...p, minimized: true, minimizeMode: 'system-pip' } : p));
          });
        }
      }
    });
    return () => sub.remove();
  }, []);

  const stateValue = useMemo<MeetingStateValue>(
    () => ({ state, preferSystemPiP, conflictModal, locallyEndedCallIds }),
    [state, preferSystemPiP, conflictModal, locallyEndedCallIds]
  );

  const dispatchValue = useMemo<MeetingDispatchValue>(
    () => ({
      startMeeting,
      minimizeMeeting,
      expandMeeting,
      endMeeting,
      setRoomRef,
      setMinimizeMode,
      setMeetingStartTimeMs,
      setPreferSystemPiP,
      showConflictModal,
      onConflictEndAndJoin: handleConflictEndAndJoin,
      onConflictStay: handleConflictStay,
      addLocallyEndedCallId,
    }),
    [
      startMeeting,
      minimizeMeeting,
      expandMeeting,
      endMeeting,
      setRoomRef,
      setMinimizeMode,
      setMeetingStartTimeMs,
      setPreferSystemPiP,
      showConflictModal,
      handleConflictEndAndJoin,
      handleConflictStay,
      addLocallyEndedCallId,
    ]
  );

  const value = useMemo<MeetingContextValue>(
    () => ({ ...stateValue, ...dispatchValue }),
    [stateValue, dispatchValue]
  );

  return (
    <MeetingContext.Provider value={value}>
      <MeetingStateContext.Provider value={stateValue}>
        <MeetingDispatchContext.Provider value={dispatchValue}>
          {children}
        </MeetingDispatchContext.Provider>
      </MeetingStateContext.Provider>
    </MeetingContext.Provider>
  );
}
