/**
 * 鸿蒙会议/通话 Overlay 内容 — 供 MeetingFloatingOverlay 使用
 * 使用 WebView 加载 H5 LiveKit，与 Android overlay 体验一致（丝滑拖拽、点击展开）
 * 使用 useMemo 稳定 source，避免 tab 切换等重渲染导致 WebView 重载/崩溃
 */
import React, { useCallback, useState, useRef, useEffect, useMemo } from 'react';
import { View, StyleSheet, ActivityIndicator, Text, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import i18n from 'i18next';
import { useMeetingParamsOverride } from '@/src/contexts/MeetingParamsOverrideContext';
import { useMeetingContextOptional } from '@/src/contexts/MeetingContext';
import { getTabSwitchGuardRef } from '@/src/utils/tabSwitchGuard';
import { getMeetingCallHtml } from './meetingCallHtml';
import { refreshMeetingToken } from '@/src/services/meeting/online';

function toWsUrl(url: string): string {
  let s = (url || '').trim() || 'http://localhost:7880';
  // 开发环境：鸿蒙/Android 模拟器 localhost 指向自身，需用 10.0.2.2 访问宿主机
  if (__DEV__ && ((Platform.OS as string) === 'harmony' || Platform.OS === 'android')) {
    s = s
      .replace(/^http:\/\/localhost(:\d+)?/i, 'http://10.0.2.2$1')
      .replace(/^http:\/\/127\.0\.0\.1(:\d+)?/i, 'http://10.0.2.2$1')
      .replace(/^ws:\/\/localhost(:\d+)?/i, 'ws://10.0.2.2$1')
      .replace(/^ws:\/\/127\.0\.0\.1(:\d+)?/i, 'ws://10.0.2.2$1')
      .replace(/^wss:\/\/localhost(:\d+)?/i, 'wss://10.0.2.2$1')
      .replace(/^wss:\/\/127\.0\.0\.1(:\d+)?/i, 'wss://10.0.2.2$1');
  }
  if (s.startsWith('wss://') || s.startsWith('ws://')) return s;
  if (s.startsWith('https://')) return 'wss://' + s.slice(8);
  if (s.startsWith('http://')) return 'ws://' + s.slice(7);
  return s;
}

function buildStrings() {
  return {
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
    mute: i18n.t('im.mute'),
    unmute: i18n.t('im.unmute'),
    speakerOn: i18n.t('im.speakerOn'),
    speakerOff: i18n.t('im.speakerOff'),
    cameraOn: i18n.t('im.cameraOn'),
    cameraOff: i18n.t('im.cameraOff'),
    flipCamera: i18n.t('im.flipCamera'),
    endCall: i18n.t('im.endCall'),
    participantCount: i18n.t('im.participantCount'),
    screenShare: i18n.t('im.screenShare'),
    stopShare: i18n.t('im.stopShare'),
    more: i18n.t('im.more'),
    participants: i18n.t('im.participants'),
  };
}

export function HarmonyMeetingOverlayScreen() {
  const override = useMeetingParamsOverride();
  const meetingCtx = useMeetingContextOptional();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const isMountedRef = useRef(true);
  const onEndCalledRef = useRef(false);
  const lastHeartbeatRef = useRef<number>(0);
  const webViewRef = useRef<WebView>(null);
  const minimized = meetingCtx?.state?.minimized ?? false;
  const meetingStartTimeMs = meetingCtx?.state?.meetingStartTimeMs ?? 0;

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const onMinimize = override?.onMinimize;
  const onEnd = override?.onEnd;
  const params = override?.params;

  useEffect(() => {
    onEndCalledRef.current = false;
    lastHeartbeatRef.current = Date.now();
  }, [params?.roomName, params?.meetingId, params?.callId]);

  const handleMessage = useCallback(
    (event: { nativeEvent: { data: string } }) => {
      if (!isMountedRef.current) return;
      try {
        const data = JSON.parse(event.nativeEvent.data);
        if (data?.type === 'heartbeat') {
          lastHeartbeatRef.current = Date.now();
          return;
        }
        if (data?.type === 'token-refresh-request') {
          const mid = params?.meetingId ? Number(params.meetingId) : 0;
          if (mid > 0) {
            refreshMeetingToken(mid).then((resp) => {
              const script = data.reason === 'disconnected'
                ? `(function(){if(typeof window.__meetingReconnect==='function'){window.__meetingReconnect('${resp.token.replace(/'/g, "\\'")}','${(resp.serverUrl || '').replace(/'/g, "\\'")}');}})();true;`
                : `(function(){if(typeof window.__meetingUpdateToken==='function'){window.__meetingUpdateToken('${resp.token.replace(/'/g, "\\'")}');}})();true;`;
              webViewRef.current?.injectJavaScript(script);
            }).catch(() => {});
          }
          return;
        }
        if (data?.type === 'call-connected' && typeof data.startTime === 'number') {
          meetingCtx?.setMeetingStartTimeMs?.(data.startTime);
          return;
        }
        if (data?.type === 'request-minimize') {
          onMinimize?.();
          return;
        }
        if (data?.type === 'call-ended') {
          const reason = data?.reason as string | undefined;
          if (reason === 'connect_failed') {
            if (onEndCalledRef.current) return;
            onEndCalledRef.current = true;
            if (isMountedRef.current) onEnd?.();
            return;
          }
          if (reason === 'hangup') {
            if (getTabSwitchGuardRef().current) return;
            if (meetingCtx?.conflictModal) return;
            const now = Date.now();
            const sinceHeartbeat = now - lastHeartbeatRef.current;
            if (sinceHeartbeat > 90000) return;
            if (onEndCalledRef.current) return;
            onEndCalledRef.current = true;
            if (isMountedRef.current) onEnd?.();
            return;
          }
          if (reason === 'disconnected') {
            if (onEndCalledRef.current) return;
            onEndCalledRef.current = true;
            if (isMountedRef.current) onEnd?.();
          }
        }
      } catch {
        // ignore
      }
    },
    [onMinimize, onEnd, meetingCtx]
  );

  const roomName = params?.roomName ?? '';
  const token = params?.token ?? '';
  const serverUrl = toWsUrl(params?.serverUrl ?? '');
  const mode = (params?.mode === 'video' ? 'video' : 'audio') as 'audio' | 'video';
  const paramsTitle = params?.title;
  const paramsOtherName = params?.otherName;

  const webViewSource = useMemo(
    () => ({
      html: getMeetingCallHtml(
        roomName,
        token,
        serverUrl,
        mode,
        paramsTitle,
        true,
        buildStrings(),
        paramsOtherName,
        insets.top
      ),
    }),
    [roomName, token, serverUrl, mode, paramsTitle, paramsOtherName, insets.top]
  );

  const handleLoadEnd = useCallback(() => {
    if (isMountedRef.current) setLoading(false);
  }, []);

  // 以 RN 的 meetingStartTimeMs 为唯一计时基准，同步到 H5，避免小窗与全屏计时不一致（H5 在后台时 setInterval 可能被节流）
  const syncDurationToH5 = useCallback(() => {
    if (meetingStartTimeMs <= 0) return;
    const elapsed = Math.floor((Date.now() - meetingStartTimeMs) / 1000);
    const script = `(function(){if(typeof window.__meetingSyncDuration==='function'){window.__meetingSyncDuration(${elapsed});}})();true;`;
    webViewRef.current?.injectJavaScript(script);
  }, [meetingStartTimeMs]);

  // 从最小化恢复全屏时立即同步，并延迟再同步两次，确保 WebView 可见后能执行到
  useEffect(() => {
    if (minimized || meetingStartTimeMs <= 0) return;
    syncDurationToH5();
    const t1 = setTimeout(syncDurationToH5, 200);
    const t2 = setTimeout(syncDurationToH5, 500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [minimized, meetingStartTimeMs, syncDurationToH5]);

  // 全屏时定期用 RN 计时同步 H5，避免 H5 因节流漂移导致与小窗不一致
  useEffect(() => {
    if (minimized || meetingStartTimeMs <= 0) return;
    const interval = setInterval(syncDurationToH5, 3000);
    return () => clearInterval(interval);
  }, [minimized, meetingStartTimeMs, syncDurationToH5]);

  if (!params) {
    return (
      <View style={styles.placeholder}>
        <Text style={styles.placeholderText}>{i18n.t('im.connecting')}</Text>
      </View>
    );
  }

  return (
    <View style={styles.root} collapsable={false}>
      {loading && (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={styles.loadingText}>{i18n.t('im.connecting')}</Text>
        </View>
      )}
      <WebView
        ref={webViewRef}
        key={`meeting-${roomName}-${params.meetingId ?? params.callId ?? 'call'}`}
        source={webViewSource}
        style={styles.webview}
        onLoadEnd={handleLoadEnd}
        onMessage={handleMessage}
        javaScriptEnabled
        domStorageEnabled
        mediaPlaybackRequiresUserAction={false}
        allowsInlineMediaPlayback
        scrollEnabled={false}
        originWhitelist={['*']}
        mixedContentMode="always"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#111',
  },
  placeholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#111',
  },
  placeholderText: {
    color: '#8b949e',
    fontSize: 14,
  },
  loading: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '40%',
    alignItems: 'center',
    zIndex: 10,
  },
  loadingText: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.7)',
    marginTop: 8,
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
});
