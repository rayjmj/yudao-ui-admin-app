/**
 * 群聊信息页工具函数
 */
import type { SystemUserVO } from '@/src/services/systemUser';

/** 从 username/name 解析 yudao 用户 ID（yu_123 -> 123） */
export function parseYudaoId(username: string): number | null {
  if (!username?.startsWith('yu_')) return null;
  const id = parseInt(username.slice(3), 10);
  return Number.isNaN(id) ? null : id;
}

/** 根据 userMap 获取成员显示名 */
export function getMemberDisplayName(
  m: { username?: string; name?: string },
  userMap: Map<number, SystemUserVO>,
  fallback: string
): string {
  const u = m.username || m.name || '';
  const id = parseYudaoId(u);
  if (id != null) {
    const user = userMap.get(id);
    if (user) return user.nickname || user.username || u;
  }
  return m.name || m.username || fallback;
}

/** 根据 userMap 获取成员头像 */
export function getMemberAvatar(
  m: { username?: string; name?: string },
  userMap: Map<number, SystemUserVO>
): string | undefined {
  const u = m.username || m.name || '';
  const id = parseYudaoId(u);
  if (id != null) return userMap.get(id)?.avatar;
  return undefined;
}
