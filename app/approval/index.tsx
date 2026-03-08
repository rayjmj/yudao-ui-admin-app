import { useTranslation } from 'react-i18next';
import { Theme, ApprovalTheme, rpx } from '@/constants/theme';
import { useApprovalApplicantFilter } from '@/src/contexts/ApprovalApplicantFilterContext';
import DateRangePickerModal from '@/src/platform/DateRangePickerModal';
import { IconFA } from '@/src/platform/IconFA';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useAppFocusEffect } from '@/src/platform/useFocusEffect';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import {
  getCategorySimpleList,
  type CategorySimple,
} from '@/src/services/bpm/category';
import {
  getProcessDefinitionList,
  getSimpleProcessDefinitionList,
  type ProcessDefinitionItem,
} from '@/src/services/bpm/definition';
import {
  getProcessInstanceMyPage,
  type ProcessInstanceMyItem,
} from '@/src/services/bpm/processInstance';
import {
  approveTask,
  getTaskCopyPage,
  getTaskDonePage,
  getTaskTodoPage,
  rejectTask,
  type TaskDoneItem,
  type TaskTodoItem,
} from '@/src/services/bpm/task';
import { getApprovalCcReadIds, markApprovalCcAsRead } from '@/src/utils/approvalCcReadIds';
import { getApprovalDrafts } from '@/src/utils/approvalDrafts';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View
} from 'react-native';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// 流程实例状态（与 Web BpmProcessInstanceStatus 一致）；label 由 t 提供
const PROCESS_INSTANCE_STATUS_OPTIONS = (t: (k: string) => string) => [
  { label: t('approval.status.all'), value: undefined as number | undefined },
  { label: t('approval.status.pending'), value: 1 },
  { label: t('approval.status.approved'), value: 2 },
  { label: t('approval.status.rejected'), value: 3 },
  { label: t('approval.status.cancelled'), value: 4 },
];

const DONE_STATUS_OPTIONS = (t: (k: string) => string) => [
  { label: t('approval.status.all'), value: undefined as number | undefined },
  { label: t('approval.status.approved'), value: 2 },
  { label: t('approval.status.rejectedShort'), value: 3 },
];

const CC_READ_OPTIONS = (t: (k: string) => string) => [
  { label: t('approval.status.all'), value: 'all' as const },
  { label: t('common.read'), value: 'read' as const },
  { label: t('common.unread'), value: 'unread' as const },
];

// ─── 底部 Tab 定义 ────────────────────────────────────────────
type BottomTab = 'start' | 'myApproval' | 'submitted';

const BOTTOM_TABS_KEYS: { key: BottomTab; labelKey: string; icon: string; iconActive: string }[] = [
  { key: 'start', labelKey: 'approval.tabs.start', icon: 'plus-square-o', iconActive: 'plus-square-o' },
  { key: 'myApproval', labelKey: 'approval.tabs.myApproval', icon: 'clipboard', iconActive: 'clipboard' },
  { key: 'submitted', labelKey: 'approval.tabs.submitted', icon: 'list-alt', iconActive: 'list-alt' },
];

// 流程图标与颜色（商业蓝为主）
const PROCESS_ICON_MAP: Record<string, { iconName: string; color: string }> = {
  attendance_leave: { iconName: 'calendar-o', color: '#4096ff' },
  attendance_outside: { iconName: 'building-o', color: '#4096ff' },
  attendance_trip: { iconName: 'plane', color: '#597ef7' },
  attendance_overtime: { iconName: 'clock-o', color: '#2f54eb' },
  attendance_correction: { iconName: 'pencil-square-o', color: '#1890ff' },
};
const DEFAULT_COLORS = ['#4096ff', '#69b1ff', '#597ef7', '#2f54eb', '#1890ff'];
const DEFAULT_ICON = 'list-alt';

function getDefinitionStyle(def: ProcessDefinitionItem, index: number): { iconName: string; color: string } {
  const mapped = PROCESS_ICON_MAP[def.key];
  if (mapped) return mapped;
  return {
    iconName: DEFAULT_ICON,
    color: DEFAULT_COLORS[index % DEFAULT_COLORS.length],
  };
}

/** 筛选栏日期范围紧凑显示：月/日-月/日，不补零省字符（我审批的 5 格时也能完整显示） */
function formatDateRangeShort(range: [string, string]): string {
  const fmt = (s: string) => {
    const part = String(s).trim().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(part)) return part;
    const [, m, d] = part.split('-');
    return `${Number(m)}/${Number(d)}`;
  };
  return `${fmt(range[0])}-${fmt(range[1])}`;
}

// ─── 子 Tab（我审批的） ────────────────────────────────────────
type ApprovalSubTab = 'pending' | 'done' | 'cc';

// ─── 工具 ─────────────────────────────────────────────────────
function pad2(n: number) { return n < 10 ? '0' + n : String(n); }

function formatTime(s?: string): string {
  if (!s) return '';
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate())
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  return pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}

/** 卡片右上角时间：固定显示到分钟 MM-DD HH:mm，兼容后端多种格式（含时间戳、2026/2/9 09:57:26 等），保证有值就显示 */
function formatTimeShort(s?: string | number): string {
  if (s === undefined || s === null) return '—';
  let d: Date;
  if (typeof s === 'number') {
    d = s > 1e12 ? new Date(s) : new Date(s * 1000);
  } else {
    const str = String(s).trim();
    if (!str) return '—';
    const normalized = str.replace(/\//g, '-');
    d = new Date(normalized);
    if (Number.isNaN(d.getTime())) {
      const num = Number(str);
      if (!Number.isNaN(num)) d = num > 1e12 ? new Date(num) : new Date(num * 1000);
    }
  }
  if (Number.isNaN(d.getTime())) {
    const raw = String(s);
    if (raw.length >= 16) return raw.slice(0, 16).replace(/\//g, '-');
    return raw || '—';
  }
  return pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}

/** 已办任务审批结果：后端返回 status（2=通过 3=拒绝）或 result（1=通过 2=拒绝），统一推导 */
function getTaskDoneResult(item: TaskDoneItem): 'approve' | 'reject' | null {
  if (item.result === 1 || item.status === 2) return 'approve';
  if (item.result === 2 || item.status === 3) return 'reject';
  return null;
}

/** 我审批的：状态 i18n key。pending=待处理；done 时已通过/已拒绝；cc=抄送我 */
function getTaskStatusLabel(subTab: ApprovalSubTab, item?: TaskTodoItem | TaskDoneItem): string {
  if (subTab === 'pending') return 'pending';
  if (subTab === 'done' && item) {
    const done = getTaskDoneResult(item as TaskDoneItem);
    return done === 'approve' ? 'approved' : done === 'reject' ? 'rejectedShort' : 'unknown';
  }
  if (subTab === 'cc') return 'cc';
  return 'pending';
}

/** 已提交：流程实例状态，返回 i18n key。1=审批中 2=已完成 3=已拒绝 4=已取消 */
function getInstanceStatusLabelKey(status: number): string {
  if (status === 1) return 'pending';
  if (status === 2) return 'done';
  if (status === 3) return 'rejectedShort';
  if (status === 4) return 'cancelled';
  return 'pending';
}

// ═══════════════════════════════════════════════════════════════
// 1) 发起申请 Tab
// ═══════════════════════════════════════════════════════════════
function StartApplyTab() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith('zh') ? 'zh' : i18n.language?.startsWith('ja') ? 'ja' : i18n.language?.startsWith('en') ? 'en' : undefined;
  const router = useAppRouter();
  const [categories, setCategories] = useState<CategorySimple[]>([]);
  const [definitions, setDefinitions] = useState<ProcessDefinitionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const [cats, defs] = await Promise.all([
        getCategorySimpleList(lang ? { lang } : undefined),
        getProcessDefinitionList({ suspensionState: 1, ...(lang ? { lang } : {}) }),
      ]);
      setCategories(cats ?? []);
      // 优先用 list；若为空则 simple-list 兜底（与 Web 端一致）
      let list: ProcessDefinitionItem[] = defs ?? [];
      if (list.length === 0) {
        const simple = await getSimpleProcessDefinitionList();
        list = (simple ?? []).map((s) => ({ id: s.id, name: s.name, key: s.key, category: '' }));
      }
      setDefinitions(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('approval.create.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [t, lang]);

  useEffect(() => {
    load();
  }, [load]);

  // 按 category code 分组（兼容：definitions 中有 category 但 categories 接口未返回时，用 categoryName 展示）
  const grouped = useMemo(() => {
    const map: Record<string, ProcessDefinitionItem[]> = {};
    for (const def of definitions) {
      const cat = def.category || '__uncategorized__';
      if (!map[cat]) map[cat] = [];
      map[cat].push(def);
    }
    const result: { category: CategorySimple; items: ProcessDefinitionItem[] }[] = [];
    // 1) 先按 categories 顺序展示
    for (const cat of categories) {
      if (map[cat.code]) {
        result.push({ category: cat, items: map[cat.code] });
      }
    }
    // 2) definitions 中有但 categories 未返回的（如后端 list 直接返回 data 数组、category 与 simple-list 不一致）
    const shownCodes = new Set(result.map((r) => r.category.code));
    for (const code of Object.keys(map)) {
      if (code === '__uncategorized__') continue;
      if (shownCodes.has(code)) continue;
      const items = map[code];
      const firstName = (items[0] as ProcessDefinitionItem & { categoryName?: string })?.categoryName || code;
      result.push({
        category: { id: 0, name: firstName, code, sort: 9999 },
        items,
      });
    }
    // 3) 未分类
    if (map['__uncategorized__']) {
        result.push({
        category: { id: 0, name: t('approval.filter.other'), code: '__uncategorized__', sort: 9999 },
        items: map['__uncategorized__'],
      });
    }
    return result;
  }, [categories, definitions, t]);

  const onSelect = (def: ProcessDefinitionItem) => {
    const name = encodeURIComponent(def.name?.trim() || '');
    // 后端 list 返回 processDefinition.id（Flowable 流程定义 id），创建实例需用此 id
    const defId = def.processDefinition?.id ?? def.id;
    router.push(`/approval/create/${defId}${name ? `?name=${name}` : ''}` as any);
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={ApprovalTheme.primary} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{error}</Text>
        <Pressable style={styles.retryBtn} onPress={load}>
          <Text style={styles.retryBtnText}>{t('common.retry')}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView style={styles.flex1} contentContainerStyle={styles.startContent}>
      {grouped.map(({ category, items }) => (
        <View key={category.code} style={styles.categorySection}>
          <Text style={styles.categorySectionTitle}>{category.name}</Text>
          <View style={styles.categoryGrid}>
            {items.map((def, idx) => {
              const { iconName, color } = getDefinitionStyle(def, idx);
              return (
                <Pressable
                  key={def.id}
                  style={styles.gridItem}
                  onPress={() => onSelect(def)}
                >
                  <View style={[styles.gridIconWrap, { backgroundColor: color + '18' }]}>
                    <IconFA name={iconName} size={24} color={color} />
                  </View>
                  <Text style={styles.gridLabel} numberOfLines={1}>
                    {def.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
      {grouped.length === 0 && (
        <View style={styles.emptyWrapper}>
          <IconFA name="clipboard" size={48} color={Theme.textPlaceholder} style={styles.emptyIcon} />
          <Text style={styles.emptyText}>{t('approval.empty.noProcess')}</Text>
        </View>
      )}
    </ScrollView>
  );
}

// ═══════════════════════════════════════════════════════════════
// 2) 我审批的 Tab
// ═══════════════════════════════════════════════════════════════
function MyApprovalTab({ onPendingCountChange }: { onPendingCountChange?: (n: number) => void }) {
  const { t, i18n } = useTranslation();
  const langForFilter = i18n.language?.startsWith('zh') ? 'zh' : i18n.language?.startsWith('ja') ? 'ja' : i18n.language?.startsWith('en') ? 'en' : undefined;
  const router = useAppRouter();
  const { applicants } = useApprovalApplicantFilter();
  const doneStatusOpts = useMemo(() => DONE_STATUS_OPTIONS(t), [t]);
  const ccReadOpts = useMemo(() => CC_READ_OPTIONS(t), [t]);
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
  // 筛选
  const [categories, setCategories] = useState<CategorySimple[]>([]);
  const [definitions, setDefinitions] = useState<ProcessDefinitionItem[]>([]);
  const [filterCategory, setFilterCategory] = useState<string>('');
  const [filterProcessKey, setFilterProcessKey] = useState<string>('');
  const [filterCreateTime, setFilterCreateTime] = useState<[string, string] | null>(null);
  /** 已处理 Tab 专用：审批状态 2=通过 3=拒绝，undefined=全部 */
  const [filterDoneStatus, setFilterDoneStatus] = useState<number | undefined>(undefined);
  /** 抄送我 Tab 专用：审批状态 2=通过 3=拒绝 */
  const [filterCcStatus, setFilterCcStatus] = useState<number | undefined>(undefined);
  /** 抄送我 Tab 专用：阅读状态，本地已读 id 筛选 */
  const [filterCcRead, setFilterCcRead] = useState<'all' | 'read' | 'unread'>('all');
  /** 抄送我 - 已读任务 id 集合（从 AsyncStorage 加载，进入详情时写入） */
  const [ccReadIds, setCcReadIds] = useState<Set<string>>(new Set());
  const [batchMode, setBatchMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [modalFilter, setModalFilter] = useState<'status' | 'ccRead' | 'ccStatus' | 'category' | 'process' | 'date' | null>(null);
  const [filterScrollW, setFilterScrollW] = useState(0);
  const [filterContentW, setFilterContentW] = useState(0);
  const filterScrollWRef = useRef(0);
  const filterContentWRef = useRef(0);
  const filterBarContentPadding = filterScrollW > 0 && filterContentW > 0 && filterContentW < filterScrollW
    ? Math.round((filterScrollW - filterContentW) / 2)
    : 16;
  const [dateRangeStart, setDateRangeStart] = useState<Date>(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 1);
    return d;
  });
  const [dateRangeEnd, setDateRangeEnd] = useState<Date>(() => new Date());
  // 与 Web 待办/已办一致：queryRef 存当前查询条件，handleQuery 同步 state→ref 并请求，避免反复切换筛选导致错乱
  type MyApprovalQuery = {
    subTab: ApprovalSubTab;
    pageNo: number;
    name: string;
    category: string;
    processDefinitionKey: string;
    createTime: [string, string] | null;
    /** 已处理 Tab：审批状态 2=通过 3=拒绝 */
    doneStatus: number | undefined;
    /** 抄送我 Tab：审批状态 2=通过 3=拒绝 */
    ccStatus: number | undefined;
    /** 申请人 id 列表，空表示不过滤；后端仅支持单 startUserId，多选时多请求合并 */
    startUserIds: number[];
  };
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

  // 用 applicantIdsKey 替代 applicants，避免 context 返回新引用导致 handleQuery 反复重建、无限请求
  const applicantIdsKey = useMemo(() => applicants.map((a) => a.id).join(','), [applicants]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getCategorySimpleList(langForFilter ? { lang: langForFilter } : undefined),
      getProcessDefinitionList({ suspensionState: 1, ...(langForFilter ? { lang: langForFilter } : {}) }),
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
    return () => { cancelled = true; };
  }, [langForFilter]);

  const baseParams = useCallback(
    (overrides?: { name?: string | null }) => ({
      pageNo: 1,
      pageSize: 20,
      name: overrides && 'name' in overrides ? (overrides.name || undefined) : (queryRef.current.name.trim() || undefined),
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
    const ids = q.startUserIds ?? [];
    const isStale = () => queryVersionRef.current !== versionWhenStarted;
    const params = () => baseParams();
    const kw = (q.name || '').trim().toLowerCase();
    const getItemTitle = (item: { name?: string; processInstance?: { name?: string }; process_instance?: { name?: string } }) =>
      item.processInstance?.name || (item as { process_instance?: { name?: string } }).process_instance?.name || item.name || '';
    const matchTitle = (item: Parameters<typeof getItemTitle>[0]) =>
      !kw || getItemTitle(item).toLowerCase().includes(kw);
    const extractList = <T,>(res: unknown): T[] => {
      if (!res) return [];
      if (Array.isArray(res)) return res as T[];
      if (typeof res !== 'object') return [];
      const r = res as Record<string, unknown>;
      for (const key of ['list', 'records', 'rows']) {
        const arr = r[key] ?? (r.data && typeof r.data === 'object' ? (r.data as Record<string, unknown>)[key] : undefined);
        if (Array.isArray(arr)) return arr as T[];
      }
      return [];
    };
    // 搜索时用最简参数，避免 category/processDefinitionKey/createTime 导致后端返回空
    const searchMinParams = () => ({ pageNo: 1, pageSize: 100 });
    try {
      if (q.subTab === 'pending') {
        if (ids.length === 0) {
          const res = await getTaskTodoPage({
            ...(kw ? searchMinParams() : params()),
            startUserId: undefined,
            pageSize: kw ? 100 : 20,
          });
          if (!isStale()) {
            const raw = extractList(res) as TaskTodoItem[];
            const list = raw.filter((item) => matchTitle(item));
            list.sort((a, b) => String(b.createTime ?? '').localeCompare(String(a.createTime ?? '')));
            setTodoList(list.slice(0, 20));
            setTodoTotal(list.length);
          }
        } else if (ids.length === 1) {
          const res = await getTaskTodoPage({
            ...(kw ? { ...searchMinParams(), startUserId: ids[0] } : { ...params(), startUserId: ids[0] }),
            pageSize: kw ? 100 : 20,
          });
          if (!isStale()) {
            const list = (extractList(res) as TaskTodoItem[]).filter((item) => matchTitle(item));
            setTodoList(list);
            setTodoTotal(kw ? list.length : (res as { total?: number })?.total ?? 0);
          }
        } else {
          const results = await Promise.all(
            ids.map((startUserId) =>
              getTaskTodoPage({
                ...(kw ? { ...searchMinParams(), startUserId } : { ...params(), startUserId }),
                pageSize: kw ? 100 : 30,
              })
            )
          );
          if (isStale()) return;
          const seen = new Set<string>();
          const merged: TaskTodoItem[] = [];
          for (const r of results) {
            for (const item of extractList(r)) {
              if (!seen.has((item as TaskTodoItem).id) && matchTitle(item as TaskTodoItem)) {
                seen.add((item as TaskTodoItem).id);
                merged.push(item as TaskTodoItem);
              }
            }
          }
          merged.sort((a, b) => String(b.createTime ?? '').localeCompare(String(a.createTime ?? '')));
          setTodoList(merged.slice(0, 20));
          setTodoTotal(merged.length);
        }
      } else if (q.subTab === 'done') {
        const doneParams = () => ({ ...params(), status: q.doneStatus });
        const doneSearchParams = () => ({ pageNo: 1, pageSize: 100, status: q.doneStatus });
        if (ids.length === 0) {
          const res = await getTaskDonePage({
            ...(kw ? doneSearchParams() : doneParams()),
            startUserId: undefined,
            pageSize: kw ? 100 : 20,
          });
          if (!isStale()) {
            const list = (extractList(res) as TaskDoneItem[]).filter((item) => matchTitle(item));
            list.sort((a, b) => String(b.createTime ?? '').localeCompare(String(a.createTime ?? '')));
            setDoneList(list.slice(0, 20));
            setDoneTotal(list.length);
          }
        } else if (ids.length === 1) {
          const res = await getTaskDonePage({
            ...(kw ? { ...doneSearchParams(), startUserId: ids[0] } : { ...doneParams(), startUserId: ids[0] }),
            pageSize: kw ? 100 : 20,
          });
          if (!isStale()) {
            const list = (extractList(res) as TaskDoneItem[]).filter((item) => matchTitle(item));
            setDoneList(list);
            setDoneTotal(kw ? list.length : (res as { total?: number })?.total ?? 0);
          }
        } else {
          const results = await Promise.all(
            ids.map((startUserId) =>
              getTaskDonePage({
                ...(kw ? { ...doneSearchParams(), startUserId } : { ...doneParams(), startUserId }),
                pageSize: kw ? 100 : 30,
              })
            )
          );
          if (isStale()) return;
          const seen = new Set<string>();
          const merged: TaskDoneItem[] = [];
          for (const r of results) {
            for (const item of extractList(r)) {
              if (!seen.has((item as TaskDoneItem).id) && matchTitle(item as TaskDoneItem)) {
                seen.add((item as TaskDoneItem).id);
                merged.push(item as TaskDoneItem);
              }
            }
          }
          merged.sort((a, b) => String(b.createTime ?? '').localeCompare(String(a.createTime ?? '')));
          setDoneList(merged.slice(0, 20));
          setDoneTotal(merged.length);
        }
      } else {
        const ccParams = () => ({ ...params(), status: q.ccStatus });
        const ccSearchParams = () => ({ pageNo: 1, pageSize: 100, status: q.ccStatus });
        const fetchCc = (startUserId?: number, useSearchParams?: boolean) =>
          getTaskCopyPage({ ...(useSearchParams ? ccSearchParams() : ccParams()), startUserId }).catch(() =>
            getTaskDonePage({ ...(useSearchParams ? ccSearchParams() : ccParams()), startUserId })
          );
        if (ids.length === 0) {
          const res = await fetchCc(undefined, !!kw);
          if (!isStale()) {
            const list = (extractList(res) as TaskDoneItem[]).filter((item) => matchTitle(item));
            list.sort((a, b) => String(b.createTime ?? '').localeCompare(String(a.createTime ?? '')));
            setCcList(list.slice(0, 20));
            setCcTotal(list.length);
          }
        } else if (ids.length === 1) {
          const res = await fetchCc(ids[0], !!kw);
          if (!isStale()) {
            const list = (extractList(res) as TaskDoneItem[]).filter((item) => matchTitle(item));
            setCcList(list);
            setCcTotal(kw ? list.length : (res as { total?: number })?.total ?? 0);
          }
        } else {
          const results = await Promise.all(ids.map((id) => fetchCc(id, !!kw)));
          if (isStale()) return;
          const seen = new Set<string>();
          const merged: TaskDoneItem[] = [];
          for (const r of results) {
            for (const item of extractList(r)) {
              if (!seen.has((item as TaskDoneItem).id) && matchTitle(item as TaskDoneItem)) {
                seen.add((item as TaskDoneItem).id);
                merged.push(item as TaskDoneItem);
              }
            }
          }
          merged.sort((a, b) => String(b.createTime ?? '').localeCompare(String(a.createTime ?? '')));
          setCcList(merged.slice(0, 20));
          setCcTotal(merged.length);
        }
      }
    } catch (e) {
      if (!isStale()) setError(e instanceof Error ? e.message : t('approval.create.loadFailed'));
    } finally {
      if (!isStale()) setLoading(false);
    }
  }, [baseParams, t]);

  const [debouncedSearch, setDebouncedSearch] = useState('');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    if (debounceRef.current != null) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => { if (debounceRef.current != null) clearTimeout(debounceRef.current); };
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
  }, [debouncedSearch, subTab, filterCategory, filterProcessKey, filterCreateTime, filterDoneStatus, filterCcStatus, applicantIdsKey, getList]);
  const handleQuery = useCallback(() => {
    debounceRef.current && clearTimeout(debounceRef.current);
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
  }, [search, subTab, filterCategory, filterProcessKey, filterCreateTime, filterDoneStatus, filterCcStatus, applicantIdsKey, getList]);

  // 抄送我：进入 Tab 时加载本地已读 id，用于阅读状态筛选
  useEffect(() => {
    if (subTab !== 'cc') return;
    let cancelled = false;
    getApprovalCcReadIds().then((set) => {
      if (!cancelled) setCcReadIds(set);
    });
    return () => { cancelled = true; };
  }, [subTab]);

  // 向父组件上报待处理数量，用于右上角角标并实时更新
  useEffect(() => {
    onPendingCountChange?.(todoTotal);
  }, [todoTotal, onPendingCountChange]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    queryRef.current.pageNo = 1;
    await getList();
    setRefreshing(false);
  }, [getList]);

  const onSearch = () => handleQuery();

  const onItemPress = (processInstanceId: string, taskId?: string) => {
    if (batchMode && subTab === 'pending') {
      const id = taskId ?? processInstanceId;
      setSelectedIds((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
      return;
    }
    if (subTab === 'cc' && taskId) {
      markApprovalCcAsRead(taskId);
      setCcReadIds((prev) => new Set(prev).add(taskId));
    }
    const q = taskId ? `?taskId=${encodeURIComponent(taskId)}` : '';
    router.push(`/approval/${processInstanceId}${q}` as any);
  };

  // 抄送我列表按阅读状态做前端筛选（已读 id 存本地）
  const ccListFiltered = useMemo(() => {
    if (subTab !== 'cc' || filterCcRead === 'all') return ccList;
    return ccList.filter((item) => {
      const read = ccReadIds.has(item.id);
      return filterCcRead === 'read' ? read : !read;
    });
  }, [subTab, ccList, filterCcRead, ccReadIds]);

  const list: any[] =
    subTab === 'pending' ? todoList : subTab === 'done' ? doneList : ccListFiltered;

  const categoryLabel = filterCategory ? (categories.find((c) => c.code === filterCategory)?.name ?? t('approval.filter.selected')) : t('approval.filter.templateType');
  const processLabel = filterProcessKey ? (definitions.find((d) => d.key === filterProcessKey)?.name ?? t('approval.filter.selected')) : t('approval.filter.process');
  const doneStatusLabel =
    filterDoneStatus === undefined
      ? t('approval.filter.approvalStatus')
      : doneStatusOpts.find((o) => o.value === filterDoneStatus)?.label ?? t('approval.filter.selected');
  const ccReadLabel = ccReadOpts.find((o) => o.value === filterCcRead)?.label ?? t('approval.filter.readStatus');
  const ccStatusLabel =
    filterCcStatus === undefined
      ? t('approval.filter.approvalStatus')
      : doneStatusOpts.find((o) => o.value === filterCcStatus)?.label ?? t('approval.filter.selected');
  const dateLabel = filterCreateTime ? formatDateRangeShort(filterCreateTime) : (subTab === 'done' ? t('approval.filter.handleDate') : t('approval.filter.arriveDate'));
  const dateTitle = subTab === 'done' ? t('approval.filter.handleDate') : t('approval.filter.arriveDate');
  const applicantLabel =
    applicants.length === 0
      ? t('approval.filter.applicant')
      : applicants.length === 1
        ? applicants[0].name
        : t('approval.filter.selectedCount', { count: applicants.length });

  const [batchSubmitting, setBatchSubmitting] = useState(false);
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
      Alert.alert(t('approval.batch.approveFailed'), e instanceof Error ? e.message : t('common.retry'));
    } finally {
      setBatchSubmitting(false);
    }
  }, [selectedIds, handleQuery]);
  const handleBatchReject = useCallback(() => {
    if (selectedIds.size === 0) return;
    Alert.alert(t('approval.batch.rejectConfirm'), t('approval.batch.rejectConfirmMessage', { count: selectedIds.size }), [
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
            Alert.alert(t('approval.batch.rejectFailed'), e instanceof Error ? e.message : t('common.retry'));
          } finally {
            setBatchSubmitting(false);
          }
        },
      },
    ]);
  }, [selectedIds, handleQuery]);

  const renderItem = ({ item }: { item: TaskTodoItem | TaskDoneItem }) => {
    const id = item.id;
    const selected = batchMode && selectedIds.has(id);
    const key = item.processInstance?.processDefinitionKey;
    const def = definitions.find((d) => d.key === key);
    const { iconName, color } = getDefinitionStyle(def ?? { key: '', name: item.name, id: '' } as ProcessDefinitionItem, 0);
    const processName = def?.name ?? t('approval.filter.process');
    const doneResult = subTab === 'done' ? getTaskDoneResult(item as TaskDoneItem) : null;
    const statusKey = getTaskStatusLabel(subTab, item);
    const statusLabel = statusKey === 'unknown' ? '—' : t('approval.status.' + statusKey);
    const titleText = item.processInstance?.name ?? (item as { process_instance?: { name?: string } }).process_instance?.name ?? item.name;
    let statusIcon: string = 'check-circle';
    let statusColor: string = Theme.textSecondary;
    if (subTab === 'pending') {
      statusIcon = 'clock-o';
      statusColor = '#fa8c16';
    } else if (subTab === 'cc') {
      statusIcon = 'share-square-o';
      statusColor = '#1890ff';
    } else if (subTab === 'done') {
      statusIcon = doneResult === 'reject' ? 'times-circle' : 'check-circle';
      statusColor = doneResult === 'approve' ? '#52c41a' : doneResult === 'reject' ? '#ff4d4f' : Theme.textSecondary;
    }
    const showStatusRow = statusKey !== 'unknown';
    return (
      <View style={styles.listCard}>
        <Pressable
          style={[styles.listRow, selected && styles.listRowSelected]}
          onPress={() => onItemPress(item.processInstanceId, item.id)}
        >
          {batchMode && subTab === 'pending' && (
            <View style={styles.checkWrap}>
              <Text style={styles.checkText}>{selected ? '✓' : ''}</Text>
            </View>
          )}
          <View style={styles.cardContent}>
            <View style={styles.cardRow1}>
              <View style={[styles.cardIconWrap, { backgroundColor: color + '22' }]}>
                <IconFA name={iconName} size={18} color={color} />
              </View>
              <Text style={styles.cardProcessName} numberOfLines={1}>{processName}</Text>
              <View style={styles.cardTimeSpacer} />
              <Text style={styles.cardTime} numberOfLines={1}>{formatTimeShort(item.createTime) || '—'}</Text>
            </View>
            <Text style={styles.cardTitle} numberOfLines={2}>{titleText}</Text>
            {showStatusRow && (
              <View style={styles.cardRow3}>
                <IconFA name={statusIcon} size={14} color={statusColor} />
                <Text style={styles.cardStatus}>{statusLabel}</Text>
              </View>
            )}
          </View>
        </Pressable>
      </View>
    );
  };

  return (
    <View style={styles.flex1}>
      <View style={styles.searchBar}>
        <View style={styles.searchInputWrap}>
          <IconFA name="search" size={14} color={Theme.textPlaceholder} style={styles.searchIcon} />
          <SafeTextInput
            style={styles.searchInput}
            placeholder={t('approval.searchPlaceholder')}
            placeholderTextColor={Theme.textPlaceholder}
            value={search}
            onChangeText={setSearch}
            onSubmitEditing={onSearch}
            returnKeyType="search"
          />
        </View>
      </View>
      <View style={styles.subTabBar}>
        {(
          [
            { key: 'pending' as const, labelKey: 'approval.subTabs.pending' },
            { key: 'done' as const, labelKey: 'approval.subTabs.done' },
            { key: 'cc' as const, labelKey: 'approval.subTabs.cc' },
          ] as { key: ApprovalSubTab; labelKey: string }[]
        ).map(({ key, labelKey }) => (
          <Pressable
            key={key}
            style={styles.subTab}
            onPress={() => setSubTab(key)}
          >
            <Text
              style={[
                styles.subTabText,
                subTab === key && styles.subTabTextActive,
              ]}
            >
              {t(labelKey)}
            </Text>
            {subTab === key && <View style={styles.subTabIndicator} />}
          </Pressable>
        ))}
      </View>
      <View style={styles.filterBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            if (Math.abs(w - filterScrollWRef.current) > 1) {
              filterScrollWRef.current = w;
              setFilterScrollW(w);
            }
          }}
          contentContainerStyle={[styles.filterBarScrollContent, { paddingHorizontal: filterBarContentPadding }]}
        >
        <View
          style={styles.filterBarInner}
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            if (Math.abs(w - filterContentWRef.current) > 1) {
              filterContentWRef.current = w;
              setFilterContentW(w);
            }
          }}
        >
        {subTab === 'done' ? (
          <>
            <Pressable style={styles.filterItem} onPress={() => setModalFilter('status')}>
              <Text style={[styles.filterText, filterDoneStatus !== undefined && styles.filterTextActive]} numberOfLines={1}>{doneStatusLabel} ▾</Text>
            </Pressable>
            <Pressable style={styles.filterItem} onPress={() => setModalFilter('category')}>
              <Text style={[styles.filterText, !!filterCategory && styles.filterTextActive]} numberOfLines={1}>{categoryLabel} ▾</Text>
            </Pressable>
            <Pressable style={styles.filterItem} onPress={() => router.push('/approval/select-applicant' as any)}>
              <Text style={[styles.filterText, applicants.length > 0 && styles.filterTextActive]} numberOfLines={1}>{applicantLabel} ▾</Text>
            </Pressable>
            <View style={styles.filterItemDate}>
              <Pressable style={styles.filterItemInner} onPress={() => setModalFilter('date')}>
                <Text style={[styles.filterText, filterCreateTime && styles.filterTextDate, filterCreateTime && styles.filterTextActive]} numberOfLines={1}>{dateLabel} ▾</Text>
              </Pressable>
              {filterCreateTime != null && (
                <Pressable
                  hitSlop={8}
                  onPress={(e) => {
                    e.stopPropagation();
                    setFilterCreateTime(null);
                    setModalFilter(null);
                  }}
                  style={styles.filterClearWrap}
                >
                  <Text style={styles.filterClearText}>×</Text>
                </Pressable>
              )}
            </View>
          </>
        ) : subTab === 'cc' ? (
          <>
            <Pressable style={styles.filterItem} onPress={() => setModalFilter('ccRead')}>
              <Text style={[styles.filterText, filterCcRead !== 'all' && styles.filterTextActive]} numberOfLines={1}>{ccReadLabel} ▾</Text>
            </Pressable>
            <Pressable style={styles.filterItem} onPress={() => setModalFilter('ccStatus')}>
              <Text style={[styles.filterText, filterCcStatus !== undefined && styles.filterTextActive]} numberOfLines={1}>{ccStatusLabel} ▾</Text>
            </Pressable>
            <Pressable style={styles.filterItem} onPress={() => setModalFilter('category')}>
              <Text style={[styles.filterText, !!filterCategory && styles.filterTextActive]} numberOfLines={1}>{categoryLabel} ▾</Text>
            </Pressable>
            <Pressable style={styles.filterItem} onPress={() => router.push('/approval/select-applicant' as any)}>
              <Text style={[styles.filterText, applicants.length > 0 && styles.filterTextActive]} numberOfLines={1}>{applicantLabel} ▾</Text>
            </Pressable>
            <View style={styles.filterItemDate}>
              <Pressable style={styles.filterItemInner} onPress={() => setModalFilter('date')}>
                <Text style={[styles.filterText, filterCreateTime && styles.filterTextDate, filterCreateTime && styles.filterTextActive]} numberOfLines={1}>{dateLabel} ▾</Text>
              </Pressable>
              {filterCreateTime != null && (
                <Pressable
                  hitSlop={8}
                  onPress={(e) => {
                    e.stopPropagation();
                    setFilterCreateTime(null);
                    setModalFilter(null);
                  }}
                  style={styles.filterClearWrap}
                >
                  <Text style={styles.filterClearText}>×</Text>
                </Pressable>
              )}
            </View>
          </>
        ) : (
          <>
            <Pressable
              style={styles.filterItem}
              onPress={() => {
                setBatchMode((v) => {
                  if (v) setSelectedIds(new Set());
                  return !v;
                });
              }}
            >
              <View style={styles.filterBatchIconWrap}>
                <IconFA
                  name={batchMode ? 'times-circle' : 'check-square-o'}
                  size={14}
                  color={batchMode ? BLUE : Theme.textSecondary}
                />
              </View>
              <Text style={[styles.filterText, batchMode && styles.filterTextActive]}>{t('approval.filter.batch')}</Text>
            </Pressable>
            <Pressable style={styles.filterItem} onPress={() => setModalFilter('category')}>
              <Text style={[styles.filterText, !!filterCategory && styles.filterTextActive]} numberOfLines={1}>{categoryLabel} ▾</Text>
            </Pressable>
            <Pressable style={styles.filterItem} onPress={() => setModalFilter('process')}>
              <Text style={[styles.filterText, !!filterProcessKey && styles.filterTextActive]} numberOfLines={1}>{processLabel} ▾</Text>
            </Pressable>
            <Pressable style={styles.filterItem} onPress={() => router.push('/approval/select-applicant' as any)}>
              <Text style={[styles.filterText, applicants.length > 0 && styles.filterTextActive]} numberOfLines={1}>{applicantLabel} ▾</Text>
            </Pressable>
            <View style={styles.filterItemDate}>
              <Pressable style={styles.filterItemInner} onPress={() => setModalFilter('date')}>
                <Text style={[styles.filterText, filterCreateTime && styles.filterTextDate, filterCreateTime && styles.filterTextActive]} numberOfLines={1}>{dateLabel} ▾</Text>
              </Pressable>
              {filterCreateTime != null && (
                <Pressable
                  hitSlop={8}
                  onPress={(e) => {
                    e.stopPropagation();
                    setFilterCreateTime(null);
                    setModalFilter(null);
                  }}
                  style={styles.filterClearWrap}
                >
                  <Text style={styles.filterClearText}>×</Text>
                </Pressable>
              )}
            </View>
          </>
        )}
        </View>
        </ScrollView>
      </View>

      <DateRangePickerModal
        visible={modalFilter === 'date'}
        title={dateTitle}
        value={filterCreateTime}
        onConfirm={(range) => {
          setFilterCreateTime(range);
          setModalFilter(null);
          queryRef.current.createTime = range;
          queryRef.current.pageNo = 1;
          getList();
        }}
        onClear={() => {
          setFilterCreateTime(null);
          setModalFilter(null);
          queryRef.current.createTime = null;
          queryRef.current.pageNo = 1;
          getList();
        }}
        onClose={() => setModalFilter(null)}
      />
      <Modal visible={!!modalFilter && modalFilter !== 'date'} transparent animationType="none">
        <Pressable style={styles.modalOverlay} onPress={() => setModalFilter(null)}>
          <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
            {modalFilter === 'status' && (
              <>
                <ScrollView style={styles.modalList}>
                  {doneStatusOpts.map((o) => (
                    <Pressable
                      key={o.value ?? 'all'}
                      style={styles.modalRow}
                      onPress={() => {
                        setFilterDoneStatus(o.value);
                        setModalFilter(null);
                      }}
                    >
                      <Text style={styles.modalRowText}>{o.label}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </>
            )}
            {modalFilter === 'ccRead' && (
              <>
                <ScrollView style={styles.modalList}>
                  {ccReadOpts.map((o) => (
                    <Pressable
                      key={o.value}
                      style={styles.modalRow}
                      onPress={() => {
                        setFilterCcRead(o.value);
                        setModalFilter(null);
                      }}
                    >
                      <Text style={styles.modalRowText}>{o.label}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </>
            )}
            {modalFilter === 'ccStatus' && (
              <>
                <ScrollView style={styles.modalList}>
                  {doneStatusOpts.map((o) => (
                    <Pressable
                      key={o.value ?? 'all'}
                      style={styles.modalRow}
                      onPress={() => {
                        setFilterCcStatus(o.value);
                        setModalFilter(null);
                      }}
                    >
                      <Text style={styles.modalRowText}>{o.label}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </>
            )}
            {modalFilter === 'category' && (
              <>
                <ScrollView style={styles.modalList}>
                  <Pressable style={styles.modalRow} onPress={() => { setFilterCategory(''); setModalFilter(null); }}>
                    <Text style={styles.modalRowText}>{t('approval.status.all')}</Text>
                  </Pressable>
                  {categories.map((c) => (
                    <Pressable key={c.code} style={styles.modalRow} onPress={() => { setFilterCategory(c.code); setModalFilter(null); }}>
                      <Text style={styles.modalRowText}>{c.name}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </>
            )}
            {modalFilter === 'process' && (
              <>
                <ScrollView style={styles.modalList}>
                  <Pressable style={styles.modalRow} onPress={() => { setFilterProcessKey(''); setModalFilter(null); }}>
                    <Text style={styles.modalRowText}>{t('approval.status.all')}</Text>
                  </Pressable>
                  {definitions.map((d) => (
                    <Pressable key={d.id} style={styles.modalRow} onPress={() => { setFilterProcessKey(d.key); setModalFilter(null); }}>
                      <Text style={styles.modalRowText}>{d.name}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
      {/* 列表 */}
          {error ? (
        <View style={styles.centered}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable style={styles.retryBtn} onPress={handleQuery}>
            <Text style={styles.retryBtnText}>{t('common.retry')}</Text>
          </Pressable>
        </View>
      ) : loading && list.length === 0 ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={ApprovalTheme.primary} />
        </View>
      ) : list.length === 0 ? (
        <View style={styles.emptyWrapper}>
          <Text style={styles.emptyText}>
            {subTab === 'pending' ? t('approval.empty.noPending') : subTab === 'done' ? t('approval.empty.noDone') : t('approval.empty.noCc')}
          </Text>
        </View>
      ) : (
        <>
          <FlatList
            data={list}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={refresh}
                colors={[ApprovalTheme.primary]}
              />
            }
            contentContainerStyle={styles.listContent}
          />
          {batchMode && selectedIds.size > 0 && subTab === 'pending' && (
            <View style={styles.batchBar}>
              <Pressable
                style={[styles.batchBtn, styles.batchBtnReject]}
                onPress={handleBatchReject}
                disabled={batchSubmitting}
              >
                <Text style={styles.modalBtnTextWhite}>{t('approval.batch.rejectBtn')}</Text>
              </Pressable>
              <Pressable
                style={[styles.batchBtn, styles.batchBtnApprove]}
                onPress={handleBatchApprove}
                disabled={batchSubmitting}
              >
                <Text style={styles.modalBtnTextWhite}>{batchSubmitting ? t('approval.batch.processing') : t('approval.batch.approveBtn')}</Text>
              </Pressable>
            </View>
          )}
        </>
      )}
    </View>
  );
}

// 已提交列表项：服务端流程实例 或 本地草稿
type SubmittedListItem =
  | (ProcessInstanceMyItem & { isDraft?: false })
  | { id: string; name: string; createTime: string; definitionId: string; isDraft: true };

// ═══════════════════════════════════════════════════════════════
// 3) 已提交 Tab（对齐 Web「我的流程」：queryParams + handleQuery → getList，单次操作单次请求）
// ═══════════════════════════════════════════════════════════════
type SubmittedQuery = {
  pageNo: number;
  pageSize: number;
  name: string;
  status: number | undefined;
  category: string;
  processDefinitionKey: string;
  createTime: [string, string] | null;
};

function SubmittedTab() {
  const { t, i18n } = useTranslation();
  const langSubmitted = i18n.language?.startsWith('zh') ? 'zh' : i18n.language?.startsWith('ja') ? 'ja' : i18n.language?.startsWith('en') ? 'en' : undefined;
  const router = useAppRouter();
  const statusOpts = useMemo(() => PROCESS_INSTANCE_STATUS_OPTIONS(t), [t]);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    if (debounceRef.current != null) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => { if (debounceRef.current != null) clearTimeout(debounceRef.current); };
  }, [search]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [list, setList] = useState<SubmittedListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [categories, setCategories] = useState<CategorySimple[]>([]);
  const [definitions, setDefinitions] = useState<ProcessDefinitionItem[]>([]);
  const [filterStatus, setFilterStatus] = useState<number | undefined>(undefined);
  const [filterCategory, setFilterCategory] = useState<string>('');
  const [filterProcessKey, setFilterProcessKey] = useState<string>('');
  const [filterCreateTime, setFilterCreateTime] = useState<[string, string] | null>(null);
  const [modalFilter, setModalFilter] = useState<'status' | 'category' | 'process' | 'date' | null>(null);
  const [filterScrollW, setFilterScrollW] = useState(0);
  const [filterContentW, setFilterContentW] = useState(0);
  const filterScrollWRef = useRef(0);
  const filterContentWRef = useRef(0);
  const filterBarContentPadding = filterScrollW > 0 && filterContentW > 0 && filterContentW < filterScrollW
    ? Math.round((filterScrollW - filterContentW) / 2)
    : 16;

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
      getProcessDefinitionList({ suspensionState: 1, ...(langSubmitted ? { lang: langSubmitted } : {}) }),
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
    return () => { cancelled = true; };
  }, [langSubmitted]);

  const extractList = <T,>(res: unknown): T[] => {
    if (!res) return [];
    if (Array.isArray(res)) return res as T[];
    if (typeof res !== 'object') return [];
    const r = res as Record<string, unknown>;
    for (const key of ['list', 'records', 'rows']) {
      const arr = r[key] ?? (r.data && typeof r.data === 'object' ? (r.data as Record<string, unknown>)[key] : undefined);
      if (Array.isArray(arr)) return arr as T[];
    }
    return [];
  };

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
    const getSubmittedSearchableText = (item: ProcessInstanceMyItem & Record<string, unknown>) => {
      const name = (item.name as string) || (item.processInstance as { name?: string } | undefined)?.name
        || (item.process_instance as { name?: string } | undefined)?.name
        || (item as { processInstanceName?: string }).processInstanceName || '';
      const su = (item.startUser || (item as { start_user?: { nickname?: string } }).start_user) as { nickname?: string } | undefined;
      const nickname = su?.nickname || '';
      return `${name} ${t('approval.starterLabel')} ${nickname}`;
    };
    const toLower = (s: string) => s.replace(/[A-Za-z]/g, (c) =>
      c >= 'A' && c <= 'Z' ? String.fromCharCode(c.charCodeAt(0) + 32) : c);
    const norm = (s: string) => toLower(s.replace(/\s/g, '').replace(/[\uff01-\uff5e]/g, (c) =>
      String.fromCharCode(c.charCodeAt(0) - 0xfee0)));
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
        const raw = extractList(res) as (ProcessInstanceMyItem & Record<string, unknown>)[];
        let filtered = raw.filter((item) => matchTitle(item));
        if (q.status !== undefined && q.status !== null) {
          filtered = filtered.filter((item) => item.status === q.status);
        }
        filtered.sort((a, b) => String(b.createTime ?? b.startTime ?? '').localeCompare(String(a.createTime ?? a.startTime ?? '')));
        apiList = filtered.slice(0, 20);
      } else {
        const res = await getProcessInstanceMyPage(baseReq);
        apiList = extractList(res) as ProcessInstanceMyItem[];
      }
      if (q.status !== undefined) {
        setList(apiList);
        setTotal(apiList.length);
      } else {
        const draftFiltered = kw ? draftRows.filter((d) => (d.name || '').toLowerCase().includes(kw)) : draftRows;
        setList([...draftFiltered, ...apiList]);
        setTotal(apiList.length + draftFiltered.length);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : t('approval.create.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  const submittedSkipEffectRef = useRef(false);
  const handleQuery = useCallback(() => {
    debounceRef.current && clearTimeout(debounceRef.current);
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
  }, [search, filterStatus, filterCategory, filterProcessKey, filterCreateTime, getList]);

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
  }, [debouncedSearch, filterStatus, filterCategory, filterProcessKey, filterCreateTime, getList]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    queryRef.current.pageNo = 1;
    await getList();
    setRefreshing(false);
  }, [getList]);

  const onSearch = () => {
    handleQuery();
  };

  const onItemPress = (item: SubmittedListItem) => {
    if (item.isDraft) {
      const name = encodeURIComponent(item.name || '');
      router.push(
        `/approval/create/${item.definitionId}${name ? `?name=${name}&draftId=${item.id}` : `?draftId=${item.id}`}` as any
      );
      return;
    }
    router.push(`/approval/${item.id}` as any);
  };

  const statusLabel = filterStatus !== undefined ? (statusOpts.find((o) => o.value === filterStatus)?.label ?? t('approval.filter.selected')) : t('approval.filter.approvalStatus');
  const categoryLabelSub = filterCategory ? (categories.find((c) => c.code === filterCategory)?.name ?? t('approval.filter.selected')) : t('approval.filter.templateType');
  const processLabelSub = filterProcessKey ? (definitions.find((d) => d.key === filterProcessKey)?.name ?? t('approval.filter.selected')) : t('approval.filter.process');
  const dateLabelSub = filterCreateTime ? formatDateRangeShort(filterCreateTime) : t('approval.filter.submitDate');

  const renderItem = ({ item }: { item: SubmittedListItem }) => {
    const isDraft = !!item.isDraft;
    const inst = isDraft ? null : (item as ProcessInstanceMyItem);
    const def = !isDraft && inst ? definitions.find((d) => d.id === inst.processDefinitionId) : null;
    const { iconName, color } = getDefinitionStyle(
      def ?? { key: '', name: item.name, id: '' } as ProcessDefinitionItem,
      0,
    );
    const processName = isDraft ? t('approval.status.draft') : (def?.name ?? t('approval.filter.process'));
    const statusLabel = isDraft ? t('approval.status.draft') : t('approval.status.' + getInstanceStatusLabelKey(inst!.status));
    const status = isDraft ? 'draft' : inst!.status;
    const statusIconAndColor: { icon: string; color: string } =
      status === 'draft' || status === 4
        ? { icon: 'minus-circle', color: Theme.textSecondary }
        : status === 1
          ? { icon: 'clock-o', color: '#fa8c16' }
          : status === 2
            ? { icon: 'check-circle', color: '#52c41a' }
            : status === 3
              ? { icon: 'times-circle', color: '#ff4d4f' }
              : { icon: 'circle-o', color: Theme.textSecondary };
    const showTitle = item.name && item.name !== processName;
    const titleText = showTitle ? item.name : (inst?.startUser?.nickname ? `${t('approval.starterPrefix')}${inst.startUser.nickname}` : '');
    const displayTime = item.createTime ?? (inst?.startTime as string | undefined);
    return (
      <View style={styles.listCard}>
        <Pressable style={styles.listRow} onPress={() => onItemPress(item)}>
          <View style={styles.cardContent}>
            <View style={styles.cardRow1}>
              <View style={[styles.cardIconWrap, { backgroundColor: color + '22' }]}>
                <IconFA name={iconName} size={18} color={color} />
              </View>
              <Text style={styles.cardProcessName} numberOfLines={1}>{processName}</Text>
              <View style={styles.cardTimeSpacer} />
              <Text style={styles.cardTime} numberOfLines={1}>{formatTimeShort(displayTime) || '—'}</Text>
            </View>
            {titleText ? (
              <Text style={styles.cardTitle} numberOfLines={2}>{titleText}</Text>
            ) : null}
            <View style={styles.cardRow3}>
              <IconFA name={statusIconAndColor.icon} size={14} color={statusIconAndColor.color} />
              <Text style={[styles.cardStatus, { color: statusIconAndColor.color }]}>{statusLabel}</Text>
            </View>
          </View>
        </Pressable>
      </View>
    );
  };

  return (
    <View style={styles.flex1}>
      <View style={styles.searchBar}>
        <View style={styles.searchInputWrap}>
          <IconFA name="search" size={14} color={Theme.textPlaceholder} style={styles.searchIcon} />
          <SafeTextInput
            style={styles.searchInput}
            placeholder={t('approval.searchPlaceholder')}
            placeholderTextColor={Theme.textPlaceholder}
            value={search}
            onChangeText={setSearch}
            onSubmitEditing={onSearch}
            returnKeyType="search"
          />
        </View>
      </View>
      <View style={styles.filterBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            if (Math.abs(w - filterScrollWRef.current) > 1) {
              filterScrollWRef.current = w;
              setFilterScrollW(w);
            }
          }}
          contentContainerStyle={[styles.filterBarScrollContent, { paddingHorizontal: filterBarContentPadding }]}
        >
        <View
          style={styles.filterBarInner}
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            if (Math.abs(w - filterContentWRef.current) > 1) {
              filterContentWRef.current = w;
              setFilterContentW(w);
            }
          }}
        >
        <Pressable style={styles.filterItem} onPress={() => setModalFilter('status')}>
          <Text style={[styles.filterText, filterStatus !== undefined && styles.filterTextActive]} numberOfLines={1}>{statusLabel} ▾</Text>
        </Pressable>
        <Pressable style={styles.filterItem} onPress={() => setModalFilter('category')}>
          <Text style={[styles.filterText, !!filterCategory && styles.filterTextActive]} numberOfLines={1}>{categoryLabelSub} ▾</Text>
        </Pressable>
        <Pressable style={styles.filterItem} onPress={() => setModalFilter('process')}>
          <Text style={[styles.filterText, !!filterProcessKey && styles.filterTextActive]} numberOfLines={1}>{processLabelSub} ▾</Text>
        </Pressable>
        <View style={styles.filterItemDate}>
          <Pressable style={styles.filterItemInner} onPress={() => setModalFilter('date')}>
            <Text style={[styles.filterText, filterCreateTime && styles.filterTextDate, filterCreateTime && styles.filterTextActive]} numberOfLines={1}>{dateLabelSub} ▾</Text>
          </Pressable>
          {filterCreateTime != null && (
            <Pressable
              hitSlop={8}
              onPress={(e) => {
                e.stopPropagation();
                setFilterCreateTime(null);
                setModalFilter(null);
              }}
              style={styles.filterClearWrap}
            >
              <Text style={styles.filterClearText}>×</Text>
            </Pressable>
          )}
        </View>
        </View>
        </ScrollView>
      </View>
      <DateRangePickerModal
        visible={modalFilter === 'date'}
        title={t('approval.filter.submitDate')}
        value={filterCreateTime}
        onConfirm={(range) => {
          setFilterCreateTime(range);
          setModalFilter(null);
          queryRef.current.createTime = range;
          queryRef.current.pageNo = 1;
          getList();
        }}
        onClear={() => {
          setFilterCreateTime(null);
          setModalFilter(null);
          queryRef.current.createTime = null;
          queryRef.current.pageNo = 1;
          getList();
        }}
        onClose={() => setModalFilter(null)}
      />
      <Modal visible={!!modalFilter && modalFilter !== 'date'} transparent animationType="none">
        <Pressable style={styles.modalOverlay} onPress={() => setModalFilter(null)}>
          <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
            {modalFilter === 'status' && (
              <>
                <ScrollView style={styles.modalList}>
                  {statusOpts.map((o) => (
                    <Pressable
                      key={o.label}
                      style={styles.modalRow}
                      onPress={() => {
                        setFilterStatus(o.value);
                        setModalFilter(null);
                      }}
                    >
                      <Text style={styles.modalRowText}>{o.label}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </>
            )}
            {modalFilter === 'category' && (
              <>
                <ScrollView style={styles.modalList}>
                  <Pressable style={styles.modalRow} onPress={() => { setFilterCategory(''); setModalFilter(null); }}>
                    <Text style={styles.modalRowText}>{t('approval.status.all')}</Text>
                  </Pressable>
                  {categories.map((c) => (
                    <Pressable key={c.code} style={styles.modalRow} onPress={() => { setFilterCategory(c.code); setModalFilter(null); }}>
                      <Text style={styles.modalRowText}>{c.name}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </>
            )}
            {modalFilter === 'process' && (
              <>
                <ScrollView style={styles.modalList}>
                  <Pressable style={styles.modalRow} onPress={() => { setFilterProcessKey(''); setModalFilter(null); }}>
                    <Text style={styles.modalRowText}>{t('approval.status.all')}</Text>
                  </Pressable>
                  {definitions.map((d) => (
                    <Pressable key={d.id} style={styles.modalRow} onPress={() => { setFilterProcessKey(d.key); setModalFilter(null); }}>
                      <Text style={styles.modalRowText}>{d.name}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
      {error ? (
        <View style={styles.centered}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable style={styles.retryBtn} onPress={() => handleQuery()}>
            <Text style={styles.retryBtnText}>{t('common.retry')}</Text>
          </Pressable>
        </View>
      ) : loading && list.length === 0 ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={ApprovalTheme.primary} />
        </View>
      ) : list.length === 0 ? (
        <View style={styles.emptyWrapper}>
          <Text style={styles.emptyText}>{t('approval.empty.noSubmit')}</Text>
        </View>
      ) : (
        <FlatList
          data={list}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              colors={[Theme.primary]}
            />
          }
          contentContainerStyle={styles.listContent}
        />
      )}
    </View>
  );
}

// ═══════════════════════════════════════════════════════════════
// 主页面：顶部 NavBar（含 SafeArea）+ 内容 + 底部 Tab
// ═══════════════════════════════════════════════════════════════
export default function ApprovalScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const params = useAppLocalSearchParams<{ tab?: string }>();
  const initialTab: BottomTab =
    params.tab === 'submitted' ? 'submitted' : params.tab === 'myApproval' ? 'myApproval' : 'start';
  const [activeTab, setActiveTab] = useState<BottomTab>(initialTab);
  const [pendingCount, setPendingCount] = useState(0);
  useEffect(() => {
    if (params.tab === 'submitted' || params.tab === 'myApproval') setActiveTab(params.tab as BottomTab);
  }, [params.tab]);

  // 进到审批模块即拉取待处理数量，底部「我审批的」角标在发起申请/已提交 Tab 下也能显示
  useAppFocusEffect(
    useCallback(() => {
      let cancelled = false;
      getTaskTodoPage({ pageNo: 1, pageSize: 1 })
        .then((res) => {
          if (!cancelled) setPendingCount(res?.total ?? 0);
        })
        .catch(() => {});
      return () => { cancelled = true; };
    }, [])
  );

  const renderTabContent = () => {
    switch (activeTab) {
      case 'start':
        return <StartApplyTab />;
      case 'myApproval':
        return <MyApprovalTab onPendingCountChange={setPendingCount} />;
      case 'submitted':
        return <SubmittedTab />;
    }
  };

  return (
    <View style={styles.page}>
      {/* 顶部安全区 + 导航栏 */}
      <View style={[styles.navWrapper, { paddingTop: insets.top }]}>
        <View style={styles.navBar}>
          <Pressable onPress={() => router.back()} style={styles.navLeft}>
            <Text style={styles.navBackIcon}>{'‹'}</Text>
          </Pressable>
          <Text style={styles.navTitle}>{t('approval.tabs.' + activeTab)}</Text>
          <View style={styles.navRight} />
        </View>
      </View>

      {/* 内容区域：仅挂载当前 Tab，避免三 Tab 同时请求导致无限循环 */}
      <View style={styles.content}>{renderTabContent()}</View>

      {/* 底部 Tab 栏 */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
        {BOTTOM_TABS_KEYS.map(({ key, labelKey, icon }) => {
          const isActive = activeTab === key;
          const showBadge = key === 'myApproval' && pendingCount > 0;
          return (
            <Pressable
              key={key}
              style={styles.bottomTab}
              onPress={() => setActiveTab(key)}
            >
              <View style={styles.bottomTabIconWrap}>
                <IconFA
                  name={icon}
                  size={22}
                  color={isActive ? BLUE : Theme.textSecondary}
                  style={styles.bottomTabIcon}
                />
                {showBadge && (
                  <View style={styles.bottomTabBadge}>
                    <Text style={styles.navBadgeText}>{pendingCount > 99 ? '99+' : pendingCount}</Text>
                  </View>
                )}
              </View>
              <Text
                style={[
                  styles.bottomTabLabel,
                  isActive && styles.bottomTabLabelActive,
                ]}
              >
                {t(labelKey)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// ═══════════════════════════════════════════════════════════════
// 样式
// ═══════════════════════════════════════════════════════════════
const BLUE = ApprovalTheme.primary;
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: ApprovalTheme.bgPage },
  flex1: { flex: 1 },

  // ── NavBar ──
  navWrapper: {
    backgroundColor: Theme.bgWhite,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 44,
    paddingHorizontal: 16,
  },
  navLeft: { width: 44, alignItems: 'flex-start', justifyContent: 'center' },
  navBackIcon: { fontSize: 28, color: Theme.textPrimary, marginTop: -2 },
  navTitle: { fontSize: 17, fontWeight: '600', color: Theme.textPrimary },
  navRight: { width: 44, alignItems: 'flex-end', justifyContent: 'center' },
  navBadgeText: { fontSize: 11, color: '#fff', fontWeight: '600' },

  // ── 底部 Tab ──
  bottomBar: {
    flexDirection: 'row',
    backgroundColor: Theme.bgWhite,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: ApprovalTheme.border,
  },
  bottomTab: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 6,
    paddingBottom: 2,
  },
  bottomTabIconWrap: { position: 'relative', marginBottom: 2 },
  bottomTabIcon: {},
  bottomTabBadge: {
    position: 'absolute',
    top: -4,
    right: -18,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#ff4d4f',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  bottomTabLabel: { fontSize: 12, color: Theme.textSecondary },
  bottomTabLabelActive: { color: BLUE, fontWeight: '600' },

  content: { flex: 1 },

  // ── 搜索栏（与筛选条、列表左右边距一致）──
  searchBar: {
    backgroundColor: Theme.bgWhite,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexShrink: 0,
  },
  searchInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 40,
  },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, minWidth: 0, fontSize: 14, color: Theme.textPrimary, padding: 0 },

  // ── 子 Tab（我审批的内部） ──
  subTabBar: {
    flexDirection: 'row',
    backgroundColor: Theme.bgWhite,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: ApprovalTheme.border,
  },
  subTab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subTabText: { fontSize: 15, color: Theme.textSecondary },
  subTabTextActive: { color: BLUE, fontWeight: '600' },
  subTabIndicator: {
    position: 'absolute',
    bottom: 0,
    width: 28,
    height: 2,
    backgroundColor: BLUE,
    borderRadius: 1,
  },

  // ── 筛选条（横向滚动不折行） ──
  filterBar: {
    backgroundColor: Theme.bgWhite,
    paddingVertical: 10,
    minHeight: 44,
    flexShrink: 0,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  filterBarScrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  filterBarInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  filterItem: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  filterItemDate: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    minWidth: 72,
  },
  filterItemInner: {
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterClearWrap: {
    flexShrink: 0,
    paddingLeft: 2,
    paddingRight: 2,
    paddingVertical: 2,
    marginLeft: 0,
  },
  filterClearText: { fontSize: 14, color: Theme.textSecondary, lineHeight: 18 },
  filterText: { fontSize: 12, color: Theme.textSecondary },
  filterTextActive: { color: BLUE },
  filterBatchIconWrap: { width: 18, alignItems: 'center', justifyContent: 'center', marginRight: 2 },
  filterTextDate: { fontSize: 11, color: Theme.textSecondary },

  // ── 筛选弹窗 ──
  modalOverlay: {
    flex: 1,
    backgroundColor: 'transparent',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Theme.bgWhite,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    maxHeight: '70%',
    paddingBottom: 34,
  },
  modalTitle: { fontSize: 17, fontWeight: '600', paddingHorizontal: 16, paddingVertical: 16, textAlign: 'center' },
  modalList: { maxHeight: 280 },
  modalRow: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalRowText: { fontSize: 15, color: Theme.textPrimary, textAlign: 'center' },
  dateRangeRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8 },
  dateRangeLabel: { fontSize: 15, width: 48, color: Theme.textPrimary },
  modalFooter: { flexDirection: 'row', paddingHorizontal: 16, paddingTop: 20, gap: 12 },
  modalBtn: { flex: 1, paddingVertical: 12, borderRadius: 8, alignItems: 'center' },
  modalBtnPrimary: { backgroundColor: ApprovalTheme.primary },
  modalBtnText: { fontSize: 15, color: Theme.textPrimary },
  modalBtnTextSecondary: { fontSize: 15, color: Theme.textSecondary },
  modalBtnTextWhite: { fontSize: 15, color: '#fff', fontWeight: '600' },
  batchBar: {
    flexDirection: 'row',
    backgroundColor: Theme.bgWhite,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: ApprovalTheme.border,
    gap: 12,
  },
  batchBtn: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  batchBtnReject: { backgroundColor: '#ff4d4f' },
  batchBtnApprove: { backgroundColor: ApprovalTheme.primary },

  // ── 列表 ──
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: rpx(40),
  },
  listCard: {
    marginBottom: 12,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: Theme.bgWhite,
    borderLeftWidth: 4,
    borderLeftColor: ApprovalTheme.primary,
    shadowColor: ApprovalTheme.primary,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: Theme.bgWhite,
  },
  listRowSelected: { backgroundColor: ApprovalTheme.primary + '20' },
  checkWrap: {
    width: 22,
    height: 22,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: ApprovalTheme.border,
    marginRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkText: { fontSize: 14, color: ApprovalTheme.primary, fontWeight: '600' },
  listRowBody: { flex: 1, minWidth: 0 },
  listRowTitleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  listRowTitle: { fontSize: 15, color: Theme.textPrimary, flex: 1 },
  listRowDesc: { fontSize: 12, color: Theme.textSecondary },
  listArrow: { fontSize: 18, color: Theme.textPlaceholder, marginLeft: 4 },
  cardContent: { flex: 1, minWidth: 0 },
  cardRow1: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  cardProcessName: { fontSize: 13, color: Theme.textSecondary },
  cardTimeSpacer: { flex: 1, minWidth: 8 },
  cardTime: { fontSize: 12, color: Theme.textSecondary, flexShrink: 0 },
  cardTitle: { fontSize: 16, fontWeight: '600', color: Theme.textPrimary, marginBottom: 10 },
  cardRow3: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  cardStatus: { fontSize: 12, color: Theme.textSecondary },
  statusTag: {
    fontSize: 11,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: 'hidden',
    marginLeft: 8,
  },
  draftTag: { backgroundColor: ApprovalTheme.draft.bg, color: ApprovalTheme.draft.text },

  // ── 空状态 ──
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  emptyWrapper: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 48 },
  emptyIcon: { marginBottom: 12 },
  emptyText: { fontSize: 14, color: Theme.textSecondary },
  errorText: { fontSize: 14, color: '#c00', marginBottom: 16 },
  retryBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: ApprovalTheme.primary,
    borderRadius: 6,
  },
  retryBtnText: { color: '#fff', fontSize: 14 },

  // ── 发起申请宫格 ──
  startContent: { paddingBottom: 20, paddingHorizontal: 12 },
  categorySection: {
    backgroundColor: Theme.bgWhite,
    marginTop: 12,
    borderRadius: 12,
    overflow: 'hidden',
    paddingTop: 16,
    paddingBottom: 8,
    paddingHorizontal: 16,
    shadowColor: ApprovalTheme.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  categorySectionTitle: {
    fontSize: 13,
    color: Theme.textSecondary,
    marginBottom: 16,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  gridItem: {
    width: '20%',
    alignItems: 'center',
    marginBottom: rpx(32),
  },
  gridIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  gridLabel: {
    fontSize: 12,
    color: Theme.textPrimary,
    textAlign: 'center',
  },
});
