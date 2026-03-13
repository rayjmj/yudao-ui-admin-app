/**
 * 路由抽象：Expo 用 expo-router，鸿蒙用 React Navigation，供 app/ 与 app-harmony 共用同一页面组件时 1:1 行为。
 * 鸿蒙入口需在 NavigationContainer 内使用。
 * 鸿蒙会议/通话：使用 MeetingModule.openMeeting 而非 navigate('harmony-call')
 */
import { Platform } from 'react-native';
import i18n from 'i18next';

const isHarmony = (Platform.OS as string) === 'harmony';

function getMeetingHtmlStrings() {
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
  };
}

function toWsUrl(url: string): string {
  let s = (url || '').trim() || 'http://localhost:7880';
  if (s.startsWith('wss://') || s.startsWith('ws://')) return s;
  if (s.startsWith('https://')) return 'wss://' + s.slice(8);
  if (s.startsWith('http://')) return 'ws://' + s.slice(7);
  return s;
}

type PushParams = Record<string, string | number | undefined>;

function useAppRouterExpo() {
  const { useRouter } = require('expo-router');
  return useRouter();
}

function useAppRouterHarmony() {
  const { useNavigation } = require('@react-navigation/native') as { useNavigation: () => { navigate: (a: string, b?: object) => void; replace?: (a: string) => void; dispatch: (action: any) => void; getParent: () => { reset: (r: object) => void } | undefined; goBack?: () => void } };
  const navigation = useNavigation();

  return {
    push: (pathOrObj: string | { pathname: string; params?: PushParams }, params?: PushParams) => {
      const path = typeof pathOrObj === 'string' ? pathOrObj : pathOrObj.pathname;
      const merged = params ?? (typeof pathOrObj === 'object' ? pathOrObj.params : undefined) ?? {};
      if (path === '/notify') {
        navigation.navigate('notify');
        return;
      }
      if (path === '/login') {
        navigation.getParent()?.reset?.({ index: 0, routes: [{ name: 'login' }] });
        return;
      }
      if (path === '/im/room/new') {
        navigation.navigate('im-room', { roomId: 'new', ...merged });
        return;
      }
      if (path === '/im/room/[roomId]' && typeof merged.roomId === 'string') {
        navigation.navigate('im-room', { roomId: merged.roomId, ...merged });
        return;
      }
      const roomMatch = path.match(/^\/im\/room\/([^/]+)$/);
      if (roomMatch) {
        navigation.navigate('im-room', { roomId: roomMatch[1], ...merged });
        return;
      }
      const groupMatch = path.match(/^\/im\/group\/([^/]+)$/);
      if (groupMatch) {
        navigation.navigate('im-group', { roomId: groupMatch[1], ...merged });
        return;
      }
      if (path === '/im/room-detail') {
        navigation.navigate('im-room-detail', merged);
        return;
      }
      if (path === '/im/incoming-call') {
        navigation.navigate('im-incoming-call', merged);
        return;
      }
      if (path === '/im/group-call-invite') {
        navigation.navigate('im-group-call-invite', merged);
        return;
      }
      if (path === '/im/forward') {
        navigation.navigate('im-forward');
        return;
      }
      if (path === '/im/search-in-room') {
        navigation.navigate('im-search-in-room', merged);
        return;
      }
      if (path === '/im/group-search-members') {
        navigation.navigate('im-group-search-members', merged);
        return;
      }
      if (path === '/group/create') {
        navigation.navigate('group-create', merged);
        return;
      }
      const groupAddMatch = path.match(/^(?:\/im)?\/group\/add-members\/([^/]+)$/);
      if (groupAddMatch) {
        navigation.navigate('group-add-members', { roomId: groupAddMatch[1], ...merged });
        return;
      }
      if (path === '/approval') { navigation.navigate('approval'); return; }
      if (path === '/attendance') { navigation.navigate('attendance'); return; }
      if (path === '/report') { navigation.navigate('report'); return; }
      if (path === '/meeting') { navigation.navigate('meeting'); return; }
      if (path === '/cloud') { navigation.navigate('cloud'); return; }
      if (path === '/org-structure') { navigation.navigate('org-structure'); return; }
      if (path === '/saved-groups') { navigation.navigate('saved-groups'); return; }
      if (path.startsWith('/announcement/')) {
        const id = path.split('/').pop();
        navigation.navigate('announcement-detail', { id: id ?? '', ...merged });
        return;
      }
      if (path === '/announcement') { navigation.navigate('announcement'); return; }
      if (path.startsWith('/news/')) {
        const id = path.split('/').pop();
        navigation.navigate('news-detail', { id: id ?? '', ...merged });
        return;
      }
      if (path === '/news') { navigation.navigate('news'); return; }
      if (path.startsWith('/report/detail/')) {
        const id = path.split('/').pop();
        navigation.navigate('report', { screen: 'report-detail', params: { id: id ?? '', ...merged } });
        return;
      }
      if (path.startsWith('/report/create/')) {
        const templateId = path.split('/').pop();
        navigation.navigate('report', { screen: 'report-create', params: { templateId: templateId ?? '', ...merged } });
        return;
      }
      if (path === '/report/my') {
        navigation.navigate('report', { screen: 'report-my', params: merged });
        return;
      }
      if (path === '/report/received') {
        navigation.navigate('report', { screen: 'report-received', params: merged });
        return;
      }
      if (path.startsWith('/notify/detail/')) {
        const id = path.split('/').pop();
        navigation.navigate('notify-detail', { id: id ?? '', ...merged });
        return;
      }
      if (path.startsWith('/approval/create/')) {
        const withoutQuery = path.split('?')[0];
        const definitionId = withoutQuery.split('/').pop();
        const qs = path.includes('?') ? path.split('?')[1] : '';
        const qsParams: Record<string, string> = {};
        qs.split('&').forEach(pair => {
          const [k, v] = pair.split('=');
          if (k) qsParams[k] = decodeURIComponent(v || '');
        });
        navigation.navigate('approval-create', { definitionId: definitionId ?? '', ...qsParams, ...merged });
        return;
      }
      if (path === '/approval/select-approvers') {
        navigation.navigate('approval-select-approvers', merged);
        return;
      }
      if (path === '/approval/select-applicant') {
        navigation.navigate('approval-select-applicant', merged);
        return;
      }
      const approvalDetailMatch = path.match(/^\/approval\/([^/?]+)(\?.*)?$/);
      if (approvalDetailMatch) {
        const id = approvalDetailMatch[1];
        const qs = approvalDetailMatch[2] ? approvalDetailMatch[2].slice(1) : '';
        const qsParams: Record<string, string> = {};
        qs.split('&').forEach(pair => {
          const [k, v] = pair.split('=');
          if (k) qsParams[k] = decodeURIComponent(v || '');
        });
        navigation.navigate('approval-detail', { id, ...qsParams, ...merged });
        return;
      }
      if (path === '/settings/notification') {
        navigation.navigate('settings-notification');
        return;
      }
      if (path === '/settings/general') {
        navigation.navigate('settings-general');
        return;
      }
      if (path === '/settings/account') {
        navigation.navigate('settings-account');
        return;
      }
      if (path === '/settings/change-password') {
        navigation.navigate('settings-change-password');
        return;
      }
      if (path === '/settings/update-mobile') {
        navigation.navigate('settings-update-mobile');
        return;
      }
      if (path === '/settings/locale') {
        navigation.navigate('settings-locale');
        return;
      }
      if (path === '/settings') {
        navigation.navigate('settings');
        return;
      }
      if (path.startsWith('/agreement')) {
        const typeMatch = path.match(/[?&]type=([^&]+)/);
        const type = typeMatch ? decodeURIComponent(typeMatch[1]) : undefined;
        navigation.navigate('agreement', { type, ...merged });
        return;
      }
      if (path === '/meeting/my') {
        navigation.navigate('meeting-my', merged);
        return;
      }
      if (path === '/meeting/online-room' || path.startsWith('/meeting/online-room')) {
        if (isHarmony) {
          const { getMeetingCallHtml } = require('@/src/components/meetingCallHtml');
          const { MeetingNative } = require('@/src/platform/MeetingNativeModule');
          const roomName = merged.roomName ?? '';
          const token = merged.token ?? '';
          const serverUrl = toWsUrl(merged.serverUrl ?? '');
          const mode = (merged.mode === 'video' ? 'video' : 'audio') as 'audio' | 'video';
          const title = merged.title ?? '';
          const html = getMeetingCallHtml(roomName, token, serverUrl, mode, title, true, getMeetingHtmlStrings());
          MeetingNative.openMeeting({ type: 'meeting', roomName, token, serverUrl, mode, title, html, ...merged }).catch(() => {
            navigation.navigate('harmony-call', { type: 'meeting', roomName, token, serverUrl: merged.serverUrl ?? '', mode, title, meetingId: merged.meetingId ?? '', ...merged });
          });
        } else {
          navigation.navigate('harmony-call', {
            type: 'meeting',
            roomName: merged.roomName ?? '',
            token: merged.token ?? '',
            serverUrl: merged.serverUrl ?? '',
            mode: merged.mode === 'video' ? 'video' : 'audio',
            title: merged.title ?? '',
            meetingId: merged.meetingId ?? '',
            ...merged,
          });
        }
        return;
      }
      if (path === '/im/call' || path.startsWith('/im/call')) {
        if (isHarmony) {
          const { getMeetingCallHtml } = require('@/src/components/meetingCallHtml');
          const { MeetingNative } = require('@/src/platform/MeetingNativeModule');
          const roomName = merged.roomName ?? '';
          const token = merged.token ?? '';
          const serverUrl = toWsUrl(merged.serverUrl ?? '');
          const mode = (merged.mode === 'video' ? 'video' : 'audio') as 'audio' | 'video';
          const title = merged.otherName ?? '';
          const html = getMeetingCallHtml(roomName, token, serverUrl, mode, title, true, getMeetingHtmlStrings());
          MeetingNative.openMeeting({ type: 'call', roomName, token, serverUrl, mode, otherName: title, html, ...merged }).catch(() => {
            navigation.navigate('harmony-call', { type: 'call', roomName, token, serverUrl: merged.serverUrl ?? '', mode, otherName: title, callId: merged.callId ?? '', conversationId: merged.conversationId ?? '', isGroupCall: merged.isGroupCall ?? 'false', ...merged });
          });
        } else {
          navigation.navigate('harmony-call', {
            type: 'call',
            roomName: merged.roomName ?? '',
            token: merged.token ?? '',
            serverUrl: merged.serverUrl ?? '',
            mode: merged.mode === 'video' ? 'video' : 'audio',
            otherName: merged.otherName ?? '',
            callId: merged.callId ?? '',
            conversationId: merged.conversationId ?? '',
            isGroupCall: merged.isGroupCall ?? 'false',
            ...merged,
          });
        }
        return;
      }
      if (path.startsWith('/meeting/book/')) {
        const roomId = path.split('/').pop();
        navigation.navigate('meeting-book', { roomId: roomId ?? '', ...merged });
        return;
      }
      if (path === '/meeting/online-list') {
        navigation.navigate('meeting-online-list', merged);
        return;
      }
      if (path === '/meeting/online-create') {
        navigation.navigate('meeting-online-create', merged);
        return;
      }
      if (path.startsWith('/meeting/select-participants')) {
        navigation.navigate('meeting-select-participants', merged);
        return;
      }
      if (path === '/meeting/online-invite' || path.startsWith('/meeting/online-invite')) {
        navigation.navigate('meeting-online-invite', merged);
        return;
      }
      if (path.startsWith('/meeting/online-detail')) {
        const id = merged.id ?? path.split('/').pop();
        navigation.navigate('meeting-online-detail', { id: id ?? '', ...merged });
        return;
      }
      if (path === '/meeting/online-summary') {
        navigation.navigate('meeting-online-summary', merged);
        return;
      }
      if (path.startsWith('/contact-detail/')) {
        const id = path.split('/').pop();
        navigation.navigate('contact-detail', { id: id ?? '', ...merged });
        return;
      }
      const name = path.replace(/^\//, '').split('/')[0];
      if (name) navigation.navigate(name, merged);
    },
    replace: (pathOrObj: string | { pathname: string; params?: PushParams }, params?: PushParams) => {
      const path = typeof pathOrObj === 'string' ? pathOrObj : pathOrObj.pathname;
      const merged = params ?? (typeof pathOrObj === 'object' ? pathOrObj.params : undefined) ?? {};
      const { CommonActions } = require('@react-navigation/native');
      if (path === '/im/call' || path.startsWith('/im/call')) {
        if (isHarmony) {
          const { getMeetingCallHtml } = require('@/src/components/meetingCallHtml');
          const { MeetingNative } = require('@/src/platform/MeetingNativeModule');
          const roomName = merged.roomName ?? '';
          const token = merged.token ?? '';
          const serverUrl = toWsUrl(merged.serverUrl ?? '');
          const mode = (merged.mode === 'video' ? 'video' : 'audio') as 'audio' | 'video';
          const title = merged.otherName ?? '';
          const html = getMeetingCallHtml(roomName, token, serverUrl, mode, title, true, getMeetingHtmlStrings());
          MeetingNative.openMeeting({ type: 'call', roomName, token, serverUrl, mode, otherName: title, html, ...merged }).catch(() => {
            navigation.navigate('harmony-call', { type: 'call', roomName, token, serverUrl: merged.serverUrl ?? '', mode, otherName: title, callId: merged.callId ?? '', conversationId: merged.conversationId ?? '', isGroupCall: merged.isGroupCall ?? 'false', ...merged });
          });
        } else {
          navigation.navigate('harmony-call', {
            type: 'call',
            roomName: merged.roomName ?? '',
            token: merged.token ?? '',
            serverUrl: merged.serverUrl ?? '',
            mode: merged.mode === 'video' ? 'video' : 'audio',
            otherName: merged.otherName ?? '',
            callId: merged.callId ?? '',
            conversationId: merged.conversationId ?? '',
            isGroupCall: merged.isGroupCall ?? 'false',
            ...merged,
          });
        }
        return;
      }
      if (path === '/(tabs)/message' || path === '/(tabs)') {
        try {
          if (typeof navigation.replace === 'function') navigation.replace('message');
          else navigation.dispatch(CommonActions.reset({ index: 0, routes: [{ name: '(tabs)' }] }));
        } catch { /* auth state change will handle navigation */ }
        return;
      }
      if (path === '/(tabs)/bi') {
        try {
          const parent = navigation.getParent();
          parent?.dispatch(CommonActions.reset({
            index: 0,
            routes: [{
              name: '(tabs)',
              state: {
                routes: [
                  { name: 'bi' },
                  { name: 'message' },
                  { name: 'workbench' },
                  { name: 'contacts' },
                  { name: 'me' },
                ],
                index: 0,
              },
            }],
          }));
        } catch { /* fallback */ }
        return;
      }
      if (path === '/login') {
        try {
          const parent = navigation.getParent();
          if (parent?.reset) parent.reset({ index: 0, routes: [{ name: 'login' }] });
          else navigation.dispatch(CommonActions.reset({ index: 0, routes: [{ name: 'login' }] }));
        } catch { /* auth state change will handle navigation */ }
        return;
      }
      const name = path.replace(/^\//, '').split('/')[0];
      try {
        if (typeof navigation.replace === 'function') navigation.replace(name);
        else navigation.navigate(name);
      } catch { /* fallback: ignore */ }
    },
    back: () => {
      if ((navigation as any).goBack) (navigation as any).goBack();
    },
  };
}

export function useAppRouter() {
  if (isHarmony) return useAppRouterHarmony();
  return useAppRouterExpo();
}
