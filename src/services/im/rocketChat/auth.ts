/**
 * Rocket.Chat 认证与 Token
 */
import { get } from '@/src/services/api';
import type { RcTokenResult, ImInitResult } from './types';

const TOKEN_PATH = '/system/rocket-chat/token';

let cachedToken: RcTokenResult | null = null;
let cacheTs = 0;
const CACHE_TTL_MS = 55 * 60 * 1000;

export async function getRcToken(): Promise<RcTokenResult | null> {
  if (cachedToken && Date.now() - cacheTs < CACHE_TTL_MS) return cachedToken;
  try {
    const res = await get<{ authToken: string; userId: string; serverUrl: string }>(TOKEN_PATH);
    if (res?.authToken && res?.userId && res?.serverUrl) {
      cachedToken = { authToken: res.authToken, userId: res.userId, serverUrl: res.serverUrl.replace(/\/$/, '') };
      cacheTs = Date.now();
      return cachedToken;
    }
  } catch {
    // 未启用或网络错误
  }
  return null;
}

export function updateTokenFromInit(init: ImInitResult): void {
  const t = init?.token;
  if (t?.authToken && t?.userId && t?.serverUrl) {
    cachedToken = { authToken: t.authToken, userId: t.userId, serverUrl: t.serverUrl.replace(/\/$/, '') };
    cacheTs = Date.now();
  }
}

export function clearRcTokenCache(): void {
  cachedToken = null;
  cacheTs = 0;
  try {
    const { getRcRealtimeClient } = require('../rocketChatRealtime');
    getRcRealtimeClient().disconnect();
  } catch {
    // 忽略
  }
}

export async function getImInit(): Promise<ImInitResult | null> {
  try {
    const res = await get<ImInitResult>('/system/rocket-chat/init');
    if (res && res.token) return res;
  } catch {
    // 未启用或网络错误
  }
  return null;
}

export async function getRcServerUrl(): Promise<string> {
  const token = await getRcToken();
  return token?.serverUrl ?? '';
}
