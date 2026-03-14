import { useCallback, useEffect, useRef, useState } from 'react';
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
  getProcessInstanceMyPage,
  type ProcessInstanceMyItem,
} from '@/src/services/bpm/processInstance';
import { getApprovalDrafts } from '@/src/utils/approvalDrafts';

export type SubmittedListItem =
  | (ProcessInstanceMyItem & { isDraft?: false })
  | {
      id: string;
      name: string;
      createTime: string;
      definitionId: string;
      isDraft: true;
    };

type SubmittedQuery = {
  pageNo: number;
  pageSize: number;
  name: string;
  status: number | undefined;
  category: string;
  processDefinitionKey: string;
  createTime: [string, string] | null;
};

function extractList<T>(res: unknown): T[] {
  if (!res) return [];
  if (Array.isArray(res)) return res as T[];
  if (typeof res !== 'object') return [];
  const r = res as Record<string, unknown>;
  for (const key of ['list', 'records', 'rows']) {
    const arr =
      r[key] ??
      (r.data && typeof r.data === 'object'
        ? (r.data as Record<string, unknown>)[key]
        : undefined);
    if (Array.isArray(arr)) return arr as T[];
  }
  return [];
}

export function useSubmittedList() {
  const { t, i18n } = useTranslation();
  const langSubmitted = i18n.language?.startsWith('zh')
    ? 'zh'
    : i18n.language?.startsWith('ja')
      ? 'ja'
      : i18n.language?.startsWith('en')
        ? 'en'
        : undefined;

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );
  useEffect(() => {
    if (debounceRef.current != null) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => {
      if (debounceRef.current != null) clearTimeout(debounceRef.current);
    };
  }, [search]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [list, setList] = useState<SubmittedListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [categories, setCategories] = useState<CategorySimple[]>([]);
  const [definitions, setDefinitions] = useState<ProcessDefinitionItem[]>([]);
  const [filterStatus, setFilterStatus] = useState<number | undefined>(
    undefined
  );
  const [filterCategory, setFilterCategory] = useState<string>('');
  const [filterProcessKey, setFilterProcessKey] = useState<string>('');
  const [filterCreateTime, setFilterCreateTime] = useState<
    [string, string] | null
  >(null);

  const queryRef = useRef<SubmittedQuery>({
    pageNo: 1,
    pageSize: 20,
    name: '',
    status: undefined,
    category: '',
    processDefinitionKey: '',
    createTime: null,
  });

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getCategorySimpleList(langSubmitted ? { lang: langSubmitted } : undefined),
      getProcessDefinitionList({
        suspensionState: 1,
        ...(langSubmitted ? { lang: langSubmitted } : {}),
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
  }, [langSubmitted]);

  const getList = useCallback(async () => {
    const q = queryRef.current;
    setError(null);
    setLoading(true);
    const kw = q.name.trim().toLowerCase();
    const baseReq = {
      pageNo: q.pageNo,
      pageSize: q.pageSize,
      status: q.status,
      category: q.category || undefined,
      processDefinitionKey: q.processDefinitionKey || undefined,
      createTime: q.createTime ?? undefined,
    };
    const getSubmittedSearchableText = (
      item: ProcessInstanceMyItem & Record<string, unknown>
    ) => {
      const name =
        (item.name as string) ||
        (item.processInstance as { name?: string } | undefined)?.name ||
        (item.process_instance as { name?: string } | undefined)?.name ||
        (item as { processInstanceName?: string }).processInstanceName ||
        '';
      const su = (item.startUser ||
        (item as { start_user?: { nickname?: string } }).start_user) as
        | { nickname?: string }
        | undefined;
      const nickname = su?.nickname || '';
      return `${name} ${t('approval.starterLabel')} ${nickname}`;
    };
    const toLower = (s: string) =>
      s.replace(/[A-Za-z]/g, (c) =>
        c >= 'A' && c <= 'Z'
          ? String.fromCharCode(c.charCodeAt(0) + 32)
          : c);
    const norm = (s: string) =>
      toLower(
        s
          .replace(/\s/g, '')
          .replace(/[\uff01-\uff5e]/g, (c) =>
            String.fromCharCode(c.charCodeAt(0) - 0xfee0)
          )
      );
    const normKw = norm(kw);
    const matchTitle = (item: ProcessInstanceMyItem & Record<string, unknown>) => {
      if (!kw) return true;
      const text = getSubmittedSearchableText(item);
      return norm(text).indexOf(normKw) >= 0 || text.toLowerCase().includes(kw);
    };

    try {
      const drafts = await getApprovalDrafts();
      const draftRows: SubmittedListItem[] = drafts.map((d) => ({
        id: d.id,
        name: d.definitionName,
        createTime: d.createTime,
        definitionId: d.definitionId,
        isDraft: true as const,
      }));

      let apiList: ProcessInstanceMyItem[] = [];
      if (kw) {
        const res = await getProcessInstanceMyPage({
          pageNo: 1,
          pageSize: 100,
        });
        const raw = extractList(res) as (ProcessInstanceMyItem &
          Record<string, unknown>)[];
        let filtered = raw.filter((item) => matchTitle(item));
        if (q.status !== undefined && q.status !== null) {
          filtered = filtered.filter((item) => item.status === q.status);
        }
        filtered.sort((a, b) =>
          String(b.createTime ?? b.startTime ?? '').localeCompare(
            String(a.createTime ?? a.startTime ?? '')
          )
        );
        apiList = filtered.slice(0, 20);
      } else {
        const res = await getProcessInstanceMyPage(baseReq);
        apiList = extractList(res) as ProcessInstanceMyItem[];
      }

      if (q.status !== undefined) {
        setList(apiList);
        setTotal(apiList.length);
      } else {
        const draftFiltered = kw
          ? draftRows.filter((d) =>
              (d.name || '').toLowerCase().includes(kw)
            )
          : draftRows;
        setList([...draftFiltered, ...apiList]);
        setTotal(apiList.length + draftFiltered.length);
      }
    } catch (e) {
      setError(
        e instanceof Error ? e.message : t('approval.create.loadFailed')
      );
    } finally {
      setLoading(false);
    }
  }, [t]);

  const submittedSkipEffectRef = useRef(false);
  const handleQuery = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const next = search.trim();
    setDebouncedSearch(next);
    submittedSkipEffectRef.current = true;
    queryRef.current.pageNo = 1;
    queryRef.current.name = next;
    queryRef.current.status = filterStatus;
    queryRef.current.category = filterCategory;
    queryRef.current.processDefinitionKey = filterProcessKey;
    queryRef.current.createTime = filterCreateTime;
    getList();
  }, [
    search,
    filterStatus,
    filterCategory,
    filterProcessKey,
    filterCreateTime,
    getList,
  ]);

  useEffect(() => {
    if (submittedSkipEffectRef.current) {
      submittedSkipEffectRef.current = false;
      return;
    }
    queryRef.current.pageNo = 1;
    queryRef.current.name = debouncedSearch;
    queryRef.current.status = filterStatus;
    queryRef.current.category = filterCategory;
    queryRef.current.processDefinitionKey = filterProcessKey;
    queryRef.current.createTime = filterCreateTime;
    getList();
  }, [
    debouncedSearch,
    filterStatus,
    filterCategory,
    filterProcessKey,
    filterCreateTime,
    getList,
  ]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    queryRef.current.pageNo = 1;
    await getList();
    setRefreshing(false);
  }, [getList]);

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
    search,
    setSearch,
    loading,
    refreshing,
    list,
    total,
    error,
    categories,
    definitions,
    filterStatus,
    setFilterStatus,
    filterCategory,
    setFilterCategory,
    filterProcessKey,
    setFilterProcessKey,
    filterCreateTime,
    setFilterCreateTime,
    handleQuery,
    refresh,
    updateQueryCreateTime,
  };
}
