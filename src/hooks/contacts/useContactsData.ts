import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { getUserPage } from '@/src/services/systemUser';
import { isUnauthorizedError } from '@/src/services/api';
import { getInitial, loadPostsMap, type LetterSection } from '@/src/features/contacts';
import { LETTERS } from '@/src/features/contacts';

export function useContactsData() {
  const { t } = useTranslation();
  const [allUsers, setAllUsers] = useState<import('@/src/services/systemUser').SystemUserVO[]>([]);
  const [postMap, setPostMap] = useState<Map<number | string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const posts = await loadPostsMap();
      setPostMap(posts);
      const list: import('@/src/services/systemUser').SystemUserVO[] = [];
      let pageNo = 1;
      const pageSize = 100;
      while (true) {
        const res = await getUserPage({ pageNo, pageSize, status: 0 });
        const pageList = res?.list ?? [];
        list.push(...pageList.filter((u) => u.status === undefined || u.status === 0));
        if (pageList.length < pageSize) break;
        pageNo += 1;
      }
      setAllUsers(list);
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      Alert.alert(t('settings.tip'), e instanceof Error ? e.message : t('contacts.loadFailed'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [t]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadData();
  }, [loadData]);

  const sections: LetterSection[] = useMemo(() => {
    const byLetter = new Map<string, import('@/src/services/systemUser').SystemUserVO[]>();
    allUsers.forEach((u) => {
      const displayName = u.nickname || u.username || '';
      const letter = getInitial(displayName);
      if (!byLetter.has(letter)) byLetter.set(letter, []);
      byLetter.get(letter)!.push(u);
    });
    const result: LetterSection[] = [];
    LETTERS.forEach((letter) => {
      const list = byLetter.get(letter);
      if (list && list.length > 0) {
        result.push({
          letter,
          data: list.sort((a, b) =>
            (a.nickname || a.username || '').localeCompare(b.nickname || b.username || '', 'zh-Hans')
          ),
        });
      }
    });
    return result;
  }, [allUsers]);

  const letterToSectionIdx = useMemo(() => {
    const map: Record<string, number> = {};
    sections.forEach((sec, idx) => {
      map[sec.letter] = idx;
    });
    return map;
  }, [sections]);

  const getPostName = useCallback(
    (postIds?: number[] | string[]) => {
      if (!postIds || postIds.length === 0) return t('common.employee');
      const first = postIds[0];
      return postMap.get(first) ?? postMap.get(Number(first)) ?? postMap.get(String(first)) ?? t('common.employee');
    },
    [postMap, t]
  );

  return {
    sections,
    letterToSectionIdx,
    loading,
    refreshing,
    onRefresh,
    loadData,
    getPostName,
  };
}
