/**
 * 组织架构页数据加载
 */
import { useState, useEffect, useCallback, useMemo } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { getSimpleDeptList, buildDeptTree, type DeptTreeNode } from '@/src/services/dept';
import { getUserPage } from '@/src/services/systemUser';
import type { SystemUserVO } from '@/src/services/systemUser';
import { isUnauthorizedError } from '@/src/services/api';
import { loadPostsMap } from '@/src/features/userSelect';

async function fetchAllUsers(): Promise<SystemUserVO[]> {
  const list: SystemUserVO[] = [];
  let pageNo = 1;
  const pageSize = 100;
  while (true) {
    const res = await getUserPage({ pageNo, pageSize, status: 0 });
    const pageList = res?.list ?? [];
    list.push(...pageList.filter((u) => u.status === undefined || u.status === 0));
    if (pageList.length < pageSize) break;
    pageNo += 1;
  }
  return list;
}

/** 从树中查找节点，返回从根到目标的路径 */
function findPathToNode(
  roots: DeptTreeNode[],
  targetId: number
): DeptTreeNode[] | null {
  for (const node of roots) {
    if (node.id === targetId) return [node];
    const sub = findPathToNode(node.children, targetId);
    if (sub) return [node, ...sub];
  }
  return null;
}

/** 收集树中所有部门 id */
function collectDeptIds(node: DeptTreeNode): number[] {
  return [node.id, ...node.children.flatMap(collectDeptIds)];
}

export type BreadcrumbItem = { id: number; name: string };

export function useOrgStructureData() {
  const { t } = useTranslation();
  const [tree, setTree] = useState<DeptTreeNode[]>([]);
  const [allUsersByDept, setAllUsersByDept] = useState<Record<number, SystemUserVO[]>>({});
  const [postMap, setPostMap] = useState<Map<number | string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [deptList, posts, users] = await Promise.all([
        getSimpleDeptList(),
        loadPostsMap(),
        fetchAllUsers(),
      ]);
      setPostMap(posts);
      setTree(buildDeptTree(deptList));
      const byDept: Record<number, SystemUserVO[]> = {};
      users.forEach((u) => {
        const id = u.deptId ?? 0;
        if (!byDept[id]) byDept[id] = [];
        byDept[id].push(u);
      });
      setAllUsersByDept(byDept);
      setExpanded(new Set());
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      Alert.alert(t('common.tip'), e instanceof Error ? e.message : t('contacts.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // 搜索过滤
  const { usersByDept, searchExpandedDepts } = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { usersByDept: allUsersByDept, searchExpandedDepts: null as Set<number> | null };

    const filtered: Record<number, SystemUserVO[]> = {};
    const deptIds = new Set<number>();

    for (const [deptIdStr, users] of Object.entries(allUsersByDept)) {
      const deptId = Number(deptIdStr);
      const matched = users.filter((u) => {
        const name = (u.nickname || u.username || '').toLowerCase();
        return name.includes(q);
      });
      if (matched.length > 0) {
        filtered[deptId] = matched;
        deptIds.add(deptId);
        // 展开匹配用户所在部门的所有父级
        const path = findPathToNode(tree, deptId);
        if (path) path.forEach((n) => deptIds.add(n.id));
      }
    }
    return { usersByDept: filtered, searchExpandedDepts: deptIds };
  }, [searchQuery, allUsersByDept, tree]);

  // 搜索模式下的展开状态
  const effectiveExpanded = searchExpandedDepts ?? expanded;

  // 面包屑：从展开的节点中计算最深路径
  const breadcrumb = useMemo<BreadcrumbItem[]>(() => {
    if (searchQuery.trim()) return [];
    if (expanded.size === 0) return [];

    // 找到最深的展开链
    let deepestPath: BreadcrumbItem[] = [];

    function findDeepestExpanded(nodes: DeptTreeNode[], path: BreadcrumbItem[]) {
      for (const node of nodes) {
        if (expanded.has(node.id)) {
          const currentPath = [...path, { id: node.id, name: node.name }];
          if (currentPath.length > deepestPath.length) {
            deepestPath = currentPath;
          }
          findDeepestExpanded(node.children, currentPath);
        }
      }
    }

    findDeepestExpanded(tree, []);
    return deepestPath;
  }, [expanded, tree, searchQuery]);

  const toggle = (id: number) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        // 收起：同时收起所有子部门
        const node = findNodeById(tree, id);
        if (node) collectDeptIds(node).forEach((cid) => next.delete(cid));
        else next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  /** 面包屑点击：收起该级及以下 */
  const collapseFromBreadcrumb = (deptId: number) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      const node = findNodeById(tree, deptId);
      if (node) {
        // 收起该节点下所有子节点，但保留该节点本身不展开
        collectDeptIds(node).forEach((cid) => next.delete(cid));
      }
      return next;
    });
  };

  return {
    tree,
    usersByDept,
    postMap,
    loading,
    expanded: effectiveExpanded,
    toggle,
    searchQuery,
    setSearchQuery,
    breadcrumb,
    collapseFromBreadcrumb,
    isSearching: searchQuery.trim().length > 0,
  };
}

function findNodeById(roots: DeptTreeNode[], id: number): DeptTreeNode | null {
  for (const node of roots) {
    if (node.id === id) return node;
    const found = findNodeById(node.children, id);
    if (found) return found;
  }
  return null;
}
