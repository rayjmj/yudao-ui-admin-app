/**
 * IM 音视频通话工具函数
 */
import { Platform } from 'react-native';
import { CALL_AVATAR_PALETTE } from './callConstants';

export function toWsUrl(url: string): string {
  let s = (url || '').trim() || 'http://localhost:7880';
  if (Platform.OS === 'android') {
    s = s
      .replace(/^http:\/\/localhost(:\d+)?/i, 'http://10.0.2.2$1')
      .replace(/^http:\/\/127\.0\.0\.1(:\d+)?/i, 'http://10.0.2.2$1')
      .replace(/^ws:\/\/localhost(:\d+)?/i, 'ws://10.0.2.2$1')
      .replace(/^ws:\/\/127\.0\.0\.1(:\d+)?/i, 'ws://10.0.2.2$1');
  }
  if (/^wss?:\/\//.test(s)) return s;
  if (s.startsWith('https://')) return 'wss://' + s.slice(8);
  if (s.startsWith('http://')) return 'ws://' + s.slice(7);
  return s;
}

export function fmtDur(sec: number): string {
  if (sec >= 3600) {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
}

export function hashColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
  return CALL_AVATAR_PALETTE[Math.abs(h) % CALL_AVATAR_PALETTE.length];
}

let _lk: {
  LiveKitRoom: any;
  useTracks: any;
  VideoTrack: any;
  isTrackReference: any;
  AudioSession: any;
  Room: any;
  Track: any;
  RoomEvent: any;
  ConnectionQuality: any;
  DisconnectReason: any;
} | null = null;
let _lkErr = false;

export function getLk() {
  if (_lk) return _lk;
  if (_lkErr) return null;
  try {
    const rn = require('@livekit/react-native');
    const lk = require('livekit-client');
    _lk = {
      LiveKitRoom: rn.LiveKitRoom,
      useTracks: rn.useTracks,
      VideoTrack: rn.VideoTrack,
      isTrackReference: rn.isTrackReference,
      AudioSession: rn.AudioSession,
      Room: lk.Room,
      Track: lk.Track,
      RoomEvent: lk.RoomEvent,
      ConnectionQuality: lk.ConnectionQuality,
      DisconnectReason: lk.DisconnectReason,
    };
    return _lk;
  } catch {
    _lkErr = true;
    return null;
  }
}
