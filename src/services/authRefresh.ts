/**
 * Access token 刷新（与 api.ts 原逻辑一致），供业务请求与 session 心跳共用。
 * 并发调用会合并为单次刷新；不清理登录态、不弹窗，失败由调用方处理。
 */
import { config } from '@/src/config';
import { getRefreshToken, getTenantId, updateTokens } from '@/src/store/auth';

const IGNORE_MSGS = ['无效的刷新令牌', '刷新令牌已过期'];
const KICKED_MSG_KEYWORD = '已在其他设备登录';

/** refresh-token 返回踢出错误时抛出此错误，供调用方区分 */
export class KickedOutError extends Error {
  constructor() {
    super(KICKED_MSG_KEYWORD);
  }
}

let isRefreshing = false;
const waitQueue: Array<(ok: boolean) => void> = [];

async function performRefreshOnce(): Promise<boolean> {
  const rt = getRefreshToken();
  if (!rt) return false;

  try {
    const url = `${config.API_BASE_URL}/system/auth/refresh-token?refreshToken=${rt}`;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const tid = getTenantId();
    if (tid) headers['tenant-id'] = tid;

    const res = await fetch(url, { method: 'POST', headers });
    if (!res.ok) return false;

    const json = (await res.json()) as {
      code?: number;
      msg?: string;
      data?: { accessToken?: string; refreshToken?: string };
    };

    if (json.msg && IGNORE_MSGS.includes(json.msg)) return false;
    if (json.msg && json.msg.includes(KICKED_MSG_KEYWORD)) throw new KickedOutError();
    if (json.code !== 0 && json.code !== 200) return false;

    const newAccessToken = json.data?.accessToken;
    const newRefreshToken = json.data?.refreshToken;
    if (!newAccessToken || !newRefreshToken) return false;

    await updateTokens(newAccessToken, newRefreshToken);
    return true;
  } catch (e: unknown) {
    if (__DEV__) console.warn('[authRefresh] performRefreshOnce failed', e);
    return false;
  }
}

export async function tryRefreshAccessToken(): Promise<boolean> {
  if (isRefreshing) {
    return new Promise<boolean>((resolve) => {
      waitQueue.push(resolve);
    });
  }

  isRefreshing = true;
  try {
    const ok = await performRefreshOnce();
    waitQueue.forEach((fn) => fn(ok));
    return ok;
  } finally {
    waitQueue.length = 0;
    isRefreshing = false;
  }
}
