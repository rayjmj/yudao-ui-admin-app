import React, { useState, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  ScrollView,
  Pressable,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Switch,
  Platform,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Theme, rpx } from '@/constants/theme';
import {
  getTaskTodoPage,
  getTaskDonePage,
  approveTask,
  rejectTask,
  type TaskTodoItem,
  type TaskDoneItem,
} from '@/src/services/bpm/task';
import {
  getProcessInstanceMyPage,
  type ProcessInstanceMyItem,
} from '@/src/services/bpm/processInstance';
import { getApprovalDrafts } from '@/src/utils/approvalDrafts';
import { useApprovalApplicantFilter } from '@/src/contexts/ApprovalApplicantFilterContext';
import {
  getCategorySimpleList,
  type CategorySimple,
} from '@/src/services/bpm/category';
import {
  getProcessDefinitionList,
  getSimpleProcessDefinitionList,
  type ProcessDefinitionItem,
} from '@/src/services/bpm/definition';
import DateRangePickerModal from '@/components/DateRangePickerModal';

// 流程实例状态（与 Web BpmProcessInstanceStatus 一致）
const PROCESS_INSTANCE_STATUS_OPTIONS = [
  { label: '全部', value: undefined as number | undefined },
  { label: '审批中', value: 1 },
  { label: '审批通过', value: 2 },
  { label: '审批不通过', value: 3 },
  { label: '已取消', value: 4 },
];

// ─── 底部 Tab 定义 ────────────────────────────────────────────
type BottomTab = 'start' | 'myApproval' | 'submitted';
type FaName = React.ComponentProps<typeof FontAwesome>['name'];

const BOTTOM_TABS: { key: BottomTab; label: string; icon: FaName; iconActive: FaName }[] = [
  { key: 'start', label: '发起申请', icon: 'plus-square-o', iconActive: 'plus-square-o' },
  { key: 'myApproval', label: '我审批的', icon: 'check-square-o', iconActive: 'check-square-o' },
  { key: 'submitted', label: '已提交', icon: 'share-square-o', iconActive: 'share-square-o' },
];

// 与「我的申请」一致的流程图标与颜色（按流程 key 匹配，未匹配用默认）
const PROCESS_ICON_MAP: Record<string, { iconName: FaName; color: string }> = {
  attendance_leave: { iconName: 'calendar-o', color: '#4A90D9' },
  attendance_outside: { iconName: 'building-o', color: '#F5A623' },
  attendance_trip: { iconName: 'plane', color: '#7B68EE' },
  attendance_overtime: { iconName: 'clock-o', color: '#4ECDC4' },
  attendance_correction: { iconName: 'pencil-square-o', color: '#6C5CE7' },
};
const DEFAULT_COLORS = ['#4A90D9', '#F5A623', '#7B68EE', '#4ECDC4', '#6C5CE7'];
const DEFAULT_ICON: FaName = 'list-alt';

function getDefinitionStyle(def: ProcessDefinitionItem, index: number): { iconName: FaName; color: string } {
  const mapped = PROCESS_ICON_MAP[def.key];
  if (mapped) return mapped;
  return {
    iconName: DEFAULT_ICON,
    color: DEFAULT_COLORS[index % DEFAULT_COLORS.length],
  };
}

// ─── 子 Tab（我审批的） ────────────────────────────────────────
type ApprovalSubTab = 'pending' | 'done' | 'cc';

// ─── 工具 ─────────────────────────────────────────────────────
function formatTime(s?: string): string {
  if (!s) return '';
  const d = new Date(s);
  const now = new Date();
  if (d.toDateString() === now.toDateString())
    return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  return d.toLocaleDateString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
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
  return d.toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' }) + ' ' + d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
}

/** 我审批的：状态文案。pending=待处理；done 时 result 1=已通过 2=已拒绝 */
function getTaskStatusLabel(subTab: ApprovalSubTab, result?: number): string {
  if (subTab === 'pending') return '待处理';
  if (subTab === 'done' && result !== undefined) return result === 1 ? '已通过' : '已拒绝';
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
  const router = useRouter();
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
      // 优先使用带分类/可见性过滤的 list；若为空则用 simple-list 兜底（与 Web 端一致，展示已发布流程）
      let list: ProcessDefinitionItem[] = defs ?? [];
      if (list.length === 0) {
        const simple = await getSimpleProcessDefinitionList();
        list = (simple ?? []).map((s) => ({
          id: s.id,
          name: s.name,
          key: s.key,
          category: '',
        }));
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

  // 按 category code 分组
  const grouped = useMemo(() => {
    const map: Record<string, ProcessDefinitionItem[]> = {};
    for (const def of definitions) {
      const cat = def.category || '__uncategorized__';
      if (!map[cat]) map[cat] = [];
      map[cat].push(def);
    }
    // 按 categories 排序
    const result: { category: CategorySimple; items: ProcessDefinitionItem[] }[] = [];
    for (const cat of categories) {
      if (map[cat.code]) {
        result.push({ category: cat, items: map[cat.code] });
      }
    }
    // 未分类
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
    router.push(`/approval/create/${def.id}${name ? `?name=${name}` : ''}` as any);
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
                    <FontAwesome name={iconName} size={24} color={color} />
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
          <Text style={styles.emptyHint}>
            请确认：1) 已在 Web 端「流程管理」完成流程发布（如执行「一键初始化考勤流程」）；2) 当前登录账号与 Web 端一致。
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

// ═══════════════════════════════════════════════════════════════
// 2) 我审批的 Tab
// ═══════════════════════════════════════════════════════════════
function MyApprovalTab() {
  const router = useRouter();
  const { applicants } = useApprovalApplicantFilter();
  const [subTab, setSubTab] = useState<ApprovalSubTab>('pending');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [todoList, setTodoList] = useState<TaskTodoItem[]>([]);
  const [doneList, setDoneList] = useState<TaskDoneItem[]>([]);
  const [todoTotal, setTodoTotal] = useState(0);
  const [doneTotal, setDoneTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  // 筛选
  const [categories, setCategories] = useState<CategorySimple[]>([]);
  const [definitions, setDefinitions] = useState<ProcessDefinitionItem[]>([]);
  const [filterCategory, setFilterCategory] = useState<string>('');
  const [filterProcessKey, setFilterProcessKey] = useState<string>('');
  const [filterCreateTime, setFilterCreateTime] = useState<[string, string] | null>(null);
  const [batchMode, setBatchMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [modalFilter, setModalFilter] = useState<'category' | 'process' | 'date' | null>(null);
  const [dateRangeStart, setDateRangeStart] = useState<Date>(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 1);
    return d;
  });
  const [dateRangeEnd, setDateRangeEnd] = useState<Date>(() => new Date());

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [cats, defs] = await Promise.all([
          getCategorySimpleList(),
          getProcessDefinitionList({ suspensionState: 1 }),
        ]);
        if (!cancelled) {
          setCategories(cats ?? []);
          setDefinitions(defs ?? []);
        }
      } catch {
        if (!cancelled) setDefinitions([]);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const loadPending = useCallback(
    async (pageNo = 1) => {
      try {
        const res = await getTaskTodoPage({
          pageNo,
          pageSize: 20,
          name: search.trim() || undefined,
          category: filterCategory || undefined,
          processDefinitionKey: filterProcessKey || undefined,
          createTime: filterCreateTime ?? undefined,
          startUserId: applicants.length === 1 ? applicants[0].id : undefined,
        });
        setTodoList(res?.list ?? []);
        setTodoTotal(res?.total ?? 0);
      } catch (e) {
        setError(e instanceof Error ? e.message : '加载失败');
      }
    },
    [applicants, search, filterCategory, filterProcessKey, filterCreateTime],
  );

  const loadDone = useCallback(
    async (pageNo = 1) => {
      try {
        const res = await getTaskDonePage({
          pageNo,
          pageSize: 20,
          name: search.trim() || undefined,
          category: filterCategory || undefined,
          processDefinitionKey: filterProcessKey || undefined,
          createTime: filterCreateTime ?? undefined,
          startUserId: applicants.length === 1 ? applicants[0].id : undefined,
        });
        setDoneList(res?.list ?? []);
        setDoneTotal(res?.total ?? 0);
      } catch (e) {
        setError(e instanceof Error ? e.message : '加载失败');
      }
    },
    [applicants, search, filterCategory, filterProcessKey, filterCreateTime],
  );

  const load = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      if (subTab === 'pending') await loadPending();
      else if (subTab === 'done') await loadDone();
      else await loadDone();
    } finally {
      setLoading(false);
    }
  }, [subTab, loadPending, loadDone]);

  useEffect(() => {
    load();
  }, [subTab, filterCategory, filterProcessKey, filterCreateTime, applicants]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const onSearch = () => {
    load();
  };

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
    const q = taskId ? `?taskId=${encodeURIComponent(taskId)}` : '';
    router.push(`/approval/${processInstanceId}${q}` as any);
  };

  const list: any[] =
    subTab === 'pending' ? todoList : doneList;

  const categoryLabel = filterCategory ? (categories.find((c) => c.code === filterCategory)?.name ?? '已选') : '模板类型';
  const processLabel = filterProcessKey ? (definitions.find((d) => d.key === filterProcessKey)?.name ?? '已选') : '流程';
  const dateLabel = filterCreateTime ? `${filterCreateTime[0]} ~ ${filterCreateTime[1]}` : '到达日期';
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
      load();
    } catch (e) {
      Alert.alert('批量通过失败', e instanceof Error ? e.message : '请重试');
    } finally {
      setBatchSubmitting(false);
    }
  }, [selectedIds, load]);
  const handleBatchReject = useCallback(async () => {
    if (selectedIds.size === 0) return;
    setBatchSubmitting(true);
    try {
      for (const id of selectedIds) {
        await rejectTask({ id });
      }
      setSelectedIds(new Set());
      setBatchMode(false);
      load();
    } catch (e) {
      Alert.alert('批量拒绝失败', e instanceof Error ? e.message : '请重试');
    } finally {
      setBatchSubmitting(false);
    }
  }, [selectedIds, load]);

  const renderItem = ({ item }: { item: TaskTodoItem | TaskDoneItem }) => {
    const id = item.id;
    const selected = batchMode && selectedIds.has(id);
    const key = item.processInstance?.processDefinitionKey;
    const def = definitions.find((d) => d.key === key);
    const { iconName, color } = getDefinitionStyle(def ?? { key: '', name: item.name, id: '' } as ProcessDefinitionItem, 0);
    const processName = def?.name ?? '审批';
    const statusLabel = getTaskStatusLabel(subTab, (item as TaskDoneItem).result);
    const titleText = item.processInstance?.name ?? item.name;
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
                <FontAwesome name={iconName} size={18} color={color} />
              </View>
              <Text style={styles.cardProcessName} numberOfLines={1}>{processName}</Text>
              <View style={styles.cardTimeSpacer} />
              <Text style={styles.cardTime} numberOfLines={1}>{formatTimeShort(item.createTime) || '—'}</Text>
            </View>
            <Text style={styles.cardTitle} numberOfLines={2}>{titleText}</Text>
            <View style={styles.cardRow3}>
              <FontAwesome name="check-circle" size={14} color={Theme.textSecondary} />
              <Text style={styles.cardStatus}>{statusLabel}</Text>
            </View>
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
      {/* 筛选条 */}
      <View style={styles.filterBar}>
        <Pressable style={styles.filterItem} onPress={() => setModalFilter('category')}>
          <Text style={styles.filterText} numberOfLines={1}>{categoryLabel} ▾</Text>
        </Pressable>
        <Pressable style={styles.filterItem} onPress={() => setModalFilter('process')}>
          <Text style={styles.filterText} numberOfLines={1}>{processLabel} ▾</Text>
        </Pressable>
        <Pressable style={styles.filterItem} onPress={() => router.push('/approval/select-applicant' as any)}>
          <Text style={styles.filterText} numberOfLines={1}>{applicantLabel} ▾</Text>
        </Pressable>
        <View style={styles.filterItem}>
          <Pressable style={styles.filterItemInner} onPress={() => setModalFilter('date')}>
            <Text style={styles.filterText} numberOfLines={1}>{dateLabel} ▾</Text>
          </Pressable>
          {filterCreateTime != null && (
            <Pressable
              hitSlop={8}
              onPress={(e) => {
                e.stopPropagation();
                setFilterCreateTime(null);
                load();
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
          <Text style={styles.filterText}>批量处理</Text>
        </Pressable>
      </View>

      <DateRangePickerModal
        visible={modalFilter === 'date'}
        title="到达日期"
        value={filterCreateTime}
        onConfirm={(range) => {
          setFilterCreateTime(range);
          setModalFilter(null);
          load();
        }}
        onClear={() => {
          setFilterCreateTime(null);
          setModalFilter(null);
        }}
        onClose={() => setModalFilter(null)}
      />
      {/* 筛选弹窗 */}
      <Modal visible={!!modalFilter && modalFilter !== 'date'} transparent animationType="none">
        <Pressable style={styles.modalOverlay} onPress={() => setModalFilter(null)}>
          <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
            {modalFilter === 'category' && (
              <>
                <Text style={styles.modalTitle}>模板类型</Text>
                <ScrollView style={styles.modalList}>
                  <Pressable style={styles.modalRow} onPress={() => { setFilterCategory(''); setModalFilter(null); load(); }}>
                    <Text style={styles.modalRowText}>全部</Text>
                  </Pressable>
                  {categories.map((c) => (
                    <Pressable key={c.code} style={styles.modalRow} onPress={() => { setFilterCategory(c.code); setModalFilter(null); load(); }}>
                      <Text style={styles.modalRowText}>{c.name}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </>
            )}
            {modalFilter === 'process' && (
              <>
                <Text style={styles.modalTitle}>流程</Text>
                <ScrollView style={styles.modalList}>
                  <Pressable style={styles.modalRow} onPress={() => { setFilterProcessKey(''); setModalFilter(null); load(); }}>
                    <Text style={styles.modalRowText}>全部</Text>
                  </Pressable>
                  {definitions.map((d) => (
                    <Pressable key={d.id} style={styles.modalRow} onPress={() => { setFilterProcessKey(d.key); setModalFilter(null); load(); }}>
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
          <Pressable style={styles.retryBtn} onPress={load}>
            <Text style={styles.retryBtnText}>重试</Text>
          </Pressable>
        </View>
      ) : loading && list.length === 0 ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Theme.primary} />
        </View>
      ) : list.length === 0 ? (
        <View style={styles.emptyWrapper}>
          <Text style={styles.emptyText}>暂无待处理</Text>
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
// 3) 已提交 Tab（含本地审批草稿，草稿显示在列表顶部）
// ═══════════════════════════════════════════════════════════════
function SubmittedTab() {
  const router = useRouter();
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

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [cats, defs] = await Promise.all([
          getCategorySimpleList(),
          getProcessDefinitionList({ suspensionState: 1 }),
        ]);
        if (!cancelled) {
          setCategories(cats ?? []);
          setDefinitions(defs ?? []);
        }
      } catch {
        if (!cancelled) setDefinitions([]);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const load = useCallback(
    async (pageNo = 1) => {
      setError(null);
      setLoading(true);
      try {
        const [drafts, res] = await Promise.all([
          getApprovalDrafts(),
          getProcessInstanceMyPage({
            pageNo,
            pageSize: 20,
            name: search.trim() || undefined,
            status: filterStatus,
            category: filterCategory || undefined,
            processDefinitionKey: filterProcessKey || undefined,
            createTime: filterCreateTime ?? undefined,
          }),
        ]);
        const draftRows: SubmittedListItem[] = drafts.map((d) => ({
          id: d.id,
          name: d.definitionName,
          createTime: d.createTime,
          definitionId: d.definitionId,
          isDraft: true as const,
        }));
        // 选了具体审批状态时只展示接口结果（不混入草稿），与后端 BpmProcessInstanceStatusEnum 一致：1 审批中 2 审批通过 3 不通过 4 已取消
        if (filterStatus !== undefined) {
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
    },
    [search, filterStatus, filterCategory, filterProcessKey, filterCreateTime],
  );

  useEffect(() => {
    load();
  }, [filterStatus, filterCategory, filterProcessKey, filterCreateTime]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load(1);
    setRefreshing(false);
  }, [load]);

  const onSearch = () => {
    load();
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
  const dateLabelSub = filterCreateTime ? `${filterCreateTime[0]} ~ ${filterCreateTime[1]}` : '提交日期';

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
    const showTitle = item.name && item.name !== processName;
    const titleText = showTitle ? item.name : (inst?.startUser?.nickname ? `发起人：${inst.startUser.nickname}` : '');
    const displayTime = item.createTime ?? (inst?.startTime as string | undefined);
    return (
      <View style={styles.listCard}>
        <Pressable style={styles.listRow} onPress={() => onItemPress(item)}>
          <View style={styles.cardContent}>
            <View style={styles.cardRow1}>
              <View style={[styles.cardIconWrap, { backgroundColor: color + '22' }]}>
                <FontAwesome name={iconName} size={18} color={color} />
              </View>
              <Text style={styles.cardProcessName} numberOfLines={1}>{processName}</Text>
              <View style={styles.cardTimeSpacer} />
              <Text style={styles.cardTime} numberOfLines={1}>{formatTimeShort(displayTime) || '—'}</Text>
            </View>
            {titleText ? (
              <Text style={styles.cardTitle} numberOfLines={2}>{titleText}</Text>
            ) : null}
            <View style={styles.cardRow3}>
              <FontAwesome name="check-circle" size={14} color={Theme.textSecondary} />
              <Text style={styles.cardStatus}>{statusLabel}</Text>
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
      <View style={styles.filterBar}>
        <Pressable style={styles.filterItem} onPress={() => setModalFilter('status')}>
          <Text style={styles.filterText} numberOfLines={1}>{statusLabel} ▾</Text>
        </Pressable>
        <Pressable style={styles.filterItem} onPress={() => setModalFilter('category')}>
          <Text style={styles.filterText} numberOfLines={1}>{categoryLabelSub} ▾</Text>
        </Pressable>
        <View style={styles.filterItem}>
          <Pressable style={styles.filterItemInner} onPress={() => setModalFilter('date')}>
            <Text style={styles.filterText} numberOfLines={1}>{dateLabelSub} ▾</Text>
          </Pressable>
          {filterCreateTime != null && (
            <Pressable
              hitSlop={8}
              onPress={(e) => {
                e.stopPropagation();
                setFilterCreateTime(null);
                setModalFilter(null);
                load();
              }}
              style={styles.filterClearWrap}
            >
              <Text style={styles.filterClearText}>×</Text>
            </Pressable>
          )}
        </View>
        <Pressable style={styles.filterItem} onPress={() => setModalFilter('process')}>
          <Text style={styles.filterText} numberOfLines={1}>{processLabelSub} ▾</Text>
        </Pressable>
      </View>
      <DateRangePickerModal
        visible={modalFilter === 'date'}
        title="提交日期"
        value={filterCreateTime}
        onConfirm={(range) => {
          setFilterCreateTime(range);
          setModalFilter(null);
          load();
        }}
        onClear={() => {
          setFilterCreateTime(null);
          setModalFilter(null);
          load();
        }}
        onClose={() => setModalFilter(null)}
      />
      <Modal visible={!!modalFilter && modalFilter !== 'date'} transparent animationType="none">
        <Pressable style={styles.modalOverlay} onPress={() => setModalFilter(null)}>
          <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
            {modalFilter === 'status' && (
              <>
                <Text style={styles.modalTitle}>审批状态</Text>
                <ScrollView style={styles.modalList}>
                  {PROCESS_INSTANCE_STATUS_OPTIONS.map((o) => (
                    <Pressable
                      key={o.label}
                      style={styles.modalRow}
                      onPress={() => {
                        setFilterStatus(o.value);
                        setModalFilter(null);
                        load();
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
                <Text style={styles.modalTitle}>模板类型</Text>
                <ScrollView style={styles.modalList}>
                  <Pressable style={styles.modalRow} onPress={() => { setFilterCategory(''); setModalFilter(null); load(); }}>
                    <Text style={styles.modalRowText}>全部</Text>
                  </Pressable>
                  {categories.map((c) => (
                    <Pressable key={c.code} style={styles.modalRow} onPress={() => { setFilterCategory(c.code); setModalFilter(null); load(); }}>
                      <Text style={styles.modalRowText}>{c.name}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </>
            )}
            {modalFilter === 'process' && (
              <>
                <Text style={styles.modalTitle}>流程</Text>
                <ScrollView style={styles.modalList}>
                  <Pressable style={styles.modalRow} onPress={() => { setFilterProcessKey(''); setModalFilter(null); load(); }}>
                    <Text style={styles.modalRowText}>全部</Text>
                  </Pressable>
                  {definitions.map((d) => (
                    <Pressable key={d.id} style={styles.modalRow} onPress={() => { setFilterProcessKey(d.key); setModalFilter(null); load(); }}>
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
          <Pressable style={styles.retryBtn} onPress={() => load()}>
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
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ tab?: string }>();
  const initialTab: BottomTab =
    params.tab === 'submitted' ? 'submitted' : params.tab === 'myApproval' ? 'myApproval' : 'start';
  const [activeTab, setActiveTab] = useState<BottomTab>(initialTab);
  useEffect(() => {
    if (params.tab === 'submitted' || params.tab === 'myApproval') setActiveTab(params.tab as BottomTab);
  }, [params.tab]);

  const renderTabContent = () => {
    switch (activeTab) {
      case 'start':
        return <StartApplyTab />;
      case 'myApproval':
        return <MyApprovalTab />;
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

      {/* 内容区域 */}
      <View style={styles.content}>{renderTabContent()}</View>

      {/* 底部 Tab 栏 */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
        {BOTTOM_TABS.map(({ key, label, icon }) => {
          const isActive = activeTab === key;
          return (
            <Pressable
              key={key}
              style={styles.bottomTab}
              onPress={() => setActiveTab(key)}
            >
              <FontAwesome
                name={icon}
                size={22}
                color={isActive ? BLUE : Theme.textSecondary}
                style={styles.bottomTabIcon}
              />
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
  navRight: { width: 44 },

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
  bottomTabIcon: { marginBottom: 2 },
  bottomTabLabel: { fontSize: 12, color: Theme.textSecondary },
  bottomTabLabelActive: { color: BLUE, fontWeight: '600' },

  content: { flex: 1 },

  // ── 搜索栏 ──
  searchBar: {
    backgroundColor: Theme.bgWhite,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  searchInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 36,
  },
  searchIcon: { fontSize: 14, marginRight: 6, color: Theme.textPlaceholder },
  searchInput: { flex: 1, fontSize: 14, color: Theme.textPrimary, padding: 0 },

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
  subTabTextActive: { color: Theme.textPrimary, fontWeight: '600' },
  subTabIndicator: {
    position: 'absolute',
    bottom: 0,
    width: 28,
    height: 2,
    backgroundColor: Theme.textPrimary,
    borderRadius: 1,
  },

  // ── 筛选条 ──
  filterBar: {
    flexDirection: 'row',
    backgroundColor: Theme.bgWhite,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  filterItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterItemInner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterClearWrap: {
    paddingHorizontal: 4,
    paddingVertical: 2,
    marginLeft: 2,
  },
  filterClearText: { fontSize: 16, color: Theme.textSecondary, lineHeight: 18 },
  filterText: { fontSize: 12, color: Theme.textSecondary },

  // ── 筛选弹窗 ──
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Theme.bgWhite,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    maxHeight: '70%',
    paddingBottom: 34,
  },
  modalTitle: { fontSize: 17, fontWeight: '600', paddingHorizontal: 16, paddingVertical: 16 },
  modalList: { maxHeight: 280 },
  modalRow: { paddingVertical: 14, paddingHorizontal: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Theme.border },
  modalRowText: { fontSize: 15, color: Theme.textPrimary },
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
  emptyHint: { fontSize: 12, color: Theme.textSecondary, marginTop: 12, textAlign: 'center', paddingHorizontal: 24 },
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
