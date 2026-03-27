/**
 * 路由辅助：路径解析、WS URL、会议 HTML 文案、鸿蒙 push/replace 逻辑
 */
import { Platform } from 'react-native';
import i18n from 'i18next';

export type PushParams = Record<string, string | number | undefined>;

const isHarmony = (Platform.OS as string) === 'harmony';

export function toWsUrl(url: string): string {
  let s = (url || '').trim() || 'http://localhost:7880';
  if (s.startsWith('wss://') || s.startsWith('ws://')) return s;
  if (s.startsWith('https://')) return 'wss://' + s.slice(8);
  if (s.startsWith('http://')) return 'ws://' + s.slice(7);
  return s;
}

export function getMeetingHtmlStrings() {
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
  };
}

export function parseQueryString(qs: string): Record<string, string> {
  const params: Record<string, string> = {};
  qs.split('&').forEach(pair => {
    const [k, v] = pair.split('=');
    if (k) params[k] = decodeURIComponent(v || '');
  });
  return params;
}

export function getIdFromPath(path: string): string {
  return path.split('/').pop() ?? '';
}

type HarmonyNav = {
  navigate: (a: string, b?: object) => void;
  replace?: (a: string) => void;
  dispatch: (action: any) => void;
  getParent: () => { reset: (r: object) => void; dispatch: (action: any) => void } | undefined;
  goBack?: () => void;
};

export function executeHarmonyPush(
  path: string,
  merged: PushParams,
  navigation: HarmonyNav,
): void {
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
  if (path === '/im/cloud-file-picker') {
    navigation.navigate('im-cloud-file-picker', merged);
    return;
  }
  if (path === '/im/approval-picker') {
    navigation.navigate('im-approval-picker', merged);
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
    navigation.navigate('announcement-detail', { id: getIdFromPath(path), ...merged });
    return;
  }
  if (path === '/announcement') { navigation.navigate('announcement'); return; }
  if (path.startsWith('/news/')) {
    navigation.navigate('news-detail', { id: getIdFromPath(path), ...merged });
    return;
  }
  if (path === '/news') { navigation.navigate('news'); return; }
  if (path.startsWith('/report/detail/')) {
    navigation.navigate('report', { screen: 'report-detail', params: { id: getIdFromPath(path), ...merged } });
    return;
  }
  if (path.startsWith('/report/create/')) {
    navigation.navigate('report', { screen: 'report-create', params: { templateId: getIdFromPath(path), ...merged } });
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
    navigation.navigate('notify-detail', { id: getIdFromPath(path), ...merged });
    return;
  }
  if (path.startsWith('/approval/create/')) {
    const withoutQuery = path.split('?')[0];
    const definitionId = withoutQuery.split('/').pop();
    const qs = path.includes('?') ? path.split('?')[1] : '';
    const qsParams = parseQueryString(qs);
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
    const qsParams = parseQueryString(qs);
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
    navigateToMeetingRoom(merged, navigation);
    return;
  }
  if (path === '/im/call' || path.startsWith('/im/call')) {
    navigateToImCall(merged, navigation);
    return;
  }
  if (path.startsWith('/meeting/book/')) {
    navigation.navigate('meeting-book', { roomId: getIdFromPath(path), ...merged });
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
    const id = merged.id ?? getIdFromPath(path);
    navigation.navigate('meeting-online-detail', { id: id ?? '', ...merged });
    return;
  }
  if (path === '/meeting/online-summary') {
    navigation.navigate('meeting-online-summary', merged);
    return;
  }
  if (path.startsWith('/contact-detail/')) {
    navigation.navigate('contact-detail', { id: getIdFromPath(path), ...merged });
    return;
  }
  const name = path.replace(/^\//, '').split('/')[0];
  if (name) navigation.navigate(name, merged);
}

function navigateToMeetingRoom(merged: PushParams, navigation: HarmonyNav): void {
  const roomName = String(merged.roomName ?? '');
  const token = String(merged.token ?? '');
  const serverUrlRaw = String(merged.serverUrl ?? '');
  const mode = (merged.mode === 'video' ? 'video' : 'audio') as 'audio' | 'video';
  const title = String(merged.title ?? '');
  const callParams = {
    type: 'meeting' as const,
    roomName,
    token,
    serverUrl: serverUrlRaw,
    mode,
    title,
    meetingId: String(merged.meetingId ?? ''),
    ...merged,
  };
  if (isHarmony) {
    const { getMeetingCallHtml } = require('@/src/components/meetingCallHtml');
    const { MeetingNative } = require('@/src/platform/MeetingNativeModule');
    const html = getMeetingCallHtml(roomName, token, toWsUrl(serverUrlRaw), mode, title, true, getMeetingHtmlStrings());
    MeetingNative.openMeeting({ ...callParams, serverUrl: toWsUrl(serverUrlRaw), html }).catch(() => {
      navigation.navigate('harmony-call', callParams);
    });
  } else {
    navigation.navigate('harmony-call', callParams);
  }
}

function navigateToImCall(merged: PushParams, navigation: HarmonyNav): void {
  const roomName = String(merged.roomName ?? '');
  const token = String(merged.token ?? '');
  const serverUrlRaw = String(merged.serverUrl ?? '');
  const mode = (merged.mode === 'video' ? 'video' : 'audio') as 'audio' | 'video';
  const otherName = String(merged.otherName ?? '');
  const callParams = {
    type: 'call' as const,
    roomName,
    token,
    serverUrl: serverUrlRaw,
    mode,
    otherName,
    callId: String(merged.callId ?? ''),
    conversationId: String(merged.conversationId ?? ''),
    isGroupCall: String(merged.isGroupCall ?? 'false'),
    ...merged,
  };
  if (isHarmony) {
    const { getMeetingCallHtml } = require('@/src/components/meetingCallHtml');
    const { MeetingNative } = require('@/src/platform/MeetingNativeModule');
    const html = getMeetingCallHtml(roomName, token, toWsUrl(serverUrlRaw), mode, otherName, true, getMeetingHtmlStrings(), otherName);
    MeetingNative.openMeeting({ ...callParams, otherName, serverUrl: toWsUrl(serverUrlRaw), html }).catch(() => {
      navigation.navigate('harmony-call', callParams);
    });
  } else {
    navigation.navigate('harmony-call', callParams);
  }
}

export function executeHarmonyReplace(
  path: string,
  merged: PushParams,
  navigation: HarmonyNav,
): void {
  const { CommonActions } = require('@react-navigation/native');
  if (path === '/im/call' || path.startsWith('/im/call')) {
    navigateToImCall(merged, navigation);
    return;
  }
  if (path === '/(tabs)/message' || path === '/(tabs)') {
    try {
      // 对应 MainStack 中的 '(tabs)' Screen，内部的 TabNavigator 初始路由已设置为 'message'
      const parent = navigation.getParent?.();
      const targetNav = parent ?? navigation;
      targetNav.dispatch(
        CommonActions.reset({
          index: 0,
          routes: [{ name: '(tabs)' }],
        }),
      );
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
  if (path.startsWith('/meeting/online-detail')) {
    const id = merged.id ?? getIdFromPath(path);
    const { StackActions } = require('@react-navigation/native');
    try {
      navigation.dispatch(StackActions.replace('meeting-online-detail', { id: id ?? '', ...merged }));
    } catch {
      navigation.navigate('meeting-online-detail', { id: id ?? '', ...merged });
    }
    return;
  }
  const name = path.replace(/^\//, '').split('/')[0];
  try {
    if (typeof navigation.replace === 'function') navigation.replace(name);
    else navigation.navigate(name);
  } catch { /* fallback: ignore */ }
}
