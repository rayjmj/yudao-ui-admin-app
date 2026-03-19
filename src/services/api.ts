import { config } from '@/src/config';
import { getToken, getRefreshToken, getTenantId, clearAuth, updateTokens } from '@/src/store/auth';
import { Platform } from 'react-native';
import i18n from 'i18next';

const UNAUTHORIZED_MSG = '账号未登录';

/**
 * 后端被踢出的标识关键字（与 OAuth2TokenServiceImpl.KICKED_MSG 一致）
 * 用于前端匹配 401 响应中的 msg 字段
 */
const KICKED_KEYWORD = '已在其他设备登录';

// 需要忽略的提示（与 Web 端一致）
const IGNORE_MSGS = ['无效的刷新令牌', '刷新令牌已过期'];

// ---------- GET request deduplication ----------
// In-flight GET requests are deduped: same URL returns the same promise
const inflightGets = new Map<string, Promise<unknown>>();

// ---------- Token 无感刷新机制（参考 Web 端实现） ----------
// 是否正在刷新中
let isRefreshing = false;
// 等待刷新完成的请求队列
let waitQueue: Array<{ resolve: () => void; reject: (e: Error) => void }> = [];

/**
 * 使用 refreshToken 刷新 accessToken
 */
async function doRefreshToken(): Promise<boolean> {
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

    // 忽略的错误消息（刷新令牌无效/过期）
    if (json.msg && IGNORE_MSGS.includes(json.msg)) return false;
    if (json.code !== 0 && json.code !== 200) return false;

    const newAccessToken = json.data?.accessToken;
    const newRefreshToken = json.data?.refreshToken;
    if (!newAccessToken || !newRefreshToken) return false;

    // 更新内存和持久化存储
    await updateTokens(newAccessToken, newRefreshToken);
    return true;
  } catch (e: unknown) {
    if (__DEV__) console.warn('[api] doRefreshToken failed', e);
    return false;
  }
}

/**
 * 处理 401：尝试刷新令牌，成功则回放等待队列，失败则清除登录态并通知 UI 弹窗
 * 返回 true 表示刷新成功，调用方应重试请求
 */
async function handleUnauthorized(): Promise<boolean> {
  if (isRefreshing) {
    // 已经有刷新请求在执行，加入等待队列
    return new Promise<boolean>((resolve, reject) => {
      waitQueue.push({
        resolve: () => resolve(true),
        reject: (e: Error) => reject(e),
      });
    });
  }

  isRefreshing = true;
  try {
    const success = await doRefreshToken();
    if (success) {
      // 刷新成功，通知等待队列中的请求重试
      waitQueue.forEach((item) => item.resolve());
      return true;
    } else {
      // 刷新失败，清除登录态 + 通知 UI 弹出"登录已过期"提示
      waitQueue.forEach((item) => item.reject(new Error(UNAUTHORIZED_MSG)));
      await clearAuth();
      import('@/src/utils/sessionMonitor')
        .then((m) => m.notifySessionExpired())
        .catch(() => {});
      return false;
    }
  } catch (e: unknown) {
    if (__DEV__) console.warn('[api] handleUnauthorized failed', e);
    waitQueue.forEach((item) => item.reject(new Error(UNAUTHORIZED_MSG)));
    await clearAuth();
    import('@/src/utils/sessionMonitor')
      .then((m) => m.notifySessionExpired())
      .catch(() => {});
    return false;
  } finally {
    waitQueue = [];
    isRefreshing = false;
  }
}

export function isUnauthorizedError(e: unknown): boolean {
  return e instanceof Error && e.message === UNAUTHORIZED_MSG;
}

/** 检查 msg 是否表示被其他设备踢出 */
export function isKickedError(e: unknown): boolean {
  return e instanceof Error && e.message.includes(KICKED_KEYWORD);
}

/**
 * 检查 Response 是否为 401，若是则尝试刷新 token 或清除登录态并抛出
 * 用于 directUploadCloudFile 等使用原生 fetch 的请求
 */
export async function ensureAuthorized(res: Response): Promise<void> {
  if (res.status !== 401) return;
  await handleUnauthorized();
  throw new Error(UNAUTHORIZED_MSG);
}

const baseURL = config.API_BASE_URL;

/** yudao 后端统一响应：成功 code=0 或 200、data 为业务数据 */
const YUDAO_SUCCESS_CODES = [0, 200];

/**
 * 检查业务响应码是否为 401
 */
function isYudao401(body: unknown): boolean {
  const wrapped = body as { code?: number | string };
  const code = wrapped?.code;
  const codeNum = code != null ? Number(code) : null;
  return codeNum === 401;
}

/**
 * 检查 401 响应是否为"被其他设备踢出"
 */
function isYudaoKicked(body: unknown): boolean {
  const wrapped = body as { msg?: string };
  return !!wrapped?.msg?.includes(KICKED_KEYWORD);
}

/**
 * 处理被踢出：清除登录态 + 发出踢出事件 + 抛异常
 * 不尝试 refresh token（被踢时 refresh token 也已删除）
 */
async function handleKickedResponse(msg: string): Promise<never> {
  await clearAuth();
  import('@/src/utils/sessionMonitor')
    .then((m) => m.notifyKickedByOtherDevice())
    .catch(() => {});
  throw new Error(msg || KICKED_KEYWORD);
}

/**
 * 芋道后端未登录返回 HTTP 200 + { code: 401, msg: "账号未登录" }
 * 必须在业务层检测 code===401 并清空登录态
 */
async function handleYudaoResponse<T>(body: T): Promise<T> {
  const wrapped = body as { code?: number | string; msg?: string; data?: unknown };
  const code = wrapped?.code;
  const codeNum = code != null ? Number(code) : null;
  if (codeNum === 401) {
    const msg = wrapped?.msg ?? '';
    if (msg.includes(KICKED_KEYWORD)) {
      return handleKickedResponse(msg);
    }
    await clearAuth();
    throw new Error(UNAUTHORIZED_MSG);
  }
  if (codeNum !== null && !YUDAO_SUCCESS_CODES.includes(codeNum)) {
    throw new Error(wrapped.msg ?? `请求失败(${code})`);
  }
  if (wrapped?.data !== undefined && wrapped?.data !== null) {
    return wrapped.data as T;
  }
  return body;
}

/** 当前 App 语言映射为后端 Accept-Language：zh/en/ja */
function getApiLocale(): string {
  const lng = i18n.language || '';
  if (/^zh/i.test(lng)) return 'zh';
  if (lng === 'ja') return 'ja';
  return 'en';
}

function buildHeaders(init?: HeadersInit): HeadersInit {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init as Record<string, string>),
  };
  // 供后端识别客户端平台（例如本地开发时 Rocket.Chat serverUrl 的 localhost 兼容处理）
  headers['X-Platform'] = Platform.OS;
  headers['Accept-Language'] = getApiLocale();
  const t = getToken();
  if (t) headers['Authorization'] = `Bearer ${t}`;
  const tid = getTenantId();
  if (tid) headers['tenant-id'] = tid;
  return headers;
}

function buildUrl(path: string, params?: Record<string, string | number | boolean | undefined>): string {
  const url = path.startsWith('http') ? path : `${baseURL}${path}`;
  if (!params || Object.keys(params).length === 0) return url;
  const pairs: string[] = [];
  Object.entries(params).forEach(([k, v]) => {
    if (v === undefined || v === null || v === '') return;
    pairs.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  });
  const q = pairs.join('&');
  return q ? `${url}${url.includes('?') ? '&' : '?'}${q}` : url;
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const text = await res.text();
  if (!text || !text.trim()) {
    throw new Error(`响应为空 (HTTP ${res.status})`);
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`响应不是合法 JSON (HTTP ${res.status})，请检查后端是否开启 API 加密（App 暂不支持解密）`);
  }
}

/**
 * Core request method with auto token refresh and exponential backoff retry
 * - Kicked by other device (code=401 + KICKED_KEYWORD): immediate kicked flow, no refresh
 * - HTTP 401 or business code=401: auto refresh token and retry once
 * - Network errors: retry 3 times with exponential backoff (1s → 2s → 4s)
 * - 4xx errors (except 401): no retry
 */
async function fetchWithAutoRefresh<T>(
  url: string,
  fetchOptions: RequestInit,
  parseResponse: (res: Response) => Promise<T>,
  retryCount = 0
): Promise<T> {
  const MAX_RETRIES = 3;
  const RETRY_DELAYS = [1000, 2000, 4000];

  try {
    let res = await fetch(url, { ...fetchOptions, headers: buildHeaders(fetchOptions.headers) });

    if (res.status === 401) {
      const refreshed = await handleUnauthorized();
      if (refreshed) {
        res = await fetch(url, { ...fetchOptions, headers: buildHeaders(fetchOptions.headers) });
      } else {
        throw new Error(UNAUTHORIZED_MSG);
      }
    }

    if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);

    const body = await parseResponse(res);

    if (isYudao401(body)) {
      // 被踢出：直接走踢出流程，不尝试 refresh
      if (isYudaoKicked(body)) {
        const msg = (body as { msg?: string })?.msg ?? '';
        return handleKickedResponse(msg);
      }
      // 普通 401：尝试刷新 token
      const refreshed = await handleUnauthorized();
      if (refreshed) {
        const retryRes = await fetch(url, { ...fetchOptions, headers: buildHeaders(fetchOptions.headers) });
        if (!retryRes.ok) throw new Error(`HTTP ${retryRes.status}: ${retryRes.statusText}`);
        const retryBody = await parseResponse(retryRes);
        return await handleYudaoResponse(retryBody);
      } else {
        throw new Error(UNAUTHORIZED_MSG);
      }
    }

    return await handleYudaoResponse(body);
  } catch (error) {
    const isNetworkError = error instanceof TypeError || (error as Error).message.includes('Network');
    const is4xxError = (error as Error).message.match(/HTTP 4\d\d/);

    if (isNetworkError && !is4xxError && retryCount < MAX_RETRIES) {
      const delay = RETRY_DELAYS[retryCount] || RETRY_DELAYS[RETRY_DELAYS.length - 1];
      await new Promise(resolve => setTimeout(resolve, delay));
      return fetchWithAutoRefresh(url, fetchOptions, parseResponse, retryCount + 1);
    }
    throw error;
  }
}

/**
 * 请求封装：自动带鉴权、租户头，支持 Token 无感刷新，与 yudao-cloud 一致
 */
export async function request<T = unknown>(path: string, options?: RequestInit): Promise<T> {
  const url = path.startsWith('http') ? path : `${baseURL}${path}`;
  return fetchWithAutoRefresh<T>(url, options ?? {}, (res) => parseJsonOrThrow<T>(res), 0);
}

export async function get<T = unknown>(
  path: string,
  params?: Record<string, string | number | boolean | undefined>
): Promise<T> {
  const url = buildUrl(path, params);
  // Deduplicate concurrent GET requests to the same URL
  const existing = inflightGets.get(url);
  if (existing) return existing as Promise<T>;
  const promise = fetchWithAutoRefresh<T>(url, { method: 'GET' }, (res) => parseJsonOrThrow<T>(res), 0)
    .finally(() => inflightGets.delete(url));
  inflightGets.set(url, promise);
  return promise;
}

export async function post<T = unknown>(path: string, data?: unknown): Promise<T> {
  const url = path.startsWith('http') ? path : `${baseURL}${path}`;
  return fetchWithAutoRefresh<T>(
    url,
    {
      method: 'POST',
      body: data != null ? JSON.stringify(data) : undefined,
    },
    async (res) => {
      const body = await parseJsonOrThrow<T>(res);
      if (typeof body === 'string') {
        throw new Error(
          '响应为加密或非 JSON 文本，请关闭后端 API 加密（yudao.api-encrypt.enable=false）后重试'
        );
      }
      return body;
    },
    0
  );
}

export async function put<T = unknown>(path: string, data?: unknown): Promise<T> {
  const url = path.startsWith('http') ? path : `${baseURL}${path}`;
  return fetchWithAutoRefresh<T>(
    url,
    {
      method: 'PUT',
      body: data != null ? JSON.stringify(data) : undefined,
    },
    (res) => parseJsonOrThrow<T>(res),
    0
  );
}

export async function del<T = unknown>(
  path: string,
  params?: Record<string, string | number | boolean | undefined>
): Promise<T> {
  const url = buildUrl(path, params);
  return fetchWithAutoRefresh<T>(url, { method: 'DELETE' }, async (res) => {
    const text = await res.text();
    if (!text || !text.trim()) return undefined as T;
    try {
      return JSON.parse(text) as T;
    } catch {
      return undefined as T;
    }
  }, 0);
}

export async function delWithBody<T = unknown>(path: string, data?: unknown): Promise<T> {
  const url = path.startsWith('http') ? path : `${baseURL}${path}`;
  return fetchWithAutoRefresh<T>(
    url,
    {
      method: 'DELETE',
      body: data != null ? JSON.stringify(data) : undefined,
    },
    async (res) => {
      const text = await res.text();
      if (!text || !text.trim()) return undefined as T;
      try {
        return JSON.parse(text) as T;
      } catch {
        return undefined as T;
      }
    },
    0
  );
}
