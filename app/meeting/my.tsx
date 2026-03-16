/**
 * 我的预约 — 分页列表，支持取消、签到，过期自动标记为已结束
 */
import React, { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '@/src/utils/logger';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Alert,
  FlatList,
  TouchableOpacity,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme, rpx } from '@/constants/theme';
import {
  getMyBookingPage,
  cancelBooking,
  signInBooking,
  type MeetingBookingVO,
} from '@/src/services/meeting/booking';
import { getMeetingToken } from '@/src/services/meeting/online';
import { useMeetingContextOptional } from '@/src/contexts/MeetingContext';
import { confirmReplaceAndStartMeeting } from '@/src/utils/meetingConflict';

const MEETING_TEAL = '#0d9488';

const STATUS_KEYS: Record<number, string> = {
  0: 'meeting.statusCancelled',
  1: 'meeting.statusBooked',
  2: 'meeting.statusSigned',
  3: 'meeting.statusEnded',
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

/** 计算展示用状态：过期未更新的「已预约」在前端视为「已结束」 */
function getEffectiveStatus(item: MeetingBookingVO): number {
  if (item.status !== 1) return item.status;
  const now = Date.now();
  const endMs = new Date(item.endTime).getTime();
  return endMs <= now ? 3 : 1;
}

/** 是否可取消：仅「已预约」且未过结束时间 */
function canCancel(item: MeetingBookingVO): boolean {
  if (item.status !== 1) return false;
  return new Date(item.endTime).getTime() > Date.now();
}

/** 是否可签到：已预约且在会议时间内（startTime <= now < endTime） */
function canSignIn(item: MeetingBookingVO): boolean {
  if (item.status !== 1) return false;
  const now = Date.now();
  const startMs = new Date(item.startTime).getTime();
  const endMs = new Date(item.endTime).getTime();
  return startMs <= now && now < endMs;
}

export default function MyBookingsScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const meetingCtx = useMeetingContextOptional();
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
      } catch (e: unknown) {
        Alert.alert(t('meeting.loadFailed'), getErrorMessage(e) || t('meeting.retryLater'));
      } finally {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [pageNo, t]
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
    if (!canCancel(item)) return;
    Alert.alert(t('meeting.cancelBooking'), t('meeting.cancelConfirm', { title: item.title || t('meeting.noTitle') }), [
      { text: t('meeting.cancelNo'), style: 'cancel' },
      {
        text: t('meeting.confirmCancel'),
        style: 'destructive',
        onPress: async () => {
          try {
            await cancelBooking(item.id);
            setList((prev) => prev.map((x) => (x.id === item.id ? { ...x, status: 0 } : x)));
          } catch (e: unknown) {
            Alert.alert(t('meeting.cancelFailed'), getErrorMessage(e) || t('meeting.retryLater'));
          }
        },
      },
    ]);
  };

  const handleSignIn = async (item: MeetingBookingVO) => {
    if (!canSignIn(item)) return;
    try {
      await signInBooking(item.id);
      setList((prev) => prev.map((x) => (x.id === item.id ? { ...x, status: 2 } : x)));
    } catch (e: unknown) {
      Alert.alert(t('meeting.signInFailed'), getErrorMessage(e) || t('meeting.retryLater'));
    }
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
          <Text style={styles.headerTitle}>{t('meeting.myBookings')}</Text>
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
              <Text style={styles.emptyText}>{t('meeting.noBookings')}</Text>
            </View>
          }
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.footer}>
                <ActivityIndicator size="small" color={MEETING_TEAL} />
              </View>
            ) : null
          }
          renderItem={({ item }) => {
            const effectiveStatus = getEffectiveStatus(item);
            const showCancel = canCancel(item) && !canSignIn(item); // 会议进行中不显示取消，只显示签到
            const showSignIn = canSignIn(item);
            return (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>{item.title}</Text>
                {item.roomName && (
                  <Text style={styles.cardRoom}>{t('meeting.roomLabel')}{item.roomName}</Text>
                )}
                <Text style={styles.cardTime}>
                  {formatDateTime(item.startTime)} — {formatDateTime(item.endTime)}
                </Text>
                <View style={styles.cardRow}>
                  <Text style={[styles.status, effectiveStatus === 1 || effectiveStatus === 2 ? styles.statusBooked : styles.statusOther]}>
                    {t(STATUS_KEYS[effectiveStatus] ?? 'common.unknown')}
                  </Text>
                  <View style={styles.actionRow}>
                    {item.meetingId && (
                      <Pressable
                        onPress={async () => {
                          try {
                            const resp = await getMeetingToken(item.meetingId!);
                            const params = {
                              type: 'meeting' as const,
                              meetingId: String(item.meetingId),
                              roomName: resp.roomName,
                              token: resp.token,
                              serverUrl: resp.serverUrl,
                              mode: 'video' as const,
                              title: item.title || '',
                            };
                            await confirmReplaceAndStartMeeting(meetingCtx, params, t);
                          } catch (e) {
                            Alert.alert(t('common.tip'), e instanceof Error ? e.message : t('im.meetingStartFailed'));
                          }
                        }}
                        style={styles.joinOnlineBtn}
                      >
                        <Text style={styles.joinOnlineBtnText}>{t('meeting.joinOnlineMeeting')}</Text>
                      </Pressable>
                    )}
                    {showSignIn && (
                      <Pressable onPress={() => handleSignIn(item)} style={styles.signInBtn}>
                        <Text style={styles.signInBtnText}>{t('meeting.signIn')}</Text>
                      </Pressable>
                    )}
                    {showCancel && (
                      <Pressable onPress={() => handleCancel(item)} style={styles.cancelBtn}>
                        <Text style={styles.cancelBtnText}>{t('meeting.cancelBooking')}</Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              </View>
            );
          }}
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
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: rpx(16) },
  joinOnlineBtn: { paddingVertical: rpx(8), paddingHorizontal: rpx(16), backgroundColor: '#409eff', borderRadius: rpx(8) },
  joinOnlineBtnText: { fontSize: rpx(26), color: '#fff' },
  signInBtn: { paddingVertical: rpx(8), paddingHorizontal: rpx(16), backgroundColor: MEETING_TEAL, borderRadius: rpx(8) },
  signInBtnText: { fontSize: rpx(26), color: '#fff' },
  cancelBtn: { paddingVertical: rpx(8), paddingHorizontal: rpx(16) },
  cancelBtnText: { fontSize: rpx(26), color: '#fa5151' },
  empty: { padding: rpx(48), alignItems: 'center' },
  emptyText: { fontSize: rpx(28), color: Theme.textSecondary },
  footer: { padding: rpx(24), alignItems: 'center' },
});
