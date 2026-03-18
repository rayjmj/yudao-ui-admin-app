/**
 * 登录鉴权（与 Web 端共用同一后端 /system/auth/*）
 * 登录接口单独用原始 fetch + 手动解析，避免通用层误判导致“成功却显示失败”
 */
import { config } from '@/src/config';

const LOGIN_URL = `${config.API_BASE_URL}/system/auth/login`;
const SEND_SMS_CODE_URL = `${config.API_BASE_URL}/system/auth/send-sms-code`;
const SMS_LOGIN_URL = `${config.API_BASE_URL}/system/auth/sms-login`;
const GET_SOCIAL_CLIENT_CONFIG_URL = `${config.API_BASE_URL}/system/auth/get-social-client-config`;
const SOCIAL_LOGIN_URL = `${config.API_BASE_URL}/system/auth/social-login`;
const SOCIAL_AUTH_REDIRECT_URL = `${config.API_BASE_URL}/system/auth/social-auth-redirect`;

/** 社交平台类型：32=微信开放平台（移动应用） */
export const SOCIAL_TYPE_WECHAT_OPEN = 32;
/** 用户类型：2=管理员（本 App 为管理端） */
export const USER_TYPE_ADMIN = 2;

export type LoginParams = {
  username: string;
  password: string;
  captchaVerification?: string;
  deviceId?: string;
  deviceName?: string;
  deviceType?: string;
};

/** 发送短信验证码：scene 21 表示登录 */
export async function sendSmsCode(mobile: string, scene: number = 21): Promise<void> {
  const res = await fetch(SEND_SMS_CODE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mobile: mobile.trim(), scene }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`请求失败 (HTTP ${res.status})`);
  let json: Record<string, unknown>;
  try {
    json = JSON.parse(text || '{}') as Record<string, unknown>;
  } catch {
    throw new Error('响应不是合法 JSON');
  }
  const code = json.code != null ? Number(json.code) : null;
  if (code !== null && code !== 0 && code !== 200) {
    const msg = (json.msg as string) || '发送失败';
    throw new Error(msg);
  }
}

export type SmsLoginParams = {
  mobile: string;
  code: string;
  deviceId?: string;
  deviceName?: string;
  deviceType?: string;
};

export async function smsLogin(params: SmsLoginParams): Promise<LoginResult> {
  const res = await fetch(SMS_LOGIN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mobile: params.mobile.trim(),
      code: params.code.trim(),
      deviceId: params.deviceId,
      deviceName: params.deviceName,
      deviceType: params.deviceType,
    }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`请求失败 (HTTP ${res.status})`);
  if (!text || !text.trim()) throw new Error('响应为空');
  let json: Record<string, unknown>;
  try {
    json = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error('响应不是合法 JSON');
  }
  const code = json.code != null ? Number(json.code) : null;
  if (code !== null && code !== 0 && code !== 200) {
    const msg = (json.msg as string) || '登录失败';
    throw new Error(msg);
  }
  const payload = getPayload(json);
  const accessToken = getStr(payload, 'accessToken', 'access_token');
  const refreshToken = getStr(payload, 'refreshToken', 'refresh_token');
  if (!accessToken) throw new Error('登录失败，未返回有效凭证');
  return {
    accessToken,
    refreshToken: refreshToken || '',
    userId: getNum(payload, 'userId', 'user_id'),
    tenantId: getNum(payload, 'tenantId', 'tenant_id') ?? (getStr(payload, 'tenantId', 'tenant_id') || undefined),
  };
}

export type LoginResult = {
  accessToken: string;
  refreshToken: string;
  userId?: number;
  tenantId?: string | number;
};

/** 社交客户端配置（从 Web 端【三方应用】获取，供 App 初始化 SDK） */
export type SocialClientConfig = {
  clientId: string | null;
  enabled: boolean;
};

/** 获取社交客户端配置（从 Web 管理后台【三方应用】读取，无需在 App 内单独配置） */
export async function getSocialClientConfig(
  socialType: number,
  userType: number
): Promise<SocialClientConfig> {
  const url = `${GET_SOCIAL_CLIENT_CONFIG_URL}?socialType=${socialType}&userType=${userType}`;
  const res = await fetch(url);
  const text = await res.text();
  if (!res.ok) throw new Error(`请求失败 (HTTP ${res.status})`);
  let json: Record<string, unknown>;
  try {
    json = JSON.parse(text || '{}') as Record<string, unknown>;
  } catch {
    return { clientId: null, enabled: false };
  }
  const code = json.code != null ? Number(json.code) : null;
  if (code !== null && code !== 0 && code !== 200) {
    return { clientId: null, enabled: false };
  }
  const payload = getPayload(json) as Record<string, unknown>;
  const clientId = typeof payload.clientId === 'string' ? payload.clientId : null;
  const enabled = payload.enabled === true;
  return { clientId, enabled };
}

/** 社交登录：使用微信等第三方授权后得到的 code 完成登录 */
export async function socialLogin(
  type: number,
  code: string,
  state: string,
  deviceId?: string,
  deviceName?: string,
  deviceType?: string
): Promise<LoginResult> {
  const res = await fetch(SOCIAL_LOGIN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type, code, state, deviceId, deviceName, deviceType }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`请求失败 (HTTP ${res.status})`);
  if (!text || !text.trim()) throw new Error('响应为空');
  let json: Record<string, unknown>;
  try {
    json = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error('社交登录失败');
  }
  const codeNum = json.code != null ? Number(json.code) : null;
  if (codeNum !== null && codeNum !== 0 && codeNum !== 200) {
    const msg = (json.msg as string) || '社交登录失败';
    throw new Error(msg);
  }
  const payload = getPayload(json);
  const accessToken = getStr(payload, 'accessToken', 'access_token');
  const refreshToken = getStr(payload, 'refreshToken', 'refresh_token');
  if (!accessToken) throw new Error('社交登录失败，未返回有效凭证');
  return {
    accessToken,
    refreshToken: refreshToken || '',
    userId: getNum(payload, 'userId', 'user_id'),
    tenantId: getNum(payload, 'tenantId', 'tenant_id') ?? (getStr(payload, 'tenantId', 'tenant_id') || undefined),
  };
}

export async function getSocialAuthRedirectUrl(type: number, redirectUri: string): Promise<string> {
  const url = `${SOCIAL_AUTH_REDIRECT_URL}?type=${type}&redirectUri=${encodeURIComponent(redirectUri)}`;
  const res = await fetch(url);
  const text = await res.text();
  if (!res.ok) throw new Error(`请求失败 (HTTP ${res.status})`);
  if (!text || !text.trim()) throw new Error('响应为空');
  let json: Record<string, unknown>;
  try {
    json = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error('授权地址获取失败');
  }
  const codeNum = json.code != null ? Number(json.code) : null;
  if (codeNum !== null && codeNum !== 0 && codeNum !== 200) {
    const msg = (json.msg as string) || '授权地址获取失败';
    throw new Error(msg);
  }
  const payload = getPayload(json);
  const authUrl = getStr(payload, 'authorizeUrl') || getStr(payload, 'url') || getStr(payload, 'data');
  if (!authUrl) throw new Error('授权地址为空');
  return authUrl;
}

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
    deviceId: params.deviceId,
    deviceName: params.deviceName,
    deviceType: params.deviceType,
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
