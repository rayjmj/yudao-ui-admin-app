/**
 * MeetingContext — 会议/通话全局状态，支持 App 内小窗与系统 PiP
 * iOS/Android: Overlay 渲染；鸿蒙: MeetingModule.openMeeting(SubWindow)
 */
import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { Platform, DeviceEventEmitter, AppState, type AppStateStatus } from 'react-native';
import i18n from 'i18next';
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

/** 鸿蒙 SubWindow 通话进行中时的 callId/conversationId，用于订阅 call_rejected */
export type HarmonyActiveCall = { callId: number; conversationId: string } | null;

type MeetingState = {
  active: boolean;
  minimized: boolean;
  params: MeetingParams | null;
  roomRef: unknown | null;
  minimizeMode: MinimizeMode;
  /** 鸿蒙：SubWindow 通话中，用于 call_rejected 时关闭窗口 */
  harmonyActiveCall: HarmonyActiveCall;
};

type MeetingContextValue = {
  state: MeetingState;
  startMeeting: (params: MeetingParams) => void;
  minimizeMeeting: () => void;
  expandMeeting: () => void;
  endMeeting: () => void;
  setRoomRef: (ref: unknown | null) => void;
  setMinimizeMode: (mode: MinimizeMode) => void;
  preferSystemPiP: boolean;
  setPreferSystemPiP: (v: boolean) => void;
};

const MeetingContext = createContext<MeetingContextValue | null>(null);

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

export function MeetingProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<MeetingState>({
    active: false,
    minimized: false,
    params: null,
    roomRef: null,
    minimizeMode: 'overlay',
    harmonyActiveCall: null,
  });
  const [preferSystemPiP, setPreferSystemPiPState] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(PREFER_SYSTEM_PIP_KEY).then((v) => {
      setPreferSystemPiPState(v === 'true');
    });
  }, []);

  const setPreferSystemPiP = useCallback((v: boolean) => {
    setPreferSystemPiPState(v);
    AsyncStorage.setItem(PREFER_SYSTEM_PIP_KEY, v ? 'true' : 'false').catch(() => {});
  }, []);

  const startMeeting = useCallback((params: MeetingParams) => {
    if ((Platform.OS as string) === 'harmony') {
      const { getMeetingCallHtml } = require('@/src/components/meetingCallHtml');
      let serverUrl = (params.serverUrl || '').trim() || 'http://localhost:7880';
      if (serverUrl.startsWith('https://')) serverUrl = 'wss://' + serverUrl.slice(8);
      else if (serverUrl.startsWith('http://')) serverUrl = 'ws://' + serverUrl.slice(7);
      const mode = (params.mode === 'video' ? 'video' : 'audio') as 'audio' | 'video';
      const title = params.title || params.otherName || '';
      const strings = {
        connecting: i18n.t('im.connecting'),
        mic: i18n.t('im.micTitle'),
        speaker: i18n.t('im.speakerTitle'),
        camera: i18n.t('im.cameraTitle'),
        minimize: i18n.t('im.minimize'),
        hangup: i18n.t('im.endCall'),
        sdkLoadFailed: i18n.t('im.sdkLoadFailed'),
        self: i18n.t('im.self'),
        waitingCamera: i18n.t('im.waitingCamera'),
        disconnectReconnecting: i18n.t('im.disconnectReconnecting'),
        reconnecting: i18n.t('im.reconnecting'),
        connected: i18n.t('im.connected'),
        connectFailed: i18n.t('im.connectFailed'),
      };
      const html = getMeetingCallHtml(params.roomName || '', params.token || '', serverUrl, mode, title, true, strings);
      MeetingNative.openMeeting({ ...params, html }).then(() => {
        if (params.type === 'call') {
          const callId = params.callId ? Number(params.callId) : 0;
          const convId = params.conversationId ? String(params.conversationId) : '';
          if (callId > 0 && convId) {
            setState((prev) => ({ ...prev, harmonyActiveCall: { callId, conversationId: convId } }));
          }
        }
      }).catch(() => {});
      return;
    }
    setState({
      active: true,
      minimized: false,
      params,
      roomRef: null,
      minimizeMode: 'overlay',
      harmonyActiveCall: null,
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
    setState({
      active: false,
      minimized: false,
      params: null,
      roomRef: null,
      minimizeMode: 'overlay',
      harmonyActiveCall: null,
    });
    if (Platform.OS === 'android') {
      MeetingNative.stopForegroundService().catch(() => {});
      if (wasSystemPiP) {
        MeetingNative.moveTaskToFront().catch(() => {});
      }
    }
    if ((Platform.OS as string) === 'harmony' && hadHarmonyCall) {
      MeetingNative.closeMeeting().catch(() => {});
    }
  }, [state.minimizeMode, state.harmonyActiveCall]);

  const setRoomRef = useCallback((ref: unknown | null) => {
    setState((prev) => {
      if (prev.roomRef === ref) return prev;
      return { ...prev, roomRef: ref };
    });
  }, []);

  const setMinimizeMode = useCallback((mode: MinimizeMode) => {
    setState((prev) => ({ ...prev, minimizeMode: mode }));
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

  const value: MeetingContextValue = {
    state,
    startMeeting,
    minimizeMeeting,
    expandMeeting,
    endMeeting,
    setRoomRef,
    setMinimizeMode,
    preferSystemPiP,
    setPreferSystemPiP,
  };

  return (
    <MeetingContext.Provider value={value}>
      {children}
    </MeetingContext.Provider>
  );
}
