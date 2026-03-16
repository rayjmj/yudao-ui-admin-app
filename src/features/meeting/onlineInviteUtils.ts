/**
 * 会议邀请工具：缓存 + 预加载，减少打开邀请弹窗时的等待
 */
import { getSimplePostList } from '@/src/services/post';
import { getSimpleUserList } from '@/src/services/systemUser';
import { getSimpleDeptList } from '@/src/services/dept';
import type { SystemUserVO } from '@/src/services/systemUser';
import type { DeptVO } from '@/src/services/dept';

const INVITE_CACHE_TTL_MS = 2 * 60 * 1000; // 2 分钟

type InviteCache = {
  users: SystemUserVO[];
  depts: DeptVO[];
  postMap: Map<number | string, string>;
  ts: number;
};

let inviteCache: InviteCache | null = null;

function isCacheValid(): boolean {
  if (!inviteCache) return false;
  return Date.now() - inviteCache.ts < INVITE_CACHE_TTL_MS;
}

/** 预加载邀请数据（进入会议时后台调用，打开邀请时即可秒开） */
export function preloadInviteData(): void {
  if (isCacheValid()) return;
  Promise.all([getSimpleUserList(), loadPostsMap(), getSimpleDeptList()]).then(
    ([list, postMap, deptList]) => {
      inviteCache = { users: list, depts: deptList, postMap, ts: Date.now() };
    }
  ).catch((e: unknown) => {
    if (__DEV__) console.warn('[onlineInviteUtils] preloadInviteData failed', e);
  });
}

/** 从缓存或接口加载邀请数据 */
export async function loadInviteData(): Promise<InviteCache> {
  if (isCacheValid() && inviteCache) return inviteCache;
  const [list, postMap, deptList] = await Promise.all([
    getSimpleUserList(),
    loadPostsMap(),
    getSimpleDeptList(),
  ]);
  inviteCache = { users: list, depts: deptList, postMap, ts: Date.now() };
  return inviteCache;
}

export interface DeptSection {
  deptId: number;
  deptName: string;
  users: SystemUserVO[];
}

export async function loadPostsMap(): Promise<Map<number | string, string>> {
  try {
    const list = await getSimplePostList();
    const map = new Map<number | string, string>();
    list.forEach((p) => {
      if (p.id != null) {
        map.set(p.id, p.name);
        map.set(String(p.id), p.name);
      }
    });
    return map;
  } catch {
    return new Map();
  }
}

export function getPostName(
  postMap: Map<number | string, string>,
  postIds?: number[] | string[],
  fallback = ''
): string {
  if (!postIds || postIds.length === 0) return fallback;
  const first = postIds[0];
  return postMap.get(first) ?? postMap.get(Number(first)) ?? postMap.get(String(first)) ?? fallback;
}

export function buildDeptSections(
  depts: DeptVO[],
  allUsers: SystemUserVO[],
  searchKeyword: string,
  t: (key: string) => string
): DeptSection[] {
  const keyword = searchKeyword.trim().toLowerCase();
  const filtered = keyword
    ? allUsers.filter(
        (u) =>
          (u.nickname || '').toLowerCase().includes(keyword) ||
          (u.username || '').toLowerCase().includes(keyword)
      )
    : allUsers;

  const usersByDept = new Map<number, SystemUserVO[]>();
  filtered.forEach((u) => {
    const deptId = u.deptId ?? 0;
    if (!usersByDept.has(deptId)) usersByDept.set(deptId, []);
    usersByDept.get(deptId)!.push(u);
  });

  const sorted = [...depts].sort((a, b) => a.sort - b.sort);
  const deptIdSet = new Set(depts.map((d) => d.id));

  const result: DeptSection[] = sorted
    .filter((d) => (usersByDept.get(d.id)?.length ?? 0) > 0)
    .map((d) => ({
      deptId: d.id,
      deptName: d.name,
      users: (usersByDept.get(d.id) ?? []).sort((a, b) =>
        (a.nickname || a.username || '').localeCompare(b.nickname || b.username || '', 'zh-Hans')
      ),
    }));

  const otherIds = [...usersByDept.keys()].filter((id) => !deptIdSet.has(id));
  otherIds.forEach((deptId) => {
    const list = usersByDept.get(deptId) ?? [];
    if (list.length > 0) {
      result.push({
        deptId,
        deptName: t('common.unassignedDept'),
        users: list.sort((a, b) =>
          (a.nickname || a.username || '').localeCompare(b.nickname || b.username || '', 'zh-Hans')
        ),
      });
    }
  });

  return result;
}
