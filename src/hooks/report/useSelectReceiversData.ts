/**
 * 选择汇报对象页数据加载
 */
import { useState, useEffect, useCallback } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { getSimpleDeptList } from '@/src/services/dept';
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

export function useSelectReceiversData() {
  const { t } = useTranslation();
  const [depts, setDepts] = useState<Awaited<ReturnType<typeof getSimpleDeptList>>>([]);
  const [allUsers, setAllUsers] = useState<SystemUserVO[]>([]);
  const [postMap, setPostMap] = useState<Map<number | string, string>>(new Map());
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const [deptList, posts, users] = await Promise.all([
        getSimpleDeptList(),
        loadPostsMap(),
        fetchAllUsers(),
      ]);
      setDepts(deptList);
      setPostMap(posts);
      setAllUsers(users);
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      Alert.alert(t('settings.tip'), e instanceof Error ? e.message : t('report.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return { depts, allUsers, postMap, loading };
}
