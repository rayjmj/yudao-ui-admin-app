/**
 * 会议室 — 合并预订与预约记录（与截图一致：日期条、图例、房间时间轴、立即预订）
 */
import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Alert,
  TouchableOpacity,
  FlatList,
  Modal,
  Dimensions,
  Platform,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useMeetingContextOptional } from '@/src/contexts/MeetingContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme, rpx } from '@/constants/theme';
import { getUserId } from '@/src/store/auth';
import { getMeetingRoomPage, type MeetingRoomVO } from '@/src/services/meeting/room';
import { listByRoom, type MeetingBookingByRoomVO } from '@/src/services/meeting/booking';
import { getMeetingToken } from '@/src/services/meeting/online';
import { OnlineMeetingContent } from './online-list';

const MEETING_TEAL = '#0d9488';
const TAB_ACTIVE_COLOR = '#409eff';  // Tab 选中与右上角按钮统一蓝色
const AVAILABLE_GRAY = '#e2e8f0';  // 可预约
const BOOKED_GRAY = '#909399';      // 已预订
const PENDING_ORANGE = '#e6a23c';   // 审核中
const DAY_START = 8 * 60;
const DAY_END = 23 * 60;
const DAY_MINUTES = DAY_END - DAY_START;

function getTodayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function timeToMinutes(s: string): number {
  if (!s) return 0;
  const d = new Date(s);
  return d.getHours() * 60 + d.getMinutes();
}

/** 格式化时间段显示 */
function formatTimeRange(startTime: string, endTime: string): string {
  const fmt = (s: string) => {
    const d = new Date(s);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  return `${fmt(startTime)} - ${fmt(endTime)}`;
}

/** 计算时间轴上的 left/width 百分比（基于 8:00–23:00） */
function segmentPercent(startTime: string, endTime: string): { left: number; width: number } {
  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);
  const leftMin = Math.max(DAY_START, start) - DAY_START;
  const rightMin = Math.min(DAY_END, end) - DAY_START;
  const widthMin = Math.max(0, rightMin - leftMin);
  return {
    left: (leftMin / DAY_MINUTES) * 100,
    width: (widthMin / DAY_MINUTES) * 100,
  };
}

export default function MeetingRoomListScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const meetingCtx = useMeetingContextOptional();
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<'room' | 'online'>('room');
  const [list, setList] = useState<MeetingRoomVO[]>([]);
  const [bookingsByRoom, setBookingsByRoom] = useState<Record<number, MeetingBookingByRoomVO[]>>({});
  const [selectedDate, setSelectedDate] = useState(() => getTodayStr());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [visibleDate, setVisibleDate] = useState(() => getTodayStr()); // 当前视口中心的日期，用于动态显示年月
  const [selectedBooking, setSelectedBooking] = useState<any>(null); // 选中的预约详情
  const [showDetailModal, setShowDetailModal] = useState(false); // 显示详情弹窗
  const flatListRef = useRef<FlatList>(null);
  const isInitialMount = useRef(true); // 标记是否首次加载

  const currentUserId = getUserId();
  const todayStr = getTodayStr();

  // 计算日期列宽度：让7天铺满屏幕
  const screenWidth = Dimensions.get('window').width;
  const monthPanelWidth = rpx(120); // 左侧月份面板宽度
  const horizontalPadding = rpx(24) * 2; // 左右padding各24
  const availableWidth = screenWidth - monthPanelWidth - horizontalPadding;
  const dateColumnWidth = availableWidth / 7; // 7天平分可用宽度

  const weekdays = useMemo(() => [
    t('meeting.weekday0'), t('meeting.weekday1'), t('meeting.weekday2'), t('meeting.weekday3'),
    t('meeting.weekday4'), t('meeting.weekday5'), t('meeting.weekday6'),
  ], [t]);

  // 生成完整的日期列表（前后各180天，可左右滑动）
  const allDates = useMemo(() => {
    const today = new Date();
    const dates: { date: Date; dateStr: string; day: number; weekday: string; isToday: boolean; isPast: boolean }[] = [];
    for (let i = -180; i <= 180; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() + i);
      const ds = getDateStr(d);
      dates.push({
        date: d,
        dateStr: ds,
        day: d.getDate(),
        weekday: weekdays[d.getDay()],
        isToday: ds === todayStr,
        isPast: ds < todayStr, // 判断是否是过去的日期
      });
    }
    return dates;
  }, [todayStr, weekdays]);

  // 找到选中日期的索引，用于滚动定位
  const selectedIndex = useMemo(() => {
    return allDates.findIndex((item) => item.dateStr === selectedDate);
  }, [allDates, selectedDate]);

  // 当选中日期改变时，滚动到对应位置并更新年月显示
  useEffect(() => {
    // 首次加载时跳过滚动（由 initialScrollIndex 处理）
    if (isInitialMount.current) {
      isInitialMount.current = false;
      setVisibleDate(selectedDate); // 只更新年月显示
      return;
    }

    if (selectedIndex >= 0 && flatListRef.current) {
      // 立即更新年月显示
      setVisibleDate(selectedDate);
      // 延迟滚动，确保组件已渲染
      setTimeout(() => {
        flatListRef.current?.scrollToIndex({
          index: selectedIndex,
          animated: true,
          viewPosition: 0.5, // 居中显示
        });
      }, 100);
    }
  }, [selectedIndex, selectedDate]);

  // 年月显示基于视口中心的日期（滑动时动态变化）
  const monthYear = useMemo(() => {
    const d = new Date(visibleDate);
    return {
      month: t('meeting.monthFormat', { m: d.getMonth() + 1 }),
      year: t('meeting.yearFormat', { y: d.getFullYear() }),
    };
  }, [visibleDate, t]);

  // 判断选中的日期是否是过去的日期
  const isPastDate = useMemo(() => {
    return selectedDate < todayStr;
  }, [selectedDate, todayStr]);

  const load = useCallback(async () => {
    try {
      // 使用与Web端相同的分页接口
      const res = await getMeetingRoomPage({ pageNo: 1, pageSize: 100 });
      
      // 获取会议室列表（与Web端处理一致）
      const rooms = res?.list ?? [];
      
      // 关键：过滤出开启状态的会议室（status 0=开启，1=禁用）
      const activeRooms = rooms.filter((r) => r.status === 0);
      
      setList(activeRooms);
      
      // 加载每个会议室的预订情况
      const map: Record<number, MeetingBookingByRoomVO[]> = {};
      await Promise.all(
        activeRooms.map(async (room) => {
          try {
            const bookings = await listByRoom({ roomId: room.id, date: selectedDate });
            // 兼容多种返回格式
            let bookingList: any[] = [];
            if (Array.isArray(bookings)) {
              bookingList = bookings;
            } else if (Array.isArray((bookings as any)?.data)) {
              bookingList = (bookings as any).data;
            } else if (Array.isArray((bookings as any)?.list)) {
              bookingList = (bookings as any).list;
            }
            map[room.id] = bookingList;
          } catch (err) {
            map[room.id] = [];
          }
        })
      );
      setBookingsByRoom(map);
    } catch (e: any) {
      Alert.alert(t('meeting.loadFailed'), e?.message || t('meeting.roomListFailed'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedDate, t]);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  const onSelectDate = (dateStr: string) => {
    setSelectedDate(dateStr);
  };

  // 监听可见项变化，更新年月显示
  const onViewableItemsChanged = useRef(({ viewableItems }: any) => {
    if (viewableItems.length > 0) {
      // 取中间的可见项作为当前视口中心日期
      const middleIndex = Math.floor(viewableItems.length / 2);
      const middleItem = viewableItems[middleIndex];
      if (middleItem?.item?.dateStr) {
        setVisibleDate(middleItem.item.dateStr);
      }
    }
  }).current;

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 50,
  }).current;

  const getSegments = (roomId: number) => {
    const bookings = bookingsByRoom[roomId] ?? [];
    const typeLabels: Record<string, string> = {
      mine: t('meeting.myBookingsLegend'),
      pending: t('meeting.pending'),
      booked: t('meeting.booked'),
    };

    return bookings
      .filter((b) => b.status !== 0)
      .map((b, idx) => {
        const { left, width } = segmentPercent(b.startTime, b.endTime);
        const isMine = currentUserId != null && b.bookerId === currentUserId;
        // status: 0=已取消, 1=已预约, 2=审核中, 3=已结束
        let type: 'mine' | 'pending' | 'booked' = 'booked';
        if (isMine) {
          type = 'mine';
        } else if (b.status === 2) {
          type = 'pending';
        }

        return {
          id: `b-${b.id}-${idx}`,
          left,
          width,
          type,
          title: b.title || t('meeting.bookingDefault'),
          timeText: formatTimeRange(b.startTime, b.endTime),
          typeLabel: typeLabels[type],
          bookerName: b.bookerName,
          bookingData: b,
        };
      })
      .filter((s) => s.width > 0);
  };

  const getSegmentColor = (type: 'mine' | 'pending' | 'booked') => {
    switch (type) {
      case 'mine':
        return MEETING_TEAL;
      case 'pending':
        return PENDING_ORANGE;
      case 'booked':
      default:
        return BOOKED_GRAY;
    }
  };

  // 点击时间段显示详情
  const handleSegmentPress = (segment: any) => {
    setSelectedBooking(segment);
    setShowDetailModal(true);
  };

  // 关闭详情弹窗
  const closeDetailModal = () => {
    setShowDetailModal(false);
    setSelectedBooking(null);
  };

  const renderDateItem = ({ item }: { item: typeof allDates[0] }) => {
    const isSelected = item.dateStr === selectedDate;
    const isPast = item.isPast;
    return (
      <Pressable
        onPress={() => onSelectDate(item.dateStr)}
        style={[styles.dateColumn, { width: dateColumnWidth }]}
      >
        <Text style={[
          styles.weekdayText, 
          isSelected && styles.weekdaySelected,
          isPast && !isSelected && styles.weekdayPast
        ]}>
          {item.weekday}
        </Text>
        <View style={[styles.dayCell, isSelected && styles.dayCellSelected]}>
          <Text style={[
            styles.dayNum, 
            isSelected && styles.dayNumSelected,
            isPast && !isSelected && styles.dayNumPast
          ]}>
            {item.day}
          </Text>
        </View>
      </Pressable>
    );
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
          <Text style={styles.headerTitle}>{t('meeting.title')}</Text>
          <TouchableOpacity
            onPress={() =>
              activeTab === 'room'
                ? router.push('/meeting/my')
                : router.push('/meeting/online-create' as any)
            }
            activeOpacity={0.5}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            style={styles.rightBtn}
          >
            <Text style={[styles.rightText, { color: TAB_ACTIVE_COLOR }]}>
              {activeTab === 'room' ? t('meeting.myBookings') : t('im.createMeeting')}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Tab 栏：会议室 / 在线会议 */}
        <View style={styles.tabBar}>
          <Pressable
            style={styles.tab}
            onPress={() => setActiveTab('room')}
          >
            <Text style={[styles.tabText, activeTab === 'room' && styles.tabTextActive]}>
              {t('meeting.roomTab')}
            </Text>
            {activeTab === 'room' && <View style={styles.tabIndicator} />}
          </Pressable>
          <Pressable
            style={styles.tab}
            onPress={() => setActiveTab('online')}
          >
            <Text style={[styles.tabText, activeTab === 'online' && styles.tabTextActive]}>
              {t('im.onlineMeetingTab')}
            </Text>
            {activeTab === 'online' && <View style={styles.tabIndicator} />}
          </Pressable>
        </View>
      </View>

      {activeTab === 'online' && <OnlineMeetingContent />}

      {activeTab === 'room' && (<>
      {/* 日历组件 - 左右分栏布局 + 左右滑动 */}
      <View style={styles.calendarSection}>
        {/* 左侧：月份年份（固定） */}
        <View style={styles.monthYearPanel}>
          <Text style={styles.monthTextLarge}>{monthYear.month}</Text>
          <Text style={styles.yearTextLarge}>{monthYear.year}</Text>
        </View>
        
        {/* 右侧：可左右滑动的日期选择器 */}
        <View style={styles.dateScrollArea}>
          <FlatList
            ref={flatListRef}
            data={allDates}
            horizontal
            showsHorizontalScrollIndicator={false}
            keyExtractor={(item) => item.dateStr}
            renderItem={renderDateItem}
            getItemLayout={(data, index) => ({
              length: dateColumnWidth,
              offset: dateColumnWidth * index,
              index,
            })}
            initialScrollIndex={selectedIndex >= 0 ? Math.floor(selectedIndex / 7) * 7 : Math.floor(180 / 7) * 7}
            contentContainerStyle={styles.dateScrollContent}
            snapToInterval={dateColumnWidth * 7}
            pagingEnabled={false}
            snapToAlignment="start"
            decelerationRate="fast"
            onViewableItemsChanged={onViewableItemsChanged}
            viewabilityConfig={viewabilityConfig}
            onScrollToIndexFailed={(info) => {
              // 如果滚动失败，延迟重试
              setTimeout(() => {
                flatListRef.current?.scrollToIndex({
                  index: info.index,
                  animated: false,
                });
              }, 100);
            }}
          />
        </View>
      </View>

      {/* 预订状态图例 - 与Web端保持一致（4个状态） */}
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: AVAILABLE_GRAY }]} />
          <Text style={styles.legendText}>{t('meeting.available')}</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: BOOKED_GRAY }]} />
          <Text style={styles.legendText}>{t('meeting.booked')}</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: PENDING_ORANGE }]} />
          <Text style={styles.legendText}>{t('meeting.pending')}</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: MEETING_TEAL }]} />
          <Text style={styles.legendText}>{t('meeting.myBookingsLegend')}</Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={MEETING_TEAL} />
        </View>
      ) : (
        <ScrollView
          style={styles.body}
          contentContainerStyle={styles.bodyContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {list.map((room) => {
            const segments = getSegments(room.id);
            return (
              <View key={room.id} style={styles.roomCard}>
                <View style={styles.roomRow}>
                  <View style={styles.roomNameWrapper}>
                    <Text style={styles.roomName}>{room.name}</Text>
                    {room.needApproval && (
                      <View style={styles.approvalTag}>
                        <Text style={styles.approvalTagText}>{t('meeting.approvalTag')}</Text>
                      </View>
                    )}
                    <View style={room.status === 0 ? styles.statusTagEnabled : styles.statusTagDisabled}>
                      <Text style={room.status === 0 ? styles.statusTagTextEnabled : styles.statusTagTextDisabled}>
                        {room.status === 0 ? t('meeting.statusOn') : t('meeting.statusOff')}
                      </Text>
                    </View>
                  </View>
                  {!isPastDate && (
                    <Pressable
                      onPress={() => router.push(`/meeting/book/${room.id}` as any)}
                      style={styles.bookBtn}
                    >
                      <Text style={styles.bookBtnText}>{t('meeting.bookNow')}</Text>
                    </Pressable>
                  )}
                </View>
                {room.capacity != null && (
                  <Text style={styles.capacity}>{t('meeting.capacity', { n: room.capacity })}</Text>
                )}
                <View style={styles.timelineWrap}>
                  <View style={styles.timelineBar}>
                    {segments.map((seg, idx) => (
                      <TouchableOpacity
                        key={seg.id || idx}
                        activeOpacity={0.7}
                        onPress={() => handleSegmentPress(seg)}
                        style={[
                          styles.timelineSeg,
                          {
                            left: `${seg.left}%`,
                            width: `${seg.width}%`,
                            backgroundColor: getSegmentColor(seg.type),
                          },
                        ]}
                      />
                    ))}
                  </View>
                  <View style={styles.timelineLabels}>
                    <Text style={styles.timelineLabel}>8:00</Text>
                    <Text style={styles.timelineLabel}>13:00</Text>
                    <Text style={styles.timelineLabel}>18:00</Text>
                    <Text style={styles.timelineLabel}>23:00</Text>
                  </View>
                </View>
              </View>
            );
          })}
          {list.length === 0 && (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>{t('meeting.noRooms')}</Text>
            </View>
          )}
        </ScrollView>
      )}

      {/* 预约详情弹窗 */}
      <Modal
        visible={showDetailModal}
        transparent
        animationType="fade"
        onRequestClose={closeDetailModal}
      >
        <TouchableOpacity 
          style={styles.modalOverlay} 
          activeOpacity={1} 
          onPress={closeDetailModal}
        >
          <View style={styles.modalContent} onStartShouldSetResponder={() => true}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t('meeting.detailTitle')}</Text>
              <TouchableOpacity onPress={closeDetailModal} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Text style={styles.modalCloseBtn}>✕</Text>
              </TouchableOpacity>
            </View>
            {selectedBooking && (
              <View style={styles.modalBody}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>{t('meeting.subjectDetail')}</Text>
                  <Text style={styles.detailValue}>{selectedBooking.title || t('meeting.noTitle')}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>{t('meeting.timeDetail')}</Text>
                  <Text style={styles.detailValue}>{selectedBooking.timeText}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>{t('meeting.statusDetail')}</Text>
                  <View style={[styles.statusBadge, { backgroundColor: getSegmentColor(selectedBooking.type) }]}>
                    <Text style={styles.statusText}>{selectedBooking.typeLabel}</Text>
                  </View>
                </View>
                {selectedBooking.bookerName && (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>{t('meeting.bookerDetail')}</Text>
                    <Text style={styles.detailValue}>{selectedBooking.bookerName}</Text>
                  </View>
                )}
                {selectedBooking.bookingData?.remark && (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>{t('meeting.remarkDetail')}</Text>
                    <Text style={styles.detailValue}>{selectedBooking.bookingData.remark}</Text>
                  </View>
                )}
                {selectedBooking.bookingData?.meetingId && (
                  <TouchableOpacity
                    style={styles.joinOnlineBtn}
                    onPress={async () => {
                      const mid = selectedBooking.bookingData.meetingId;
                      if (!mid) return;
                      closeDetailModal();
                      try {
                        const resp = await getMeetingToken(mid);
                        const params = {
                          type: 'meeting' as const,
                          meetingId: String(mid),
                          roomName: resp.roomName,
                          token: resp.token,
                          serverUrl: resp.serverUrl,
                          mode: 'video' as const,
                          title: selectedBooking.title || '',
                        };
                        meetingCtx?.startMeeting(params);
                      } catch (e) {
                        Alert.alert(t('common.tip'), e instanceof Error ? e.message : t('im.meetingStartFailed'));
                      }
                    }}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.joinOnlineBtnText}>{t('meeting.joinOnlineMeeting')}</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
            <TouchableOpacity 
              style={styles.modalCloseButton} 
              onPress={closeDetailModal}
            >
              <Text style={styles.modalCloseButtonText}>{t('meeting.close')}</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
      </>)}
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
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  backBtn: {
    width: 32,
    alignItems: 'flex-start',
    justifyContent: 'center',
    zIndex: 1,
  },
  backArrow: {
    fontSize: 32,
    lineHeight: 34,
    color: Theme.textPrimary,
    fontWeight: '300',
  },
  headerTitle: {
    position: 'absolute',
    left: 0,
    right: 0,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '600',
    color: Theme.textPrimary,
  },
  rightBtn: {
    paddingHorizontal: 8,
    justifyContent: 'center',
    zIndex: 1,
  },
  rightText: {
    fontSize: 14,
  },
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingTop: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e5e5e5',
  },
  tab: {
    paddingVertical: 12,
    paddingHorizontal: 4,
    marginRight: 28,
    alignItems: 'center',
    position: 'relative',
  },
  tabText: {
    fontSize: 15,
    color: '#909399',
  },
  tabTextActive: {
    color: TAB_ACTIVE_COLOR,
  },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: TAB_ACTIVE_COLOR,
    borderRadius: 1,
  },
  
  // 日历组件 - 左右分栏布局
  calendarSection: {
    flexDirection: 'row',
    backgroundColor: '#f8fafc',
    paddingVertical: rpx(16),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  
  // 左侧：月份年份固定面板
  monthYearPanel: {
    width: rpx(120), // 增加宽度，防止"2026年"折行
    paddingLeft: rpx(32), // 增加左边距，避免文字太靠左
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  monthTextLarge: {
    fontSize: rpx(36),
    fontWeight: '600',
    color: MEETING_TEAL,
    lineHeight: rpx(42),
  },
  yearTextLarge: {
    fontSize: rpx(24),
    color: '#64748b',
    marginTop: rpx(4),
    flexShrink: 0, // 防止文字压缩
    minWidth: rpx(80), // 确保足够宽度显示"2026年"
  },
  
  // 右侧：可滑动的日期区域
  dateScrollArea: {
    flex: 1,
  },
  dateScrollContent: {
    paddingHorizontal: rpx(24), // 与会议室组件的padding保持一致
  },
  dateColumn: {
    // width: 动态计算，由内联样式提供
    alignItems: 'center',
    paddingVertical: rpx(8),
  },
  weekdayText: {
    fontSize: rpx(24),
    color: '#64748b',
    marginBottom: rpx(8),
    textAlign: 'center',
  },
  weekdaySelected: {
    color: MEETING_TEAL,
    fontWeight: '600',
  },
  weekdayPast: {
    color: '#cbd5e1', // 过去日期的星期显示为浅灰色
  },
  dayCell: {
    width: rpx(48),
    height: rpx(48),
    borderRadius: rpx(24),
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  dayCellSelected: {
    backgroundColor: MEETING_TEAL,
  },
  dayNum: {
    fontSize: rpx(30),
    color: '#334155',
  },
  dayNumSelected: {
    color: Theme.bgWhite,
    fontWeight: '600',
  },
  dayNumPast: {
    color: '#cbd5e1', // 过去日期的数字显示为浅灰色
  },
  
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: rpx(24),
    paddingVertical: rpx(12),
    backgroundColor: Theme.bgWhite,
    gap: rpx(16),
    flexWrap: 'wrap',
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: rpx(6) },
  legendDot: { width: rpx(20), height: rpx(20), borderRadius: rpx(4) },
  legendText: { fontSize: rpx(22), color: Theme.textSecondary },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  body: { flex: 1 },
  bodyContent: { padding: rpx(24), paddingBottom: rpx(40) },
  roomCard: {
    backgroundColor: Theme.bgWhite,
    padding: rpx(24),
    borderRadius: rpx(12),
    marginBottom: rpx(16),
  },
  roomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: rpx(8),
  },
  roomNameWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rpx(8),
  },
  roomName: { fontSize: rpx(32), fontWeight: '600', color: Theme.textPrimary },
  approvalTag: {
    backgroundColor: '#fef3e6',
    paddingHorizontal: rpx(12),
    paddingVertical: rpx(4),
    borderRadius: rpx(4),
    borderWidth: 1,
    borderColor: '#f5dbb8',
  },
  approvalTagText: {
    fontSize: rpx(22),
    color: '#d97706',
    fontWeight: '500',
  },
  // 状态标签 - 开启
  statusTagEnabled: {
    backgroundColor: '#e6f4ff',
    paddingHorizontal: rpx(12),
    paddingVertical: rpx(4),
    borderRadius: rpx(4),
    borderWidth: 1,
    borderColor: '#91caff',
  },
  statusTagTextEnabled: {
    fontSize: rpx(22),
    color: '#0958d9',
    fontWeight: '500',
  },
  // 状态标签 - 关闭
  statusTagDisabled: {
    backgroundColor: '#f5f5f5',
    paddingHorizontal: rpx(12),
    paddingVertical: rpx(4),
    borderRadius: rpx(4),
    borderWidth: 1,
    borderColor: '#d9d9d9',
  },
  statusTagTextDisabled: {
    fontSize: rpx(22),
    color: '#8c8c8c',
    fontWeight: '500',
  },
  bookBtn: { paddingVertical: rpx(4), paddingHorizontal: rpx(8) },
  bookBtnText: { fontSize: rpx(28), color: MEETING_TEAL, fontWeight: '500' },
  capacity: { fontSize: rpx(24), color: Theme.textSecondary, marginBottom: rpx(12) },
  timelineWrap: { marginTop: rpx(4) },
  timelineBar: {
    height: rpx(24),
    backgroundColor: AVAILABLE_GRAY,  // 背景色表示"可预约"
    borderRadius: rpx(4),
    overflow: 'hidden',
    position: 'relative',
  },
  timelineSeg: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderRadius: rpx(4),
  },
  timelineLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: rpx(4),
    paddingHorizontal: 2,
  },
  timelineLabel: { fontSize: rpx(20), color: Theme.textSecondary },
  empty: { padding: rpx(48), alignItems: 'center' },
  emptyText: { fontSize: rpx(28), color: Theme.textSecondary },
  
  // Modal 样式
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: rpx(32),
  },
  modalContent: {
    backgroundColor: Theme.bgWhite,
    borderRadius: rpx(16),
    width: '100%',
    maxWidth: rpx(500),
    padding: rpx(24),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 5,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: rpx(20),
    paddingBottom: rpx(16),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  modalTitle: {
    fontSize: rpx(32),
    fontWeight: '600',
    color: Theme.textPrimary,
  },
  modalCloseBtn: {
    fontSize: rpx(36),
    color: Theme.textSecondary,
    lineHeight: rpx(36),
  },
  modalBody: {
    marginBottom: rpx(20),
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: rpx(12),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#f0f0f0',
  },
  detailLabel: {
    fontSize: rpx(28),
    color: Theme.textSecondary,
    fontWeight: '500',
  },
  detailValue: {
    fontSize: rpx(28),
    color: Theme.textPrimary,
    flex: 1,
    textAlign: 'right',
    marginLeft: rpx(16),
  },
  statusBadge: {
    paddingHorizontal: rpx(12),
    paddingVertical: rpx(4),
    borderRadius: rpx(4),
  },
  statusText: {
    fontSize: rpx(24),
    color: Theme.bgWhite,
    fontWeight: '500',
  },
  joinOnlineBtn: {
    backgroundColor: TAB_ACTIVE_COLOR,
    borderRadius: rpx(8),
    paddingVertical: rpx(12),
    alignItems: 'center',
    marginTop: rpx(16),
  },
  joinOnlineBtnText: {
    fontSize: rpx(28),
    color: Theme.bgWhite,
    fontWeight: '600',
  },
  modalCloseButton: {
    backgroundColor: MEETING_TEAL,
    borderRadius: rpx(8),
    paddingVertical: rpx(12),
    alignItems: 'center',
  },
  modalCloseButtonText: {
    fontSize: rpx(28),
    color: Theme.bgWhite,
    fontWeight: '600',
  },
});
