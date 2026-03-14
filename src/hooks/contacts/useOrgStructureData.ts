/**
 * 组织架构页数据加载
 */
import { useState, useEffect, useCallback } from 'react';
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

export function useOrgStructureData() {
  const { t } = useTranslation();
  const [tree, setTree] = useState<DeptTreeNode[]>([]);
  const [usersByDept, setUsersByDept] = useState<Record<number, SystemUserVO[]>>({});
  const [postMap, setPostMap] = useState<Map<number | string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());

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
      setUsersByDept(byDept);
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

  const toggle = (id: number) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return { tree, usersByDept, postMap, loading, expanded, toggle };
}
