/**
 * 我的预约 — 分页列表，支持取消
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Alert,
  FlatList,
  TouchableOpacity,
} from 'react-native';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme, rpx } from '@/constants/theme';
import {
  getMyBookingPage,
  cancelBooking,
  type MeetingBookingVO,
} from '@/src/services/meeting/booking';

const MEETING_TEAL = '#0d9488';

const STATUS_MAP: Record<number, string> = {
  0: '已取消',
  1: '已预约',
  2: '已签到',
  3: '已结束',
};

function formatDateTime(s: string): string {
  if (!s) return '--';
  const d = new Date(s);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const h = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day} ${h}:${min}`;
}

export default function MyBookingsScreen() {
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const [list, setList] = useState<MeetingBookingVO[]>([]);
  const [total, setTotal] = useState(0);
  const [pageNo, setPageNo] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const pageSize = 10;

  const load = useCallback(
    async (isRefresh: boolean) => {
      const no = isRefresh ? 1 : pageNo;
      try {
        if (isRefresh) setRefreshing(true);
        else if (no === 1) setLoading(true);
        else setLoadingMore(true);
        const res = await getMyBookingPage({
          pageNo: no,
          pageSize,
        });
        const items = res?.list ?? [];
        const tot = res?.total ?? 0;
        if (isRefresh || no === 1) {
          setList(items);
          setPageNo(1);
        } else {
          setList((prev) => [...prev, ...items]);
        }
        setTotal(tot);
      } catch (e: any) {
        Alert.alert('加载失败', e?.message || '无法获取预约列表');
      } finally {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [pageNo]
  );

  useEffect(() => {
    load(true);
  }, []);

  const onRefresh = () => load(true);
  const onEndReached = () => {
    if (loadingMore || loading || list.length >= total) return;
    setPageNo((p) => p + 1);
  };
  useEffect(() => {
    if (pageNo > 1) load(false);
  }, [pageNo]);

  const handleCancel = (item: MeetingBookingVO) => {
    if (item.status !== 1) return;
    Alert.alert('取消预约', `确定取消「${item.title}」吗？`, [
      { text: '不了', style: 'cancel' },
      {
        text: '确定取消',
        style: 'destructive',
        onPress: async () => {
          try {
            await cancelBooking(item.id);
            setList((prev) => prev.map((x) => (x.id === item.id ? { ...x, status: 0 } : x)));
          } catch (e: any) {
            Alert.alert('取消失败', e?.message || '请稍后重试');
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.page}>
      {/* 统一的Header — 与汇报页面保持一致 */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerInner}>
          <TouchableOpacity
            onPress={() => router.back()}
            activeOpacity={0.5}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            style={styles.backBtn}
          >
            <Text style={styles.backArrow}>{'‹'}</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>我的预约</Text>
          {/* 右侧占位，保持标题居中 */}
          <View style={styles.backBtn} />
        </View>
      </View>

      {loading && list.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={MEETING_TEAL} />
        </View>
      ) : (
        <FlatList
          data={list}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          onEndReached={onEndReached}
          onEndReachedThreshold={0.3}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyText}>暂无预约</Text>
            </View>
          }
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.footer}>
                <ActivityIndicator size="small" color={MEETING_TEAL} />
              </View>
            ) : null
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{item.title}</Text>
              {item.roomName && (
                <Text style={styles.cardRoom}>会议室：{item.roomName}</Text>
              )}
              <Text style={styles.cardTime}>
                {formatDateTime(item.startTime)} — {formatDateTime(item.endTime)}
              </Text>
              <View style={styles.cardRow}>
                <Text style={[styles.status, item.status === 1 ? styles.statusBooked : styles.statusOther]}>
                  {STATUS_MAP[item.status] ?? '未知'}
                </Text>
                {item.status === 1 && (
                  <Pressable onPress={() => handleCancel(item)} style={styles.cancelBtn}>
                    <Text style={styles.cancelBtnText}>取消预约</Text>
                  </Pressable>
                )}
              </View>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Theme.bgPage },
  // 统一的Header样式 — 与汇报页面保持一致
  header: {
    backgroundColor: Theme.bgWhite,
  },
  headerInner: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  backBtn: {
    width: 32,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  backArrow: {
    fontSize: 32,
    lineHeight: 34,
    color: Theme.textPrimary,
    fontWeight: '300',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '600',
    color: Theme.textPrimary,
  },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { padding: rpx(24), paddingBottom: rpx(40) },
  card: {
    backgroundColor: Theme.bgWhite,
    padding: rpx(24),
    borderRadius: rpx(12),
    marginBottom: rpx(16),
  },
  cardTitle: { fontSize: rpx(30), fontWeight: '600', color: Theme.textPrimary, marginBottom: rpx(8) },
  cardRoom: { fontSize: rpx(26), color: Theme.textSecondary, marginBottom: rpx(4) },
  cardTime: { fontSize: rpx(26), color: Theme.textSecondary, marginBottom: rpx(12) },
  cardRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  status: { fontSize: rpx(24) },
  statusBooked: { color: MEETING_TEAL },
  statusOther: { color: Theme.textSecondary },
  cancelBtn: { paddingVertical: rpx(8), paddingHorizontal: rpx(16) },
  cancelBtnText: { fontSize: rpx(26), color: '#fa5151' },
  empty: { padding: rpx(48), alignItems: 'center' },
  emptyText: { fontSize: rpx(28), color: Theme.textSecondary },
  footer: { padding: rpx(24), alignItems: 'center' },
});
