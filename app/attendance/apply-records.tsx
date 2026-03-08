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
import { useTranslation } from 'react-i18next';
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

const PROCESS_STATUS_KEYS: Record<number, string> = {
  0: 'processStatusDraft', 1: 'processStatusPending', 2: 'processStatusApproved', 3: 'processStatusRejected', 4: 'processStatusCancelled',
};
const PROCESS_STATUS_COLOR: Record<number, string> = {
  0: GRAY, 1: ORANGE, 2: GREEN, 3: RED, 4: GRAY,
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
  statusLabel,
  statusColor,
}: {
  item: ProcessInstanceMyItem;
  onPress: () => void;
  statusLabel: string;
  statusColor: string;
}) {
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
      <View style={[s.badge, { backgroundColor: statusColor + '18' }]}>
        <Text style={[s.badgeText, { color: statusColor }]}>{statusLabel}</Text>
      </View>
      <Text style={s.arrow}>›</Text>
    </Pressable>
  );
}

const PAGE_SIZE = 20;

export default function ApplyRecordsScreen() {
  const { t } = useTranslation();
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

  const renderItem: ListRenderItem<ProcessInstanceMyItem> = ({ item }) => {
    const statusKey = PROCESS_STATUS_KEYS[item.status] ?? 'processStatusUnknown';
    const statusColor = PROCESS_STATUS_COLOR[item.status] ?? GRAY;
    return (
      <ProcessInstanceRow
        item={item}
        onPress={() => onRecordPress(item)}
        statusLabel={t('attendance.' + statusKey)}
        statusColor={statusColor}
      />
    );
  };

  const keyExtractor = (item: ProcessInstanceMyItem) => String(item.id);

  const listFooter =
    hasMore && list.length > 0 && loadingMore ? (
      <View style={s.footer}>
        <ActivityIndicator size="small" color={BLUE} />
        <Text style={s.footerText}>{t('attendance.loading')}</Text>
      </View>
    ) : null;

  const listEmpty = !loading ? (
    <View style={s.emptyWrap}>
      <Text style={s.emptyText}>{t('attendance.noApplyRecords')}</Text>
    </View>
  ) : null;

  return (
    <View style={s.page}>
      <View style={[s.safeTop, { height: insets.top }]} />
      <View style={s.header}>
        <Pressable onPress={() => router.replace('/attendance/apply')} style={s.headerBack} hitSlop={12}>
          <Text style={s.headerBackIcon}>{'‹'}</Text>
        </Pressable>
        <Text style={s.headerTitle}>{t('attendance.headerApplyRecords')}</Text>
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
