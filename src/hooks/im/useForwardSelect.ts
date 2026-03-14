/**
 * 转发页：选中用户、搜索、过滤列表
 */
import { useState, useCallback } from 'react';
import type { SystemUserVO } from '@/src/services/systemUser';

export function useForwardSelect(users: SystemUserVO[]) {
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [keyword, setKeyword] = useState('');

  const filtered =
    keyword
      ? users.filter((u) => (u.nickname || '').includes(keyword) || (u.username || '').includes(keyword))
      : users;

  const toggle = useCallback((id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  return { selected, setSelected, keyword, setKeyword, filtered, toggle };
}
