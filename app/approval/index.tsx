import { Theme, rpx } from '@/constants/theme';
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
  TextInput,
  View
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// 流程实例状态（与 Web BpmProcessInstanceStatus 一致）
const PROCESS_INSTANCE_STATUS_OPTIONS = [
  { label: '全部', value: undefined as number | undefined },
  { label: '审批中', value: 1 },
  { label: '审批通过', value: 2 },
  { label: '审批不通过', value: 3 },
  { label: '已取消', value: 4 },
];

/** 我审批的 - 已处理：审批状态（后端 BpmTaskStatusEnum 2=通过 3=拒绝） */
const DONE_STATUS_OPTIONS: { label: string; value: number | undefined }[] = [
  { label: '全部', value: undefined },
  { label: '已通过', value: 2 },
  { label: '已拒绝', value: 3 },
];

/** 抄送我 - 阅读状态：本地已读 id 集合，筛选 已读/未读 */
const CC_READ_OPTIONS: { label: string; value: 'all' | 'read' | 'unread' }[] = [
  { label: '全部', value: 'all' },
  { label: '已读', value: 'read' },
  { label: '未读', value: 'unread' },
];

// ─── 底部 Tab 定义 ────────────────────────────────────────────
type BottomTab = 'start' | 'myApproval' | 'submitted';

const BOTTOM_TABS: { key: BottomTab; label: string; icon: string; iconActive: string }[] = [
  { key: 'start', label: '发起申请', icon: 'plus-square-o', iconActive: 'plus-square-o' },
  { key: 'myApproval', label: '我审批的', icon: 'check-square-o', iconActive: 'check-square-o' },
  { key: 'submitted', label: '已提交', icon: 'send-o', iconActive: 'send-o' },
];

// 与「我的申请」一致的流程图标与颜色（按流程 key 匹配，未匹配用默认）
const PROCESS_ICON_MAP: Record<string, { iconName: string; color: string }> = {
  attendance_leave: { iconName: 'calendar-o', color: '#4A90D9' },
  attendance_outside: { iconName: 'building-o', color: '#F5A623' },
  attendance_trip: { iconName: 'plane', color: '#7B68EE' },
  attendance_overtime: { iconName: 'clock-o', color: '#4ECDC4' },
  attendance_correction: { iconName: 'pencil-square-o', color: '#6C5CE7' },
};
const DEFAULT_COLORS = ['#4A90D9', '#F5A623', '#7B68EE', '#4ECDC4', '#6C5CE7'];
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

/** 我审批的：状态文案。pending=待处理；done 时仅区分已通过/已拒绝（由 result 或 status 推导），无则 — */
function getTaskStatusLabel(subTab: ApprovalSubTab, item?: TaskTodoItem | TaskDoneItem): string {
  if (subTab === 'pending') return '待处理';
  if (subTab === 'done' && item) {
    const done = getTaskDoneResult(item as TaskDoneItem);
    return done === 'approve' ? '已通过' : done === 'reject' ? '已拒绝' : '—';
  }
  if (subTab === 'cc') return '抄送我';
  return '待处理';
}

/** 已提交：流程实例状态 1=审批中 2=通过 3=不通过 4=取消 */
function getInstanceStatusLabel(status: number, result?: number): string {
  if (status === 1) return '审批中';
  if (status === 2) return '已完成';
  if (status === 3) return '已拒绝';
  if (status === 4) return '已取消';
  return '审批中';
}

// ═══════════════════════════════════════════════════════════════
// 1) 发起申请 Tab
// ═══════════════════════════════════════════════════════════════
function StartApplyTab() {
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
        getCategorySimpleList(),
        getProcessDefinitionList({ suspensionState: 1 }),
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
      setError(e instanceof Error ? e.message : '加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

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
        category: { id: 0, name: '其他', code: '__uncategorized__', sort: 9999 },
        items: map['__uncategorized__'],
      });
    }
    return result;
  }, [categories, definitions]);

  const onSelect = (def: ProcessDefinitionItem) => {
    const name = encodeURIComponent(def.name?.trim() || '');
    // 后端 list 返回 processDefinition.id（Flowable 流程定义 id），创建实例需用此 id
    const defId = def.processDefinition?.id ?? def.id;
    router.push(`/approval/create/${defId}${name ? `?name=${name}` : ''}` as any);
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={Theme.primary} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{error}</Text>
        <Pressable style={styles.retryBtn} onPress={load}>
          <Text style={styles.retryBtnText}>重试</Text>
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
          <Text style={styles.emptyIcon}>📋</Text>
          <Text style={styles.emptyText}>暂无可用流程</Text>
        </View>
      )}
    </ScrollView>
  );
}

// ═══════════════════════════════════════════════════════════════
// 2) 我审批的 Tab
// ═══════════════════════════════════════════════════════════════
function MyApprovalTab({ onPendingCountChange }: { onPendingCountChange?: (n: number) => void }) {
  const router = useAppRouter();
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
    Promise.all([getCategorySimpleList(), getProcessDefinitionList({ suspensionState: 1 })])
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
  }, []);

  const baseParams = useCallback(
    () => ({
      pageNo: 1,
      pageSize: 20,
      name: queryRef.current.name.trim() || undefined,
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
    try {
      if (q.subTab === 'pending') {
        if (ids.length === 0) {
          const res = await getTaskTodoPage({ ...baseParams(), startUserId: undefined });
          if (!isStale()) {
            setTodoList(res?.list ?? []);
            setTodoTotal(res?.total ?? 0);
          }
        } else if (ids.length === 1) {
          const res = await getTaskTodoPage({ ...baseParams(), startUserId: ids[0] });
          if (!isStale()) {
            setTodoList(res?.list ?? []);
            setTodoTotal(res?.total ?? 0);
          }
        } else {
          const results = await Promise.all(
            ids.map((startUserId) =>
              getTaskTodoPage({ ...baseParams(), pageSize: 30, startUserId })
            )
          );
          if (isStale()) return;
          const seen = new Set<string>();
          const merged: TaskTodoItem[] = [];
          results.forEach((r) => {
            (r?.list ?? []).forEach((item) => {
              if (!seen.has(item.id)) {
                seen.add(item.id);
                merged.push(item);
              }
            });
          });
          merged.sort((a, b) => (b.createTime || '').localeCompare(a.createTime || ''));
          setTodoList(merged.slice(0, 20));
          setTodoTotal(merged.length);
        }
      } else if (q.subTab === 'done') {
        const doneParams = () => ({ ...baseParams(), status: q.doneStatus });
        if (ids.length === 0) {
          const res = await getTaskDonePage({ ...doneParams(), startUserId: undefined });
          if (!isStale()) {
            setDoneList(res?.list ?? []);
            setDoneTotal(res?.total ?? 0);
          }
        } else if (ids.length === 1) {
          const res = await getTaskDonePage({ ...doneParams(), startUserId: ids[0] });
          if (!isStale()) {
            setDoneList(res?.list ?? []);
            setDoneTotal(res?.total ?? 0);
          }
        } else {
          const results = await Promise.all(
            ids.map((startUserId) =>
              getTaskDonePage({ ...doneParams(), pageSize: 30, startUserId })
            )
          );
          if (isStale()) return;
          const seen = new Set<string>();
          const merged: TaskDoneItem[] = [];
          results.forEach((r) => {
            (r?.list ?? []).forEach((item) => {
              if (!seen.has(item.id)) {
                seen.add(item.id);
                merged.push(item);
              }
            });
          });
          merged.sort((a, b) => (b.createTime || '').localeCompare(a.createTime || ''));
          setDoneList(merged.slice(0, 20));
          setDoneTotal(merged.length);
        }
      } else {
        // 抄送我：优先 copy-page，若后端未实现则回退 done-page
        const ccParams = () => ({ ...baseParams(), status: q.ccStatus });
        const fetchCc = (startUserId?: number) =>
          getTaskCopyPage({ ...ccParams(), startUserId }).catch(() =>
            getTaskDonePage({ ...ccParams(), startUserId })
          );
        if (ids.length === 0) {
          const res = await fetchCc(undefined);
          if (!isStale()) {
            setCcList(res?.list ?? []);
            setCcTotal(res?.total ?? 0);
          }
        } else if (ids.length === 1) {
          const res = await fetchCc(ids[0]);
          if (!isStale()) {
            setCcList(res?.list ?? []);
            setCcTotal(res?.total ?? 0);
          }
        } else {
          const results = await Promise.all(ids.map((startUserId) => fetchCc(startUserId)));
          if (isStale()) return;
          const seen = new Set<string>();
          const merged: TaskDoneItem[] = [];
          results.forEach((r) => {
            (r?.list ?? []).forEach((item) => {
              if (!seen.has(item.id)) {
                seen.add(item.id);
                merged.push(item);
              }
            });
          });
          merged.sort((a, b) => (b.createTime || '').localeCompare(a.createTime || ''));
          setCcList(merged.slice(0, 20));
          setCcTotal(merged.length);
        }
      }
    } catch (e) {
      if (!isStale()) setError(e instanceof Error ? e.message : '加载失败');
    } finally {
      if (!isStale()) setLoading(false);
    }
  }, [baseParams]);

  const handleQuery = useCallback(() => {
    queryRef.current.subTab = subTab;
    queryRef.current.pageNo = 1;
    queryRef.current.name = search.trim();
    queryRef.current.category = filterCategory || '';
    queryRef.current.processDefinitionKey = filterProcessKey || '';
    queryRef.current.createTime = filterCreateTime;
    queryRef.current.doneStatus = subTab === 'done' ? filterDoneStatus : undefined;
    queryRef.current.ccStatus = subTab === 'cc' ? filterCcStatus : undefined;
    queryRef.current.startUserIds = applicants.map((a) => a.id);
    getList();
  }, [subTab, search, filterCategory, filterProcessKey, filterCreateTime, filterDoneStatus, filterCcStatus, applicantIdsKey, getList]);

  useEffect(() => {
    handleQuery();
  }, [handleQuery]);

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

  const categoryLabel = filterCategory ? (categories.find((c) => c.code === filterCategory)?.name ?? '已选') : '模板类型';
  const processLabel = filterProcessKey ? (definitions.find((d) => d.key === filterProcessKey)?.name ?? '已选') : '流程';
  const doneStatusLabel =
    filterDoneStatus === undefined
      ? '审批状态'
      : DONE_STATUS_OPTIONS.find((o) => o.value === filterDoneStatus)?.label ?? '已选';
  const ccReadLabel = CC_READ_OPTIONS.find((o) => o.value === filterCcRead)?.label ?? '阅读状态';
  const ccStatusLabel =
    filterCcStatus === undefined
      ? '审批状态'
      : DONE_STATUS_OPTIONS.find((o) => o.value === filterCcStatus)?.label ?? '已选';
  const dateLabel = filterCreateTime ? formatDateRangeShort(filterCreateTime) : (subTab === 'done' ? '处理日期' : '到达日期');
  const dateTitle = subTab === 'done' ? '处理日期' : '到达日期';
  const applicantLabel =
    applicants.length === 0
      ? '申请人'
      : applicants.length === 1
        ? applicants[0].name
        : `已选 ${applicants.length} 人`;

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
      Alert.alert('批量通过失败', e instanceof Error ? e.message : '请重试');
    } finally {
      setBatchSubmitting(false);
    }
  }, [selectedIds, handleQuery]);
  const handleBatchReject = useCallback(() => {
    if (selectedIds.size === 0) return;
    Alert.alert('确认批量拒绝', `确定要拒绝选中的 ${selectedIds.size} 条审批吗？`, [
      { text: '取消', style: 'cancel' },
      {
        text: '确认拒绝',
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
            Alert.alert('批量拒绝失败', e instanceof Error ? e.message : '请重试');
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
    const processName = def?.name ?? '审批';
    const doneResult = subTab === 'done' ? getTaskDoneResult(item as TaskDoneItem) : null;
    const statusLabel = getTaskStatusLabel(subTab, item);
    const titleText = item.processInstance?.name ?? item.name;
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
    const showStatusRow = statusLabel !== '—';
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
      {/* 搜索栏 */}
      <View style={styles.searchBar}>
        <View style={styles.searchInputWrap}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="搜索人名、标题、内容"
            placeholderTextColor={Theme.textPlaceholder}
            value={search}
            onChangeText={setSearch}
            onSubmitEditing={onSearch}
            returnKeyType="search"
          />
        </View>
      </View>
      {/* 子 Tab：待处理 | 已处理 | 抄送我 */}
      <View style={styles.subTabBar}>
        {(
          [
            { key: 'pending', label: '待处理' },
            { key: 'done', label: '已处理' },
            { key: 'cc', label: '抄送我' },
          ] as { key: ApprovalSubTab; label: string }[]
        ).map(({ key, label }) => (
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
              {label}
            </Text>
            {subTab === key && <View style={styles.subTabIndicator} />}
          </Pressable>
        ))}
      </View>
      {/* 筛选条：已处理=审批状态/模板类型/申请人/处理日期；抄送我=阅读状态/审批状态/模板类型/申请人/到达日期；待处理=模板类型/流程/申请人/到达日期/批量处理 */}
      <View style={styles.filterBar}>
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
              <Text style={[styles.filterText, batchMode && styles.filterTextActive]}>批量处理</Text>
            </Pressable>
          </>
        )}
      </View>

      <DateRangePickerModal
        visible={modalFilter === 'date'}
        title={dateTitle}
        value={filterCreateTime}
        onConfirm={(range) => {
          setFilterCreateTime(range);
          setModalFilter(null);
        }}
        onClear={() => {
          setFilterCreateTime(null);
          setModalFilter(null);
        }}
        onClose={() => setModalFilter(null)}
      />
      <Modal visible={!!modalFilter && modalFilter !== 'date'} transparent animationType="none">
        <Pressable style={styles.modalOverlay} onPress={() => setModalFilter(null)}>
          <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
            {modalFilter === 'status' && (
              <>
                <ScrollView style={styles.modalList}>
                  {DONE_STATUS_OPTIONS.map((o) => (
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
                  {CC_READ_OPTIONS.map((o) => (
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
                  {DONE_STATUS_OPTIONS.map((o) => (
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
                    <Text style={styles.modalRowText}>全部</Text>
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
                    <Text style={styles.modalRowText}>全部</Text>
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
            <Text style={styles.retryBtnText}>重试</Text>
          </Pressable>
        </View>
      ) : loading && list.length === 0 ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Theme.primary} />
        </View>
      ) : list.length === 0 ? (
        <View style={styles.emptyWrapper}>
          <Text style={styles.emptyText}>
            {subTab === 'pending' ? '暂无待处理' : subTab === 'done' ? '暂无已处理' : '暂无抄送'}
          </Text>
        </View>
      ) : (
        <>
          <FlatList
            data={list}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={refresh}
                colors={[Theme.primary]}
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
                <Text style={styles.modalBtnTextWhite}>批量拒绝</Text>
              </Pressable>
              <Pressable
                style={[styles.batchBtn, styles.batchBtnApprove]}
                onPress={handleBatchApprove}
                disabled={batchSubmitting}
              >
                <Text style={styles.modalBtnTextWhite}>{batchSubmitting ? '处理中...' : '批量通过'}</Text>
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
  const router = useAppRouter();
  const [search, setSearch] = useState('');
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
    Promise.all([getCategorySimpleList(), getProcessDefinitionList({ suspensionState: 1 })])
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
  }, []);

  const getList = useCallback(async () => {
    const q = queryRef.current;
    setError(null);
    setLoading(true);
    try {
      const [drafts, res] = await Promise.all([
        getApprovalDrafts(),
        getProcessInstanceMyPage({
          pageNo: q.pageNo,
          pageSize: q.pageSize,
          name: q.name.trim() || undefined,
          status: q.status,
          category: q.category || undefined,
          processDefinitionKey: q.processDefinitionKey || undefined,
          createTime: q.createTime ?? undefined,
        }),
      ]);
      const draftRows: SubmittedListItem[] = drafts.map((d) => ({
        id: d.id,
        name: d.definitionName,
        createTime: d.createTime,
        definitionId: d.definitionId,
        isDraft: true as const,
      }));
      if (q.status !== undefined) {
        setList(res?.list ?? []);
        setTotal(res?.total ?? 0);
      } else {
        setList([...draftRows, ...(res?.list ?? [])]);
        setTotal((res?.total ?? 0) + draftRows.length);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  const handleQuery = useCallback(() => {
    queryRef.current.pageNo = 1;
    queryRef.current.name = search.trim();
    queryRef.current.status = filterStatus;
    queryRef.current.category = filterCategory;
    queryRef.current.processDefinitionKey = filterProcessKey;
    queryRef.current.createTime = filterCreateTime;
    getList();
  }, [search, filterStatus, filterCategory, filterProcessKey, filterCreateTime, getList]);

  useEffect(() => {
    handleQuery();
  }, [handleQuery]);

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

  const statusLabel = filterStatus !== undefined ? (PROCESS_INSTANCE_STATUS_OPTIONS.find((o) => o.value === filterStatus)?.label ?? '已选') : '审批状态';
  const categoryLabelSub = filterCategory ? (categories.find((c) => c.code === filterCategory)?.name ?? '已选') : '模板类型';
  const processLabelSub = filterProcessKey ? (definitions.find((d) => d.key === filterProcessKey)?.name ?? '已选') : '流程';
  const dateLabelSub = filterCreateTime ? formatDateRangeShort(filterCreateTime) : '提交日期';

  const renderItem = ({ item }: { item: SubmittedListItem }) => {
    const isDraft = !!item.isDraft;
    const inst = isDraft ? null : (item as ProcessInstanceMyItem);
    const def = !isDraft && inst ? definitions.find((d) => d.id === inst.processDefinitionId) : null;
    const { iconName, color } = getDefinitionStyle(
      def ?? { key: '', name: item.name, id: '' } as ProcessDefinitionItem,
      0,
    );
    const processName = isDraft ? '草稿' : (def?.name ?? '审批');
    const statusLabel = isDraft ? '草稿' : getInstanceStatusLabel(inst!.status, inst!.result);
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
    const titleText = showTitle ? item.name : (inst?.startUser?.nickname ? `发起人：${inst.startUser.nickname}` : '');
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
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="搜索人名、标题、内容"
            placeholderTextColor={Theme.textPlaceholder}
            value={search}
            onChangeText={setSearch}
            onSubmitEditing={onSearch}
            returnKeyType="search"
          />
        </View>
      </View>
      {/* 筛选条：与「我审批的」一致——前几项等宽，日期项 flex:2 在倒数第二，最后一项等宽 */}
      <View style={styles.filterBar}>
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
      <DateRangePickerModal
        visible={modalFilter === 'date'}
        title="提交日期"
        value={filterCreateTime}
        onConfirm={(range) => {
          setFilterCreateTime(range);
          setModalFilter(null);
        }}
        onClear={() => {
          setFilterCreateTime(null);
          setModalFilter(null);
        }}
        onClose={() => setModalFilter(null)}
      />
      <Modal visible={!!modalFilter && modalFilter !== 'date'} transparent animationType="none">
        <Pressable style={styles.modalOverlay} onPress={() => setModalFilter(null)}>
          <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
            {modalFilter === 'status' && (
              <>
                <ScrollView style={styles.modalList}>
                  {PROCESS_INSTANCE_STATUS_OPTIONS.map((o) => (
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
                    <Text style={styles.modalRowText}>全部</Text>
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
                    <Text style={styles.modalRowText}>全部</Text>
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
            <Text style={styles.retryBtnText}>重试</Text>
          </Pressable>
        </View>
      ) : loading && list.length === 0 ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Theme.primary} />
        </View>
      ) : list.length === 0 ? (
        <View style={styles.emptyWrapper}>
          <Text style={styles.emptyText}>暂无提交记录</Text>
        </View>
      ) : (
        <FlatList
          data={list}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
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
const TAB_TITLES: Record<BottomTab, string> = {
  start: '发起申请',
  myApproval: '我审批的',
  submitted: '已提交',
};

export default function ApprovalScreen() {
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
          <Text style={styles.navTitle}>{TAB_TITLES[activeTab]}</Text>
          <View style={styles.navRight} />
        </View>
      </View>

      {/* 内容区域：仅挂载当前 Tab，避免三 Tab 同时请求导致无限循环 */}
      <View style={styles.content}>{renderTabContent()}</View>

      {/* 底部 Tab 栏 */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
        {BOTTOM_TABS.map(({ key, label, icon }) => {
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
                {label}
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
const BLUE = '#1890ff';
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Theme.bgPage },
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
    borderTopColor: Theme.border,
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

  // ── 搜索栏（与筛选条左右边距一致，视觉对齐）──
  searchBar: {
    backgroundColor: Theme.bgWhite,
    paddingHorizontal: 12,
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
  searchIcon: { fontSize: 14, marginRight: 8, color: Theme.textPlaceholder },
  searchInput: { flex: 1, minWidth: 0, fontSize: 14, color: Theme.textPrimary, padding: 0 },

  // ── 子 Tab（我审批的内部） ──
  subTabBar: {
    flexDirection: 'row',
    backgroundColor: Theme.bgWhite,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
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

  // ── 筛选条 ──（与搜索栏同边距；四格等分+等间距，无参差留白）
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'nowrap',
    backgroundColor: Theme.bgWhite,
    paddingVertical: 10,
    paddingHorizontal: 12,
    minHeight: 44,
    flexShrink: 0,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
    gap: 8,
  },
  filterItem: {
    flex: 1,
    minWidth: 0,
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterItemDate: {
    flex: 1.35,
    minWidth: 0,
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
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
  modalBtnPrimary: { backgroundColor: Theme.primary },
  modalBtnText: { fontSize: 15, color: Theme.textPrimary },
  modalBtnTextSecondary: { fontSize: 15, color: Theme.textSecondary },
  modalBtnTextWhite: { fontSize: 15, color: '#fff', fontWeight: '600' },
  batchBar: {
    flexDirection: 'row',
    backgroundColor: Theme.bgWhite,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Theme.border,
    gap: 12,
  },
  batchBtn: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  batchBtnReject: { backgroundColor: '#ff4d4f' },
  batchBtnApprove: { backgroundColor: Theme.primary },

  // ── 列表 ──
  listContent: {
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: rpx(40),
  },
  listCard: {
    marginBottom: 12,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: Theme.bgWhite,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: Theme.bgWhite,
  },
  listRowSelected: { backgroundColor: Theme.primary + '12' },
  checkWrap: {
    width: 22,
    height: 22,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: Theme.border,
    marginRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkText: { fontSize: 14, color: Theme.primary, fontWeight: '600' },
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
  draftTag: { backgroundColor: '#fff7e6', color: '#fa8c16' },

  // ── 空状态 ──
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  emptyWrapper: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 48 },
  emptyIcon: { fontSize: 56, marginBottom: 12 },
  emptyText: { fontSize: 14, color: Theme.textSecondary },
  errorText: { fontSize: 14, color: '#c00', marginBottom: 16 },
  retryBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: Theme.primary,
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
