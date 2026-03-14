/**
 * 会议房间工具函数
 */
import { Platform } from 'react-native';

let _lk: {
  LiveKitRoom: any;
  Room: any;
  RoomEvent: any;
  DisconnectReason: any;
  AudioSession: any;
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
      Room: lk.Room,
      RoomEvent: lk.RoomEvent,
      DisconnectReason: lk.DisconnectReason,
      AudioSession: rn.AudioSession,
    };
    return _lk;
  } catch {
    _lkErr = true;
    return null;
  }
}

/**
 * 创建 Room 并包装 disconnect，避免在未连接时调用导致
 * "cannot send signal request before connected, type: leave" 和 "Closing of undefined" 错误。
 * LiveKitRoom 组件在卸载时会调用 room.disconnect()，连接失败时也会触发。
 */
export function createSafeRoom(RoomClass: new (opts?: any) => any, options?: any): any {
  const room = new RoomClass(options);
  const origDisconnect = room.disconnect.bind(room);
  room.disconnect = function (shouldStop?: boolean) {
    if (this.state !== 'connected') return Promise.resolve();
    return origDisconnect(shouldStop);
  };
  return room;
}

export const isHarmony = (Platform.OS as string) === 'harmony';

export function toWsUrl(serverUrl: string): string {
  let s = (serverUrl || '').trim();
  if (!s) s = 'http://localhost:7880';
  if (Platform.OS === 'android') {
    s = s
      .replace(/^http:\/\/localhost(:\d+)?/i, 'http://10.0.2.2$1')
      .replace(/^http:\/\/127\.0\.0\.1(:\d+)?/i, 'http://10.0.2.2$1')
      .replace(/^ws:\/\/localhost(:\d+)?/i, 'ws://10.0.2.2$1')
      .replace(/^ws:\/\/127\.0\.0\.1(:\d+)?/i, 'ws://10.0.2.2$1');
  }
  if (s.startsWith('wss://') || s.startsWith('ws://')) return s;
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
