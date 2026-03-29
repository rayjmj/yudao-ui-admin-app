/**
 * Rocket.Chat 代理请求（全部经 yudao 后端）
 */
import { post } from '@/src/services/api';

export async function rcProxy<T>(
  path: string,
  options: { method?: 'GET' | 'POST'; params?: Record<string, string | number>; body?: object } = {}
): Promise<T | null> {
  try {
    const res = await post<Record<string, unknown>>('/system/rocket-chat/proxy', {
      path,
      method: options.method ?? 'GET',
      params: options.params,
      body: options.body,
    });
    const data = (res?.data ?? res) as T;
    return data ?? null;
  } catch (e) {
    if (__DEV__) console.warn('[rcProxy] error', path, e);
    return null;
  }
}
