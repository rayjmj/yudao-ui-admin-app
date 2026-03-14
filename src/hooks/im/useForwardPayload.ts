/**
 * 转发页：payload 与 loadUsers
 */
import { useState, useCallback, useEffect } from 'react';
import { consumePendingForwardPayload, type ForwardPayload } from '@/src/utils/imForwardPayload';
import { getSimpleUserList, type SystemUserVO } from '@/src/services/systemUser';
import { getUserId } from '@/src/store/auth';
import { isUnauthorizedError } from '@/src/services/api';
import { loadPostsMap } from '@/src/features/im/forwardUtils';

export function useForwardPayload() {
  const [payload, setPayload] = useState<ForwardPayload | null>(null);
  const [users, setUsers] = useState<SystemUserVO[]>([]);
  const [postMap, setPostMap] = useState<Map<number | string, string>>(new Map());
  const [loading, setLoading] = useState(true);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const [list, posts] = await Promise.all([getSimpleUserList(), loadPostsMap()]);
      setPostMap(posts);
      const myId = getUserId();
      const enabled = list.filter((u) => (u.status === undefined || u.status === 0) && u.id !== myId);
      setUsers(enabled);
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const p = consumePendingForwardPayload();
    setPayload(p);
  }, []);

  useEffect(() => {
    if (payload !== undefined) {
      loadUsers();
    }
  }, [payload, loadUsers]);

  return { payload, users, postMap, loading };
}
