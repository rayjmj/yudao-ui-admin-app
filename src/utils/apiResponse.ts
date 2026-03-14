/**
 * Extract list from API response (handles various response shapes)
 */
export function extractList<T>(res: unknown): T[] {
  if (!res) return [];
  if (Array.isArray(res)) return res as T[];
  if (typeof res !== 'object') return [];
  const r = res as Record<string, unknown>;
  for (const key of ['list', 'records', 'rows']) {
    const arr =
      r[key] ??
      (r.data && typeof r.data === 'object'
        ? (r.data as Record<string, unknown>)[key]
        : undefined);
    if (Array.isArray(arr)) return arr as T[];
  }
  return [];
}
