import { get, post } from '@/src/services/api';
import { getCachedUserProfile } from '@/src/store/userProfile';

export interface DataEaseEntryItem {
  id: string;
  name: string;
  dvId: string;
  busiFlag: string;
  order: number;
}

export interface DataEaseEmbedTokenResp {
  embeddedToken: string;
  embedUrl: string;
}

type RoleLike = { id?: number; name?: string };

export interface DataEaseAuthorizeUrlReq {
  redirectUri?: string;
  target?: string;
}

export interface DataEaseAuthorizeUrlResp {
  authorizeUrl: string;
  state?: string;
  nonce?: string;
}

function parseRoleIds(raw: string | undefined): number[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n));
}

function parseRoleNames(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export async function getDataEaseAuthorizeUrl(
  payload: DataEaseAuthorizeUrlReq
): Promise<DataEaseAuthorizeUrlResp> {
  const data = await post<DataEaseAuthorizeUrlResp>('/system/dataease/oidc/authorize-url', payload);
  return data;
}

export interface DataEaseCallbackLoginReq {
  code: string;
  state: string;
  nonce: string;
  redirectUri?: string;
}

export interface DataEaseCallbackLoginResp {
  accessToken: string;
  refreshToken?: string;
  userId?: number;
  tenantId?: number | string;
}

let latestAuthorizeState: string | null = null;
let latestAuthorizeNonce: string | null = null;
let latestAuthorizeTimestamp: number | null = null;

/** Maximum age for authorize state/nonce (5 minutes) */
const AUTHORIZE_MAX_AGE_MS = 5 * 60 * 1000;

export function setLatestDataEaseAuthorizeState(state?: string | null): void {
  latestAuthorizeState = state ?? null;
  latestAuthorizeTimestamp = state ? Date.now() : null;
}

export function consumeLatestDataEaseAuthorizeState(): string | null {
  const value = latestAuthorizeState;
  const ts = latestAuthorizeTimestamp;
  latestAuthorizeState = null;
  latestAuthorizeTimestamp = null;
  if (!value || !ts) return null;
  // Reject expired state (older than 5 minutes)
  if (Date.now() - ts > AUTHORIZE_MAX_AGE_MS) return null;
  return value;
}

export function setLatestDataEaseAuthorizeNonce(nonce?: string | null): void {
  latestAuthorizeNonce = nonce ?? null;
}

export function consumeLatestDataEaseAuthorizeNonce(): string | null {
  const value = latestAuthorizeNonce;
  latestAuthorizeNonce = null;
  return value;
}

export async function callbackDataEaseLogin(
  payload: DataEaseCallbackLoginReq
): Promise<DataEaseCallbackLoginResp> {
  return post<DataEaseCallbackLoginResp>('/system/dataease/oidc/callback-login', payload);
}

/** 获取当前用户有权限的报表入口列表（仅仪表板，App 端下拉用） */
export async function getDataEaseEntryList(): Promise<DataEaseEntryItem[]> {
  const res = await get<unknown>('/system/dataease/entry/list');
  if (Array.isArray(res)) return res;
  const body = res as { code?: number; data?: DataEaseEntryItem[] };
  const data = body?.data;
  return Array.isArray(data) ? data : [];
}

/** 获取单张仪表板嵌入 Token（用于 WebView 加载） */
export async function getDataEaseEmbedToken(dvId: string, busiFlag: 'dashboard' | 'dataV' = 'dashboard'): Promise<DataEaseEmbedTokenResp> {
  const res = await get<unknown>('/system/dataease/embed/token', { dvId, busiFlag });
  // get() 经 handleYudaoResponse 已解包，直接得到 { embeddedToken, embedUrl }；兼容原始 { code, data } 结构
  const payload =
    (res as { data?: DataEaseEmbedTokenResp }).data != null &&
    typeof (res as { data: unknown }).data === 'object'
      ? ((res as { data: DataEaseEmbedTokenResp }).data)
      : (res as DataEaseEmbedTokenResp);
  const embeddedToken = payload?.embeddedToken;
  const embedUrl = payload?.embedUrl;
  if (!embeddedToken || !embedUrl) {
    const raw = typeof res === 'object' && res !== null ? JSON.stringify(res).slice(0, 200) : String(res);
    throw new Error(`未获取到嵌入信息，请检查 BI 访问配置。原始响应: ${raw}`);
  }
  return { embeddedToken, embedUrl };
}

export function hasDataEaseAccess(): boolean {
  const profile = getCachedUserProfile();
  const roles: RoleLike[] = profile?.roles ?? [];
  if (roles.length === 0) return false;

  const roleIds = parseRoleIds(process.env.EXPO_PUBLIC_BI_ROLE_IDS);
  const roleNames = parseRoleNames(process.env.EXPO_PUBLIC_BI_ROLE_NAMES);
  if (roleIds.length > 0 || roleNames.length > 0) {
    return roles.some((r) => roleIds.includes(Number(r.id)) || roleNames.includes(String(r.name ?? '')));
  }

  // 默认仅超级管理员可见，避免普通员工默认暴露 BI 入口
  return roles.some((r) => Number(r.id) === 1 || ['超级管理员', '管理员', 'admin'].includes(String(r.name ?? '')));
}
