/**
 * 公告一览 — 分页列表，支持下拉刷新与上拉加载更多
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme, rpx } from '@/constants/theme';
import { getAnnouncementPageOpen, type AnnouncementVO } from '@/src/services/hr/announcement';

/** 后端 createTime 常为 UTC，需转为本地时间显示 */
function formatDate(s?: string | number): string {
  if (s == null || s === '') return '';
  let date: Date;
  if (typeof s === 'number') {
    date = new Date(s);
  } else {
    const str = String(s).trim();
    if (!str) return '';
    if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(str) && !/Z$|[+-]\d{2}:?\d{2}$/.test(str)) {
      date = new Date(str.replace(' ', 'T') + 'Z');
    } else {
      date = new Date(str);
    }
  }
  if (Number.isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  return y + '-' + (m < 10 ? '0' + m : m) + '-' + (d < 10 ? '0' + d : d);
}

export default function AnnouncementListScreen() {
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const [list, setList] = useState<AnnouncementVO[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pageNo, setPageNo] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const pageSize = 20;

  const loadData = useCallback(async (page: number, reset: boolean) => {
    try {
      const res = await getAnnouncementPageOpen({ pageNo: page, pageSize });
      const newList = res?.list ?? [];
      if (reset) {
        setList(newList);
      } else {
        setList((prev) => [...prev, ...newList]);
      }
      setHasMore(newList.length >= pageSize);
    } catch {
      setHasMore(false);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData(1, true);
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    setPageNo(1);
    loadData(1, true);
  };

  const onEndReached = () => {
    if (!hasMore || loading) return;
    const next = pageNo + 1;
    setPageNo(next);
    setLoading(true);
    loadData(next, false);
  };

  const renderItem = ({ item }: { item: AnnouncementVO }) => (
    <Pressable
      style={styles.card}
      onPress={() => router.push(`/announcement/${item.id}` as any)}
    >
      <Text style={styles.cardTitle} numberOfLines={2}>{item.title}</Text>
      <Text style={styles.cardDate}>{formatDate(item.createTime)}</Text>
    </Pressable>
  );

  return (
    <View style={styles.page}>
      <View style={[styles.safeTop, { height: insets.top }]} />
      <View style={styles.header}>
        <Pressable style={styles.headerBack} onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.headerBackIcon}>{'‹'}</Text>
        </Pressable>
        <Text style={styles.headerTitle}>公告</Text>
        <View style={styles.headerRight} />
      </View>
      <FlatList
        data={list}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.3}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>暂无公告</Text>
            </View>
          ) : null
        }
        ListFooterComponent={
          loading && list.length > 0 ? (
            <View style={styles.footer}>
              <ActivityIndicator size="small" color={Theme.primary} />
            </View>
          ) : null
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Theme.bgPage },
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
  listContent: { padding: rpx(24), paddingBottom: rpx(40) },
  card: {
    backgroundColor: Theme.bgWhite,
    borderRadius: rpx(12),
    padding: rpx(24),
    marginBottom: rpx(20),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  cardTitle: { fontSize: rpx(30), fontWeight: '500', color: Theme.textPrimary, marginBottom: rpx(8) },
  cardDate: { fontSize: rpx(24), color: Theme.textPlaceholder },
  empty: { paddingVertical: rpx(60), alignItems: 'center' },
  emptyText: { fontSize: rpx(28), color: Theme.textPlaceholder },
  footer: { paddingVertical: rpx(24), alignItems: 'center' },
});
