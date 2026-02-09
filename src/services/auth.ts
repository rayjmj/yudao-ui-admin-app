/**
 * 登录鉴权（与 Web 端共用同一后端 /system/auth/*）
 * 登录接口单独用原始 fetch + 手动解析，避免通用层误判导致“成功却显示失败”
 */
import { config } from '@/src/config';

const LOGIN_URL = `${config.API_BASE_URL}/system/auth/login`;

export type LoginParams = {
  username: string;
  password: string;
  captchaVerification?: string;
};

export type LoginResult = {
  accessToken: string;
  refreshToken: string;
  userId?: number;
  tenantId?: string | number;
};

function getPayload(obj: Record<string, unknown>): Record<string, unknown> {
  const data = obj.data;
  if (data != null && typeof data === 'object' && !Array.isArray(data)) {
    return data as Record<string, unknown>;
  }
  return obj;
}

function getStr(o: Record<string, unknown>, ...keys: string[]): string {
  for (const k of keys) {
    const v = o[k];
    if (typeof v === 'string' && v) return v;
  }
  return '';
}

function getNum(o: Record<string, unknown>, ...keys: string[]): number | undefined {
  for (const k of keys) {
    const v = o[k];
    if (typeof v === 'number') return v;
    if (typeof v === 'string' && v) return Number(v);
  }
  return undefined;
}

export async function login(params: LoginParams): Promise<LoginResult> {
  const body = {
    username: params.username.trim(),
    password: params.password,
    captchaVerification: params.captchaVerification ?? '',
  };

  const res = await fetch(LOGIN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const text = await res.text();

  if (!res.ok) {
    throw new Error(`请求失败 (HTTP ${res.status})`);
  }

  if (!text || !text.trim()) {
    throw new Error('响应为空，请检查后端是否开启 API 加密');
  }

  let json: Record<string, unknown>;
  try {
    json = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error('响应不是合法 JSON，请关闭后端 API 加密后重试');
  }

  const code = json.code;
  const codeNum = code != null ? Number(code) : null;
  const successCodes = [0, 200];
  if (codeNum !== null && !successCodes.includes(codeNum)) {
    const msg = (json.msg as string) || `请求失败 (code=${code})`;
    throw new Error(msg);
  }

  const payload = getPayload(json);
  const accessToken = getStr(payload, 'accessToken', 'access_token');
  const refreshToken = getStr(payload, 'refreshToken', 'refresh_token');
  if (!accessToken) {
    throw new Error('登录失败，未返回有效凭证');
  }

  return {
    accessToken,
    refreshToken: refreshToken || '',
    userId: getNum(payload, 'userId', 'user_id'),
    tenantId: getNum(payload, 'tenantId', 'tenant_id') ?? (getStr(payload, 'tenantId', 'tenant_id') || undefined),
  };
}
