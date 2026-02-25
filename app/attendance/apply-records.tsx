/**
 * 申请记录页 —— 全部申请记录（请假/补卡/出差/加班/外出等，从申请页「查看更多」进入）
 */
import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  Pressable,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  ListRenderItem,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppRouter } from '@/src/platform/useAppRouter';
import {
  getProcessInstanceMyPage,
  type ProcessInstanceMyItem,
} from '@/src/services/bpm/processInstance';

const BLUE = '#1E6FFF';
const GREEN = '#07C160';
const ORANGE = '#FF9500';
const RED = '#FA5151';
const GRAY = '#999';

const PROCESS_STATUS: Record<number, { label: string; color: string }> = {
  0: { label: '草稿', color: GRAY },
  1: { label: '审批中', color: ORANGE },
  2: { label: '审批通过', color: GREEN },
  3: { label: '审批不通过', color: RED },
  4: { label: '已取消', color: GRAY },
};

function formatTime(s: string | undefined | null): string {
  if (s == null || s === '') return '';
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const h = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day} ${h}:${min}`;
}

function summaryText(item: ProcessInstanceMyItem): string {
  const s = item.summary;
  if (!s) return '';
  if (Array.isArray(s)) {
    return (s as Array<{ key?: string; value?: string }>)
      .map((x) => `${x.key ?? ''}: ${x.value ?? ''}`)
      .join(' ');
  }
  return String(s);
}

function ProcessInstanceRow({
  item,
  onPress,
}: {
  item: ProcessInstanceMyItem;
  onPress: () => void;
}) {
  const status = PROCESS_STATUS[item.status] ?? { label: '未知', color: GRAY };
  const summary = summaryText(item);
  return (
    <Pressable style={s.row} onPress={onPress} android_ripple={{ color: 'rgba(0,0,0,0.06)' }}>
      <View style={s.rowBody}>
        <Text style={s.rowTitle} numberOfLines={1}>{item.name}</Text>
        {summary ? <Text style={s.rowSummary} numberOfLines={2}>{summary}</Text> : null}
        <Text style={s.rowMeta}>
          {item.startUser?.nickname ?? ''} · {formatTime(item.createTime)}
        </Text>
      </View>
      <View style={[s.badge, { backgroundColor: status.color + '18' }]}>
        <Text style={[s.badgeText, { color: status.color }]}>{status.label}</Text>
      </View>
      <Text style={s.arrow}>›</Text>
    </Pressable>
  );
}

const PAGE_SIZE = 20;

export default function ApplyRecordsScreen() {
  const insets = useSafeAreaInsets();
  const router = useAppRouter();
  const [list, setList] = useState<ProcessInstanceMyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [pageNo, setPageNo] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const loadingMoreRef = useRef(false);

  const loadPage = useCallback(async (page: number, append: boolean) => {
    try {
      const data = await getProcessInstanceMyPage({ pageNo: page, pageSize: PAGE_SIZE });
      const items = data.list ?? [];
      setList((prev) => (append ? [...prev, ...items] : items));
      setHasMore(items.length >= PAGE_SIZE);
      setPageNo(page);
    } catch {
      if (!append) setList([]);
      setHasMore(false);
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
      loadingMoreRef.current = false;
    }
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadPage(1, false);
  }, [loadPage]);

  const onEndReached = useCallback(() => {
    if (!hasMore || loadingMoreRef.current || loading) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    loadPage(pageNo + 1, true);
  }, [hasMore, pageNo, loadPage, loading]);

  React.useEffect(() => {
    setLoading(true);
    loadPage(1, false);
  }, []);

  const onRecordPress = useCallback(
    (item: ProcessInstanceMyItem) => {
      router.push(`/approval/${item.id}` as any);
    },
    [router]
  );

  const renderItem: ListRenderItem<ProcessInstanceMyItem> = ({ item }) => (
    <ProcessInstanceRow item={item} onPress={() => onRecordPress(item)} />
  );

  const keyExtractor = (item: ProcessInstanceMyItem) => String(item.id);

  const listFooter =
    hasMore && list.length > 0 && loadingMore ? (
      <View style={s.footer}>
        <ActivityIndicator size="small" color={BLUE} />
        <Text style={s.footerText}>加载中...</Text>
      </View>
    ) : null;

  const listEmpty = !loading ? (
    <View style={s.emptyWrap}>
      <Text style={s.emptyText}>暂无申请记录</Text>
    </View>
  ) : null;

  return (
    <View style={s.page}>
      <View style={[s.safeTop, { height: insets.top }]} />
      <View style={s.header}>
        <Pressable onPress={() => router.replace('/attendance/apply')} style={s.headerBack} hitSlop={12}>
          <Text style={s.headerBackIcon}>{'‹'}</Text>
        </Pressable>
        <Text style={s.headerTitle}>申请记录</Text>
        <View style={s.headerRight} />
      </View>
      {loading && list.length === 0 ? (
        <View style={s.loadingWrap}>
          <ActivityIndicator size="large" color={BLUE} />
        </View>
      ) : (
        <FlatList
          data={list}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          contentContainerStyle={[s.listContent, list.length === 0 && s.listContentEmpty]}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[BLUE]} />
          }
          onEndReached={onEndReached}
          onEndReachedThreshold={0.3}
          ListFooterComponent={listFooter}
          ListEmptyComponent={listEmpty}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F5F5F5' },
  safeTop: { backgroundColor: '#fff' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: '#eee',
  },
  headerBack: { width: 36, justifyContent: 'center' },
  headerBackIcon: { fontSize: 30, color: '#333', marginTop: -2 },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '600', color: '#333' },
  headerRight: { width: 36 },

  listContent: { paddingVertical: 0, paddingBottom: 32, backgroundColor: '#fff', marginTop: 10 },
  listContentEmpty: { flexGrow: 1 },
  loadingWrap: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyWrap: { paddingVertical: 48 },
  emptyText: { fontSize: 14, color: '#999', textAlign: 'center' },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 0.5,
    borderBottomColor: '#f0f0f0',
  },
  rowBody: { flex: 1, minWidth: 0 },
  rowTitle: { fontSize: 15, fontWeight: '600', color: '#333' },
  rowSummary: { fontSize: 12, color: '#666', marginTop: 4 },
  rowMeta: { fontSize: 11, color: '#999', marginTop: 4 },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10, marginRight: 8 },
  badgeText: { fontSize: 11, fontWeight: '600' },
  arrow: { fontSize: 18, color: '#ccc' },

  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  footerText: { fontSize: 13, color: '#999' },
});
