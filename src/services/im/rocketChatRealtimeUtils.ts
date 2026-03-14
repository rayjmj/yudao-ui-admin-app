/**
 * Rocket.Chat 实时 API 工具函数
 */
import { Platform } from 'react-native';

let msgId = 0;

export function nextId(): string {
  return String(++msgId);
}

export function toWebSocketUrl(serverUrl: string): string {
  let u = serverUrl.replace(/\/$/, '');

  // Android 模拟器里 localhost/127.0.0.1 指向虚拟机自身，需要映射到宿主机 10.0.2.2 才能连到本机 Rocket.Chat
  if (Platform.OS === 'android') {
    u = u
      .replace(/^http:\/\/localhost(:\d+)?/i, 'http://10.0.2.2$1')
      .replace(/^http:\/\/127\.0\.0\.1(:\d+)?/i, 'http://10.0.2.2$1')
      .replace(/^https:\/\/localhost(:\d+)?/i, 'https://10.0.2.2$1')
      .replace(/^https:\/\/127\.0\.0\.1(:\d+)?/i, 'https://10.0.2.2$1')
      .replace(/^ws:\/\/localhost(:\d+)?/i, 'ws://10.0.2.2$1')
      .replace(/^ws:\/\/127\.0\.0\.1(:\d+)?/i, 'ws://10.0.2.2$1')
      .replace(/^wss:\/\/localhost(:\d+)?/i, 'wss://10.0.2.2$1')
      .replace(/^wss:\/\/127\.0\.0\.1(:\d+)?/i, 'wss://10.0.2.2$1');
  }

  if (u.startsWith('https://')) return u.replace('https://', 'wss://') + '/websocket';
  if (u.startsWith('http://')) return u.replace('http://', 'ws://') + '/websocket';
  return (u.startsWith('localhost') || u.startsWith('10.0.2.2') ? 'ws://' : 'wss://') + u + '/websocket';
}
