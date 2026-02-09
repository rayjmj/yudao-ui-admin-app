/**
 * 部门 API（与 Web 端 /system/dept 一致）
 */
import { get } from '@/src/services/api';

export interface DeptVO {
  id: number;
  name: string;
  parentId: number;
  status: number;
  sort: number;
  leaderUserId?: number;
  phone?: string;
  email?: string;
  createTime?: string;
}

/** 获取部门精简列表（树形数据扁平） */
export async function getSimpleDeptList(): Promise<DeptVO[]> {
  const data = await get<DeptVO[]>('/system/dept/simple-list');
  return Array.isArray(data) ? data : [];
}

/** 获取部门列表 */
export async function getDeptList(params?: Record<string, any>): Promise<DeptVO[]> {
  const data = await get<DeptVO[]>('/system/dept/list', params);
  return Array.isArray(data) ? data : [];
}

/** 将扁平部门列表构建为树 */
export interface DeptTreeNode extends DeptVO {
  children: DeptTreeNode[];
}

export function buildDeptTree(list: DeptVO[]): DeptTreeNode[] {
  const map = new Map<number, DeptTreeNode>();
  const roots: DeptTreeNode[] = [];
  // 按 sort 排序
  const sorted = [...list].sort((a, b) => a.sort - b.sort);
  sorted.forEach((d) => map.set(d.id, { ...d, children: [] }));
  sorted.forEach((d) => {
    const node = map.get(d.id)!;
    const parent = map.get(d.parentId);
    if (parent) {
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  });
  return roots;
}
