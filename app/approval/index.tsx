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
  Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Theme, rpx } from '@/constants/theme';
import {
  getTaskTodoPage,
  getTaskDonePage,
  type TaskTodoItem,
  type TaskDoneItem,
} from '@/src/services/bpm/task';
import {
  getProcessInstanceMyPage,
  type ProcessInstanceMyItem,
} from '@/src/services/bpm/processInstance';
import {
  getCategorySimpleList,
  type CategorySimple,
} from '@/src/services/bpm/category';
import {
  getProcessDefinitionList,
  getSimpleProcessDefinitionList,
  type ProcessDefinitionItem,
} from '@/src/services/bpm/definition';

// ─── 底部 Tab 定义 ────────────────────────────────────────────
type BottomTab = 'start' | 'myApproval' | 'submitted';

const BOTTOM_TABS: { key: BottomTab; label: string; icon: string; iconActive: string }[] = [
  { key: 'start', label: '发起申请', icon: '⊞', iconActive: '⊞' },
  { key: 'myApproval', label: '我审批的', icon: '⇣', iconActive: '⇣' },
  { key: 'submitted', label: '已提交', icon: '⇡', iconActive: '⇡' },
];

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
            {items.map((def) => (
              <Pressable
                key={def.id}
                style={styles.gridItem}
                onPress={() => onSelect(def)}
              >
                {def.icon ? (
                  <Image source={{ uri: def.icon }} style={styles.gridIcon} />
                ) : (
                  <View style={styles.gridIconPlaceholder}>
                    <Text style={styles.gridIconText}>
                      {def.name.substring(0, 1)}
                    </Text>
                  </View>
                )}
                <Text style={styles.gridLabel} numberOfLines={1}>
                  {def.name}
                </Text>
              </Pressable>
            ))}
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
  const [subTab, setSubTab] = useState<ApprovalSubTab>('pending');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [todoList, setTodoList] = useState<TaskTodoItem[]>([]);
  const [doneList, setDoneList] = useState<TaskDoneItem[]>([]);
  const [todoTotal, setTodoTotal] = useState(0);
  const [doneTotal, setDoneTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const loadPending = useCallback(
    async (pageNo = 1) => {
      try {
        const res = await getTaskTodoPage({
          pageNo,
          pageSize: 20,
          name: search.trim() || undefined,
        });
        setTodoList(res?.list ?? []);
        setTodoTotal(res?.total ?? 0);
      } catch (e) {
        setError(e instanceof Error ? e.message : '加载失败');
      }
    },
    [search],
  );

  const loadDone = useCallback(
    async (pageNo = 1) => {
      try {
        const res = await getTaskDonePage({
          pageNo,
          pageSize: 20,
          name: search.trim() || undefined,
        });
        setDoneList(res?.list ?? []);
        setDoneTotal(res?.total ?? 0);
      } catch (e) {
        setError(e instanceof Error ? e.message : '加载失败');
      }
    },
    [search],
  );

  const load = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      if (subTab === 'pending') await loadPending();
      else if (subTab === 'done') await loadDone();
      // cc 暂复用 done（后端若有抄送接口可替换）
      else await loadDone();
    } finally {
      setLoading(false);
    }
  }, [subTab, loadPending, loadDone]);

  useEffect(() => {
    load();
  }, [subTab]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const onSearch = () => {
    load();
  };

  const onItemPress = (processInstanceId: string, taskId?: string) => {
    const q = taskId ? `?taskId=${encodeURIComponent(taskId)}` : '';
    router.push(`/approval/${processInstanceId}${q}` as any);
  };

  const list: any[] =
    subTab === 'pending' ? todoList : doneList;

  const renderItem = ({ item }: { item: TaskTodoItem | TaskDoneItem }) => (
    <Pressable
      style={styles.listRow}
      onPress={() => onItemPress(item.processInstanceId, item.id)}
    >
      <View style={styles.listRowBody}>
        <Text style={styles.listRowTitle} numberOfLines={1}>
          {item.processInstance?.name ?? item.name}
        </Text>
        <Text style={styles.listRowDesc} numberOfLines={1}>
          {item.processInstance?.startUser?.nickname ?? ''} ·{' '}
          {formatTime(item.createTime)}
        </Text>
      </View>
      <Text style={styles.listArrow}>›</Text>
    </Pressable>
  );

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
        <Pressable style={styles.filterItem}>
          <Text style={styles.filterText}>模板类型 ▾</Text>
        </Pressable>
        <Pressable style={styles.filterItem}>
          <Text style={styles.filterText}>申请人 ▾</Text>
        </Pressable>
        <Pressable style={styles.filterItem}>
          <Text style={styles.filterText}>到达日期 ▾</Text>
        </Pressable>
        <Pressable style={styles.filterItem}>
          <Text style={styles.filterText}>☑ 批量处理</Text>
        </Pressable>
      </View>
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
          <Text style={styles.emptyIcon}>📋</Text>
          <Text style={styles.emptyText}>暂无待处理</Text>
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
// 3) 已提交 Tab
// ═══════════════════════════════════════════════════════════════
function SubmittedTab() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [list, setList] = useState<ProcessInstanceMyItem[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (pageNo = 1) => {
      setError(null);
      setLoading(true);
      try {
        const res = await getProcessInstanceMyPage({
          pageNo,
          pageSize: 20,
          name: search.trim() || undefined,
        });
        setList(res?.list ?? []);
        setTotal(res?.total ?? 0);
      } catch (e) {
        setError(e instanceof Error ? e.message : '加载失败');
      } finally {
        setLoading(false);
      }
    },
    [search],
  );

  useEffect(() => {
    load();
  }, []);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load(1);
    setRefreshing(false);
  }, [load]);

  const onSearch = () => {
    load();
  };

  const onItemPress = (item: ProcessInstanceMyItem) => {
    router.push(`/approval/${item.id}` as any);
  };

  const renderItem = ({ item }: { item: ProcessInstanceMyItem }) => (
    <Pressable style={styles.listRow} onPress={() => onItemPress(item)}>
      <View style={styles.listRowBody}>
        <Text style={styles.listRowTitle} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={styles.listRowDesc} numberOfLines={1}>
          {item.startUser?.nickname ?? ''} · {formatTime(item.createTime)}
        </Text>
      </View>
      <Text style={styles.listArrow}>›</Text>
    </Pressable>
  );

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
      {/* 筛选条 */}
      <View style={styles.filterBar}>
        <Pressable style={styles.filterItem}>
          <Text style={styles.filterText}>审批状态 ▾</Text>
        </Pressable>
        <Pressable style={styles.filterItem}>
          <Text style={styles.filterText}>模板类型 ▾</Text>
        </Pressable>
        <Pressable style={styles.filterItem}>
          <Text style={styles.filterText}>提交日期 ▾</Text>
        </Pressable>
        <Pressable style={styles.filterItem}>
          <Text style={styles.filterText}>提交方式 ▾</Text>
        </Pressable>
      </View>
      {/* 列表 */}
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
          <Text style={styles.emptyIcon}>📋</Text>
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
  const [activeTab, setActiveTab] = useState<BottomTab>('start');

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
        {BOTTOM_TABS.map(({ key, label, icon, iconActive }) => {
          const isActive = activeTab === key;
          return (
            <Pressable
              key={key}
              style={styles.bottomTab}
              onPress={() => setActiveTab(key)}
            >
              <Text
                style={[
                  styles.bottomTabIcon,
                  isActive && styles.bottomTabIconActive,
                ]}
              >
                {isActive ? iconActive : icon}
              </Text>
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
  bottomTabIcon: { fontSize: 22, color: Theme.textSecondary, marginBottom: 2 },
  bottomTabIconActive: { color: BLUE },
  bottomTabLabel: { fontSize: 10, color: Theme.textSecondary },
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterText: { fontSize: 12, color: Theme.textSecondary },

  // ── 列表 ──
  listContent: { paddingBottom: rpx(40) },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: Theme.bgWhite,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  listRowBody: { flex: 1, minWidth: 0 },
  listRowTitle: { fontSize: 15, color: Theme.textPrimary, marginBottom: 4 },
  listRowDesc: { fontSize: 12, color: Theme.textSecondary },
  listArrow: { fontSize: 18, color: Theme.textPlaceholder, marginLeft: 8 },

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
  startContent: { paddingBottom: 20 },
  categorySection: {
    backgroundColor: Theme.bgWhite,
    marginTop: 10,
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
    width: '33.33%',
    alignItems: 'center',
    marginBottom: 20,
  },
  gridIcon: {
    width: 44,
    height: 44,
    borderRadius: 10,
    marginBottom: 8,
  },
  gridIconPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: BLUE,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  gridIconText: {
    fontSize: 18,
    color: '#fff',
    fontWeight: '600',
  },
  gridLabel: {
    fontSize: 12,
    color: Theme.textPrimary,
    textAlign: 'center',
  },
});
