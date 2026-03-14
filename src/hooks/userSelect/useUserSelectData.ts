/**
 * 用户选择页数据加载 hook
 */
import { useState, useEffect, useCallback } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { getSimpleDeptList, type DeptVO } from '@/src/services/dept';
import type { SystemUserVO } from '@/src/services/systemUser';
import { getUserPage, getSimpleUserList } from '@/src/services/systemUser';
import { getUserId } from '@/src/store/auth';
import { isUnauthorizedError } from '@/src/services/api';
import { loadPostsMap } from '@/src/features/userSelect';

export type UserSelectDataMode = 'paginated' | 'simple' | 'simpleExcludeSelf';

async function fetchUsersPaginated(): Promise<SystemUserVO[]> {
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

async function fetchUsersSimpleExcludeSelf(): Promise<SystemUserVO[]> {
  const list = await getSimpleUserList();
  const myId = getUserId();
  return list.filter((u) => (u.status === undefined || u.status === 0) && u.id !== myId);
}

export function useUserSelectData(
  mode: UserSelectDataMode = 'paginated',
  options?: { errorTipKey?: string; tipKey?: string }
) {
  const { t } = useTranslation();
  const tipKey = options?.tipKey ?? 'settings.tip';
  const errorKey = options?.errorTipKey ?? 'approval.create.loadFailed';

  const fetchUsers = useCallback(async (): Promise<SystemUserVO[]> => {
    if (mode === 'simpleExcludeSelf') return fetchUsersSimpleExcludeSelf();
    if (mode === 'simple') return getSimpleUserList();
    return fetchUsersPaginated();
  }, [mode]);

  const [depts, setDepts] = useState<DeptVO[]>([]);
  const [allUsers, setAllUsers] = useState<SystemUserVO[]>([]);
  const [postMap, setPostMap] = useState<Map<number | string, string>>(new Map());
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const [deptList, posts, users] = await Promise.all([
        getSimpleDeptList(),
        loadPostsMap(),
        fetchUsers(),
      ]);
      setDepts(deptList);
      setPostMap(posts);
      setAllUsers(users);
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      Alert.alert(t(tipKey), e instanceof Error ? e.message : t(errorKey));
    } finally {
      setLoading(false);
    }
  }, [fetchUsers, tipKey, errorKey, t]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return { depts, allUsers, postMap, loading };
}
