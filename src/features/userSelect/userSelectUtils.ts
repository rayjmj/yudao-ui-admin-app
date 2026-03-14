/**
 * 用户选择页通用工具（审批人、会议参与人、申请人等）
 */
import { getSimplePostList } from '@/src/services/post';
import type { SystemUserVO } from '@/src/services/systemUser';
import type { DeptVO } from '@/src/services/dept';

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
