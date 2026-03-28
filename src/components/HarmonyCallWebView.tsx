/**
 * 鸿蒙通话/会议 WebView 页
 * 加载 H5 内联 HTML，使用 LiveKit Web SDK，与 RN 通过 postMessage 通信
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  StyleSheet,
  ActivityIndicator,
  Text,
  StatusBar,
  useWindowDimensions,
  Pressable,
  Platform,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import i18n from 'i18next';
import { leaveMeeting, leaveGroupCall, refreshMeetingToken } from '@/src/services/meeting/online';
import { endCall } from '@/src/services/im/imCall';
import { getMeetingCallHtml } from './meetingCallHtml';

type HarmonyCallParams = {
  type: 'call' | 'meeting';
  roomName: string;
  token: string;
  serverUrl: string;
  mode: 'audio' | 'video';
  title?: string;
  otherName?: string;
  meetingId?: string;
  callId?: string;
  conversationId?: string;
  isGroupCall?: string;
};

function toWsUrl(url: string): string {
  let s = (url || '').trim() || 'http://localhost:7880';
  // 仅开发环境：鸿蒙/Android 模拟器 localhost 指向自身，需用 10.0.2.2 访问宿主机；生产环境用后端返回的 URL 原样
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

export function HarmonyCallWebViewScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const route = useRoute<RouteProp<{ params: HarmonyCallParams }, 'params'>>();
  const params = (route.params ?? {}) as HarmonyCallParams;
  const { width } = useWindowDimensions();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const leavingRef = useRef(false);
  const webViewRef = useRef<WebView>(null);

  const type = params.type ?? 'meeting';
  const roomName = params.roomName ?? '';
  const token = params.token ?? '';
  const serverUrl = toWsUrl(params.serverUrl ?? '');
  const mode = (params.mode === 'video' ? 'video' : 'audio') as 'audio' | 'video';
  const meetingId = params.meetingId ? Number(params.meetingId) : 0;
  const callId = params.callId ? Number(params.callId) : 0;
  const isGroup = params.isGroupCall === 'true';

  const handleLeave = useCallback(async () => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    try {
      if (type === 'meeting' && meetingId > 0) {
        await leaveMeeting(meetingId);
      } else if (type === 'call' && callId > 0) {
        if (isGroup) {
          await leaveGroupCall(callId);
        } else {
          await endCall(callId);
        }
      }
    } catch {
      // ignore
    } finally {
      if ((navigation as any).goBack) (navigation as any).goBack();
      else navigation.navigate('message' as never);
    }
  }, [type, meetingId, callId, isGroup, navigation]);

  const handleMinimize = useCallback(() => {
    // 鸿蒙无 MeetingFloatingOverlay，小窗不可用；最小化时返回上一页并结束通话
    handleLeave();
  }, [handleLeave]);

  const handleMessage = useCallback(
    (event: { nativeEvent: { data: string } }) => {
      try {
        const data = JSON.parse(event.nativeEvent.data);
        if (data?.type === 'token-refresh-request') {
          if (meetingId > 0) {
            refreshMeetingToken(meetingId).then((resp) => {
              const script = data.reason === 'disconnected'
                ? `(function(){if(typeof window.__meetingReconnect==='function'){window.__meetingReconnect('${resp.token.replace(/'/g, "\\'")}','${(resp.serverUrl || '').replace(/'/g, "\\'")}');}})();true;`
                : `(function(){if(typeof window.__meetingUpdateToken==='function'){window.__meetingUpdateToken('${resp.token.replace(/'/g, "\\'")}');}})();true;`;
              webViewRef.current?.injectJavaScript(script);
            }).catch(() => {});
          }
          return;
        }
        if (data?.type === 'request-minimize') {
          handleMinimize();
          return;
        }
        if (data?.type === 'call-ended') {
          if (data.reason === 'connect_failed') {
            const msg = data.error
              ? `${i18n.t('im.connectFailed')}: ${data.error}`
              : i18n.t('im.connectFailed');
            setError(msg);
          } else {
            handleLeave();
          }
        }
      } catch {
        // ignore
      }
    },
    [handleLeave, handleMinimize]
  );

  useEffect(() => {
    if (!roomName || !token) {
      setError(i18n.t('im.missingRoomOrToken'));
      setLoading(false);
    }
  }, [roomName, token]);

  if (error) {
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <StatusBar barStyle="light-content" />
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable style={styles.backBtn} onPress={handleLeave}>
            <Text style={styles.backBtnText}>{i18n.t('common.back')}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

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
    mute: i18n.t('im.mute'),
    unmute: i18n.t('im.unmute'),
    speakerOn: i18n.t('im.speakerOn'),
    speakerOff: i18n.t('im.speakerOff'),
    cameraOn: i18n.t('im.cameraOn'),
    cameraOff: i18n.t('im.cameraOff'),
    flipCamera: i18n.t('im.flipCamera'),
    endCall: i18n.t('im.endCall'),
    participantCount: i18n.t('im.participantCount'),
  };
  const html = getMeetingCallHtml(
    roomName,
    token,
    serverUrl,
    mode,
    params.title,
    true,
    strings,
    params.otherName,
    insets.top
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" />
      {loading && (
        <View style={[styles.loading, { top: insets.top + 20 }]}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={styles.loadingText}>{i18n.t('im.connecting')}</Text>
        </View>
      )}
      <WebView
        ref={webViewRef}
        source={{ html }}
        style={[styles.webview, { width }]}
        onLoadEnd={() => setLoading(false)}
        onError={(e) => {
          setError(e.nativeEvent?.description ?? i18n.t('im.loadFailed'));
          setLoading(false);
        }}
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
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 16,
    color: '#8b949e',
    paddingHorizontal: 24,
    textAlign: 'center',
    marginBottom: 24,
  },
  backBtn: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 8,
  },
  backBtnText: {
    fontSize: 16,
    color: '#fff',
  },
  loading: {
    position: 'absolute',
    left: 0,
    right: 0,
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
