import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getCategorySimpleList,
  type CategorySimple,
} from '@/src/services/bpm/category';
import {
  getProcessDefinitionList,
  type ProcessDefinitionItem,
} from '@/src/services/bpm/definition';
import {
  approveTask,
  rejectTask,
  type TaskDoneItem,
  type TaskTodoItem,
} from '@/src/services/bpm/task';
import { getApprovalCcReadIds } from '@/src/utils/approvalCcReadIds';
import { useApprovalApplicantFilter } from '@/src/contexts/ApprovalApplicantFilterContext';
import {
  fetchMyApprovalList,
  type MyApprovalQuery,
} from '@/src/features/approval/myApprovalListFetch';
import type { ApprovalSubTab } from '@/src/features/approval/approvalConstants';

export function useMyApprovalList(onPendingCountChange?: (n: number) => void) {
  const { t, i18n } = useTranslation();
  const langForFilter = i18n.language?.startsWith('zh')
    ? 'zh'
    : i18n.language?.startsWith('ja')
      ? 'ja'
      : i18n.language?.startsWith('en')
        ? 'en'
        : undefined;
  const { applicants } = useApprovalApplicantFilter();

  const [subTab, setSubTab] = useState<ApprovalSubTab>('pending');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [todoList, setTodoList] = useState<TaskTodoItem[]>([]);
  const [doneList, setDoneList] = useState<TaskDoneItem[]>([]);
  const [ccList, setCcList] = useState<TaskDoneItem[]>([]);
  const [todoTotal, setTodoTotal] = useState(0);
  const [doneTotal, setDoneTotal] = useState(0);
  const [ccTotal, setCcTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const [categories, setCategories] = useState<CategorySimple[]>([]);
  const [definitions, setDefinitions] = useState<ProcessDefinitionItem[]>([]);
  const [filterCategory, setFilterCategory] = useState<string>('');
  const [filterProcessKey, setFilterProcessKey] = useState<string>('');
  const [filterCreateTime, setFilterCreateTime] = useState<[string, string] | null>(null);
  const [filterDoneStatus, setFilterDoneStatus] = useState<number | undefined>(undefined);
  const [filterCcStatus, setFilterCcStatus] = useState<number | undefined>(undefined);
  const [filterCcRead, setFilterCcRead] = useState<'all' | 'read' | 'unread'>('all');
  const [ccReadIds, setCcReadIds] = useState<Set<string>>(new Set());
  const [batchMode, setBatchMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [batchSubmitting, setBatchSubmitting] = useState(false);

  const queryRef = useRef<MyApprovalQuery>({
    subTab: 'pending',
    pageNo: 1,
    name: '',
    category: '',
    processDefinitionKey: '',
    createTime: null,
    doneStatus: undefined,
    ccStatus: undefined,
    startUserIds: [],
  });
  const queryVersionRef = useRef(0);
  const applicantIdsKey = useMemo(() => applicants.map((a) => a.id).join(','), [applicants]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getCategorySimpleList(langForFilter ? { lang: langForFilter } : undefined),
      getProcessDefinitionList({
        suspensionState: 1,
        ...(langForFilter ? { lang: langForFilter } : {}),
      }),
    ])
      .then(([cats, defs]) => {
        if (!cancelled) {
          setCategories(cats ?? []);
          setDefinitions(defs ?? []);
        }
      })
      .catch(() => {
        if (!cancelled) setDefinitions([]);
      });
    return () => {
      cancelled = true;
    };
  }, [langForFilter]);

  const baseParams = useCallback(
    (overrides?: { name?: string | null }) => ({
      pageNo: 1,
      pageSize: 20,
      name:
        overrides && 'name' in overrides
          ? overrides.name || undefined
          : (queryRef.current.name.trim() || undefined),
      category: queryRef.current.category || undefined,
      processDefinitionKey: queryRef.current.processDefinitionKey || undefined,
      createTime: queryRef.current.createTime ?? undefined,
    }),
    []
  );

  const getList = useCallback(async () => {
    queryVersionRef.current += 1;
    const versionWhenStarted = queryVersionRef.current;
    setError(null);
    setLoading(true);
    const q = queryRef.current;
    const isStale = () => queryVersionRef.current !== versionWhenStarted;

    try {
      const result = await fetchMyApprovalList(q, baseParams, isStale);
      if (isStale()) return;
      if (result.todoList !== undefined) setTodoList(result.todoList);
      if (result.todoTotal !== undefined) setTodoTotal(result.todoTotal);
      if (result.doneList !== undefined) setDoneList(result.doneList);
      if (result.doneTotal !== undefined) setDoneTotal(result.doneTotal);
      if (result.ccList !== undefined) setCcList(result.ccList);
      if (result.ccTotal !== undefined) setCcTotal(result.ccTotal);
    } catch (e) {
      if (!isStale())
        setError(e instanceof Error ? e.message : t('approval.create.loadFailed'));
    } finally {
      if (!isStale()) setLoading(false);
    }
  }, [baseParams, t]);

  const [debouncedSearch, setDebouncedSearch] = useState('');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    if (debounceRef.current != null) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => {
      if (debounceRef.current != null) clearTimeout(debounceRef.current);
    };
  }, [search]);

  const skipEffectRef = useRef(false);
  useEffect(() => {
    if (skipEffectRef.current) {
      skipEffectRef.current = false;
      return;
    }
    queryRef.current.subTab = subTab;
    queryRef.current.pageNo = 1;
    queryRef.current.name = debouncedSearch;
    queryRef.current.category = filterCategory || '';
    queryRef.current.processDefinitionKey = filterProcessKey || '';
    queryRef.current.createTime = filterCreateTime;
    queryRef.current.doneStatus = subTab === 'done' ? filterDoneStatus : undefined;
    queryRef.current.ccStatus = subTab === 'cc' ? filterCcStatus : undefined;
    queryRef.current.startUserIds = applicants.map((a) => a.id);
    getList();
  }, [
    debouncedSearch,
    subTab,
    filterCategory,
    filterProcessKey,
    filterCreateTime,
    filterDoneStatus,
    filterCcStatus,
    applicantIdsKey,
    getList,
    applicants,
  ]);

  useEffect(() => {
    if (subTab !== 'cc') return;
    let cancelled = false;
    getApprovalCcReadIds().then((set) => {
      if (!cancelled) setCcReadIds(set);
    });
    return () => {
      cancelled = true;
    };
  }, [subTab]);

  useEffect(() => {
    onPendingCountChange?.(todoTotal);
  }, [todoTotal, onPendingCountChange]);

  const handleQuery = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const next = search.trim();
    setDebouncedSearch(next);
    skipEffectRef.current = true;
    queryRef.current.name = next;
    queryRef.current.subTab = subTab;
    queryRef.current.pageNo = 1;
    queryRef.current.category = filterCategory || '';
    queryRef.current.processDefinitionKey = filterProcessKey || '';
    queryRef.current.createTime = filterCreateTime;
    queryRef.current.doneStatus = subTab === 'done' ? filterDoneStatus : undefined;
    queryRef.current.ccStatus = subTab === 'cc' ? filterCcStatus : undefined;
    queryRef.current.startUserIds = applicants.map((a) => a.id);
    getList();
  }, [
    search,
    subTab,
    filterCategory,
    filterProcessKey,
    filterCreateTime,
    filterDoneStatus,
    filterCcStatus,
    applicantIdsKey,
    getList,
    applicants,
  ]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    queryRef.current.pageNo = 1;
    await getList();
    setRefreshing(false);
  }, [getList]);

  const ccListFiltered = useMemo(() => {
    if (subTab !== 'cc' || filterCcRead === 'all') return ccList;
    return ccList.filter((item) => {
      const read = ccReadIds.has(item.id);
      return filterCcRead === 'read' ? read : !read;
    });
  }, [subTab, ccList, filterCcRead, ccReadIds]);

  const list: (TaskTodoItem | TaskDoneItem)[] =
    subTab === 'pending' ? todoList : subTab === 'done' ? doneList : ccListFiltered;

  const handleBatchApprove = useCallback(async () => {
    if (selectedIds.size === 0) return;
    setBatchSubmitting(true);
    try {
      for (const id of selectedIds) {
        await approveTask({ id });
      }
      setSelectedIds(new Set());
      setBatchMode(false);
      handleQuery();
    } catch (e) {
      const { Alert } = require('react-native');
      Alert.alert(
        t('approval.batch.approveFailed'),
        e instanceof Error ? e.message : t('common.retry')
      );
    } finally {
      setBatchSubmitting(false);
    }
  }, [selectedIds, handleQuery, t]);

  const handleBatchReject = useCallback(() => {
    if (selectedIds.size === 0) return;
    const { Alert } = require('react-native');
    Alert.alert(
      t('approval.batch.rejectConfirm'),
      t('approval.batch.rejectConfirmMessage', { count: selectedIds.size }),
      [
        { text: t('settings.cancel'), style: 'cancel' },
        {
          text: t('approval.detail.confirmReject'),
          style: 'destructive',
          onPress: async () => {
            setBatchSubmitting(true);
            try {
              for (const id of selectedIds) {
                await rejectTask({ id });
              }
              setSelectedIds(new Set());
              setBatchMode(false);
              handleQuery();
            } catch (e) {
              Alert.alert(
                t('approval.batch.rejectFailed'),
                e instanceof Error ? e.message : t('common.retry')
              );
            } finally {
              setBatchSubmitting(false);
            }
          },
        },
      ]
    );
  }, [selectedIds, handleQuery, t]);

  const toggleBatchMode = useCallback(() => {
    setBatchMode((v) => {
      if (v) setSelectedIds(new Set());
      return !v;
    });
  }, []);

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const markCcAsRead = useCallback((taskId: string) => {
    const { markApprovalCcAsRead } = require('@/src/utils/approvalCcReadIds');
    markApprovalCcAsRead(taskId);
    setCcReadIds((prev) => new Set(prev).add(taskId));
  }, []);

  const updateQueryCreateTime = useCallback(
    (range: [string, string] | null) => {
      setFilterCreateTime(range);
      queryRef.current.createTime = range;
      queryRef.current.pageNo = 1;
      getList();
    },
    [getList]
  );

  return {
    subTab,
    setSubTab,
    search,
    setSearch,
    loading,
    refreshing,
    error,
    list,
    categories,
    definitions,
    filterCategory,
    setFilterCategory,
    filterProcessKey,
    setFilterProcessKey,
    filterCreateTime,
    setFilterCreateTime,
    filterDoneStatus,
    setFilterDoneStatus,
    filterCcStatus,
    setFilterCcStatus,
    filterCcRead,
    setFilterCcRead,
    batchMode,
    selectedIds,
    batchSubmitting,
    handleQuery,
    refresh,
    handleBatchApprove,
    handleBatchReject,
    toggleBatchMode,
    toggleSelect,
    markCcAsRead,
    updateQueryCreateTime,
    applicants,
  };
}
