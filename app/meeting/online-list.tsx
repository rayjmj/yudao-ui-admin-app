/**
 * 在线会议列表 — 商业级卡片展示，支持 useFocusEffect 自动刷新
 * 含与会议室一致的日历筛选组件
 */
import React, { useCallback, useEffect, useState, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  ActivityIndicator,
  RefreshControl,
  TouchableOpacity,
  useWindowDimensions,
  Modal,
  Dimensions,
  TextInput,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconFA } from '@/src/platform/IconFA';
import { IconIon } from '@/src/platform/IconIon';
import { Theme, rpx } from '@/constants/theme';
import { getMyMeetings, getMeetingsByConversationRid, type MeetingResp } from '@/src/services/meeting/online';

/** 与会议室 Tab 一致的日历主题色 */
const CALENDAR_TEAL = '#0d9488';

function getTodayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const STATUS_FILTERS = ['ALL', 'SCHEDULED', 'ONGOING', 'ENDED', 'CANCELLED'] as const;

/** 与信息页一致的筛选样式常量 */
const SELECTED_BG = '#ecf5ff';
const SELECTED_COLOR = '#409eff';
const TRIGGER_TEXT_COLOR = '#909399';

const FILTER_OPTIONS: { key: string; icon: string }[] = [
  { key: 'ALL', icon: 'list' },
  { key: 'SCHEDULED', icon: 'calendar' },
  { key: 'ONGOING', icon: 'play-circle-o' },
  { key: 'ENDED', icon: 'check-circle-o' },
  { key: 'CANCELLED', icon: 'times-circle-o' },
];

const STATUS_COLORS: Record<string, string> = {
  SCHEDULED: '#3498db',
  ONGOING: '#27ae60',
  ENDED: '#95a5a6',
  CANCELLED: '#e74c3c',
};

const STATUS_BG: Record<string, string> = {
  SCHEDULED: '#ebf5fb',
  ONGOING: '#eafaf1',
  ENDED: '#f4f4f4',
  CANCELLED: '#fdedec',
};

/**
 * Embeddable content component (filter bar + meeting list + empty state).
 * Used both in the standalone screen and embedded inside the meeting index tab.
 */
function getDropdownWidth(screenWidth: number) {
  const base = rpx(280);
  const maxByScreen = Math.min(screenWidth * 0.44, 260);
  return Math.round(Math.min(base, Math.max(160, maxByScreen)));
}

export function OnlineMeetingContent() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ conversationRid?: string }>();
  const conversationRid = params.conversationRid ?? '';
  const { width: screenWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [meetings, setMeetings] = useState<MeetingResp[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<string>('ALL');
  const [filterDropdownVisible, setFilterDropdownVisible] = useState(false);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [searchExpanded, setSearchExpanded] = useState(false);
  const [dropdownTop, setDropdownTop] = useState(0);
  const filterRowRef = useRef<View>(null);
  const [selectedDate, setSelectedDate] = useState(() => getTodayStr());
  const [visibleDate, setVisibleDate] = useState(() => getTodayStr());
  const isFirstLoad = useRef(true);
  const dateFlatListRef = useRef<FlatList>(null);
  const isDateListInitialMount = useRef(true);

  const todayStr = getTodayStr();

  // 日历：计算日期列宽度（与会议室一致）
  const monthPanelWidth = rpx(120);
  const horizontalPadding = rpx(24) * 2;
  const availableWidth = Dimensions.get('window').width - monthPanelWidth - horizontalPadding;
  const dateColumnWidth = availableWidth / 7;

  const weekdays = useMemo(() => [
    t('meeting.weekday0'), t('meeting.weekday1'), t('meeting.weekday2'), t('meeting.weekday3'),
    t('meeting.weekday4'), t('meeting.weekday5'), t('meeting.weekday6'),
  ], [t]);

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
        isPast: ds < todayStr,
      });
    }
    return dates;
  }, [todayStr, weekdays]);

  const selectedDateIndex = useMemo(() => allDates.findIndex((item) => item.dateStr === selectedDate), [allDates, selectedDate]);

  useEffect(() => {
    if (isDateListInitialMount.current) {
      isDateListInitialMount.current = false;
      setVisibleDate(selectedDate);
      return;
    }
    if (selectedDateIndex >= 0 && dateFlatListRef.current) {
      setVisibleDate(selectedDate);
      setTimeout(() => {
        dateFlatListRef.current?.scrollToIndex({
          index: selectedDateIndex,
          animated: true,
          viewPosition: 0.5,
        });
      }, 100);
    }
  }, [selectedDateIndex, selectedDate]);

  const monthYear = useMemo(() => {
    const d = new Date(visibleDate);
    return {
      month: t('meeting.monthFormat', { m: d.getMonth() + 1 }),
      year: t('meeting.yearFormat', { y: d.getFullYear() }),
    };
  }, [visibleDate, t]);

  const onViewableItemsChanged = useRef(({ viewableItems }: any) => {
    if (viewableItems.length > 0) {
      const middleIndex = Math.floor(viewableItems.length / 2);
      const middleItem = viewableItems[middleIndex];
      if (middleItem?.item?.dateStr) {
        setVisibleDate(middleItem.item.dateStr);
      }
    }
  }).current;

  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 50 }).current;

  const fetchMeetings = useCallback(async () => {
    try {
      let data: MeetingResp[];
      if (conversationRid) {
        data = await getMeetingsByConversationRid(conversationRid);
      } else {
        const status = filter === 'ALL' ? undefined : filter;
        const from = `${selectedDate}T00:00:00`;
        const to = `${selectedDate}T23:59:59.999`;
        data = await getMyMeetings({ status, from, to });
      }
      let list = data ?? [];
      if (conversationRid && (filter !== 'ALL' || selectedDate)) {
        const dayStart = `${selectedDate}T00:00:00`;
        const dayEnd = `${selectedDate}T23:59:59.999`;
        list = list.filter((m) => {
          const st = m.startTime || '';
          if (filter !== 'ALL' && m.status !== filter) return false;
          if (selectedDate && (st < dayStart || st > dayEnd)) return false;
          return true;
        });
      }
      setMeetings(list);
    } catch {
      setMeetings([]);
    }
  }, [filter, selectedDate, conversationRid]);

  useEffect(() => {
    setLoading(true);
    fetchMeetings().finally(() => {
      setLoading(false);
      isFirstLoad.current = false;
    });
  }, [fetchMeetings]);

  useFocusEffect(
    useCallback(() => {
      if (!isFirstLoad.current) {
        fetchMeetings();
      }
    }, [fetchMeetings])
  );

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchMeetings();
    setRefreshing(false);
  }, [fetchMeetings]);

  const filteredMeetings = useMemo(() => {
    if (!searchKeyword.trim()) return meetings;
    const kw = searchKeyword.trim().toLowerCase();
    return meetings.filter((m) => {
      const title = (m.title ?? '').toLowerCase();
      const desc = (m.description ?? '').toLowerCase();
      return title.includes(kw) || desc.includes(kw);
    });
  }, [meetings, searchKeyword]);

  const formatDateTime = (iso: string) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    const pad = (n: number) => String(n).padStart(2, '0');
    const now = new Date();
    const isThisYear = d.getFullYear() === now.getFullYear();
    const dateStr = isThisYear
      ? `${pad(d.getMonth() + 1)}/${pad(d.getDate())}`
      : `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`;
    return `${dateStr} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const formatTimeOnly = (iso: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  const isSameDay = (a: string, b: string) => {
    if (!a || !b) return false;
    const da = new Date(a);
    const db = new Date(b);
    return da.getFullYear() === db.getFullYear() &&
      da.getMonth() === db.getMonth() &&
      da.getDate() === db.getDate();
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'SCHEDULED': return t('im.meetingStatusScheduled');
      case 'ONGOING': return t('im.meetingStatusOngoing');
      case 'ENDED': return t('im.meetingStatusEnded');
      case 'CANCELLED': return t('im.meetingStatusCancelled');
      default: return status;
    }
  };

  const getFilterLabel = (f: string) => {
    if (f === 'ALL') return t('message.filterAll');
    return getStatusLabel(f);
  };

  const renderItem = ({ item }: { item: MeetingResp }) => {
    const timeDisplay = item.startTime && item.endTime
      ? isSameDay(item.startTime, item.endTime)
        ? `${formatDateTime(item.startTime)} – ${formatTimeOnly(item.endTime)}`
        : `${formatDateTime(item.startTime)} – ${formatDateTime(item.endTime)}`
      : item.startTime
        ? formatDateTime(item.startTime)
        : '—';

    const participantCount = item.participants?.length ?? 0;

    return (
      <Pressable
        style={cs.card}
        onPress={() => router.push({ pathname: '/meeting/online-detail', params: { id: String(item.id) } })}
      >
        <View style={cs.cardTop}>
          <View style={cs.cardTitleWrap}>
            <Text style={cs.cardTitle} numberOfLines={1}>{item.title}</Text>
            {item.description ? (
              <Text style={cs.cardDesc} numberOfLines={1}>{item.description}</Text>
            ) : null}
          </View>
          {item.status === 'ONGOING' ? (
            <View style={cs.liveBadge}>
              <View style={cs.liveDot} />
              <Text style={cs.liveText}>{getStatusLabel('ONGOING')}</Text>
            </View>
          ) : (
            <View style={[cs.statusBadge, { backgroundColor: STATUS_BG[item.status] || '#f4f4f4' }]}>
              <View style={[cs.statusDot, { backgroundColor: STATUS_COLORS[item.status] || '#999' }]} />
              <Text style={[cs.statusText, { color: STATUS_COLORS[item.status] || '#999' }]}>
                {getStatusLabel(item.status)}
              </Text>
            </View>
          )}
        </View>

        <View style={cs.cardBottom}>
          <View style={cs.cardInfoRow}>
            <IconIon name="time-outline" size={14} color={Theme.textSecondary} />
            <Text style={cs.cardTimeText}>{timeDisplay}</Text>
          </View>
          {participantCount > 0 && (
            <View style={cs.cardInfoRow}>
              <IconIon name="people-outline" size={14} color={Theme.textSecondary} />
              <Text style={cs.cardTimeText}>{participantCount}</Text>
            </View>
          )}
        </View>
      </Pressable>
    );
  };

  const currentLabel = getFilterLabel(filter);
  const filterIcon = FILTER_OPTIONS.find((o) => o.key === filter)?.icon ?? 'list';
  const dropdownWidth = getDropdownWidth(screenWidth);

  const renderDateItem = ({ item }: { item: (typeof allDates)[0] }) => {
    const isSelected = item.dateStr === selectedDate;
    const isPast = item.isPast;
    return (
      <Pressable
        onPress={() => setSelectedDate(item.dateStr)}
        style={[cs.dateColumn, { width: dateColumnWidth }]}
      >
        <Text style={[
          cs.weekdayText,
          isSelected && cs.weekdaySelected,
          isPast && !isSelected && cs.weekdayPast,
        ]}>
          {item.weekday}
        </Text>
        <View style={[cs.dayCell, isSelected && cs.dayCellSelected]}>
          <Text style={[
            cs.dayNum,
            isSelected && cs.dayNumSelected,
            isPast && !isSelected && cs.dayNumPast,
          ]}>
            {item.day}
          </Text>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={cs.wrapper}>
      {/* 日历筛选组件 — 与会议室 Tab 一致 */}
      <View style={cs.calendarSection}>
        <View style={cs.monthYearPanel}>
          <Text style={cs.monthTextLarge}>{monthYear.month}</Text>
          <Text style={cs.yearTextLarge}>{monthYear.year}</Text>
        </View>
        <View style={cs.dateScrollArea}>
          <FlatList
            ref={dateFlatListRef}
            data={allDates}
            horizontal
            showsHorizontalScrollIndicator={false}
            keyExtractor={(item) => item.dateStr}
            renderItem={renderDateItem}
            getItemLayout={(_, index) => ({
              length: dateColumnWidth,
              offset: dateColumnWidth * index,
              index,
            })}
            initialScrollIndex={selectedDateIndex >= 0 ? Math.floor(selectedDateIndex / 7) * 7 : Math.floor(180 / 7) * 7}
            contentContainerStyle={cs.dateScrollContent}
            snapToInterval={dateColumnWidth * 7}
            snapToAlignment="start"
            decelerationRate="fast"
            onViewableItemsChanged={onViewableItemsChanged}
            viewabilityConfig={viewabilityConfig}
            onScrollToIndexFailed={(info) => {
              setTimeout(() => {
                dateFlatListRef.current?.scrollToIndex({ index: info.index, animated: false });
              }, 100);
            }}
          />
        </View>
      </View>

      {/* Filter dropdown + 搜索图标 — 默认只显示放大镜，点击展开搜索框 */}
      <View ref={filterRowRef} style={cs.filterRow}>
        <Pressable
          style={cs.filterCapsule}
          onPress={() => {
            filterRowRef.current?.measureInWindow((_x, y, _w, h) => {
              setDropdownTop(y + h);
              setFilterDropdownVisible(true);
            });
          }}
        >
          <IconFA
            name={filterIcon}
            size={15}
            color={filter === 'ALL' ? TRIGGER_TEXT_COLOR : SELECTED_COLOR}
            style={cs.capsuleIcon}
          />
          <Text style={[cs.filterTextTrigger, filter !== 'ALL' && cs.filterTextTriggerActive]}>
            {currentLabel}
          </Text>
          <IconFA
            name="angle-down"
            size={12}
            color={filter === 'ALL' ? TRIGGER_TEXT_COLOR : SELECTED_COLOR}
            style={cs.filterArrow}
          />
        </Pressable>
        <Pressable
          style={[cs.searchIconBtn, searchExpanded && cs.searchIconBtnActive]}
          onPress={() => setSearchExpanded(!searchExpanded)}
        >
          <IconIon name="search" size={20} color={searchExpanded ? SELECTED_COLOR : TRIGGER_TEXT_COLOR} />
        </Pressable>
      </View>

      {/* 搜索框 — 点击放大镜后展开 */}
      {searchExpanded && (
        <View style={cs.searchRow}>
          <View style={cs.searchInputWrap}>
            <TextInput
              style={cs.searchInput}
              placeholder={t('meeting.searchPlaceholder')}
              placeholderTextColor={Theme.textSecondary}
              value={searchKeyword}
              onChangeText={setSearchKeyword}
              returnKeyType="search"
              autoFocus
            />
          </View>
          <Pressable
            style={cs.searchCloseBtn}
            onPress={() => { setSearchExpanded(false); setSearchKeyword(''); }}
          >
            <Text style={cs.searchCloseText}>{t('common.close')}</Text>
          </Pressable>
        </View>
      )}

      <Modal
        visible={filterDropdownVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setFilterDropdownVisible(false)}
      >
        <View style={[cs.dropdownOverlay, { paddingTop: dropdownTop || insets.top + 228 }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setFilterDropdownVisible(false)} />
          <View style={[cs.dropdown, { width: dropdownWidth, alignSelf: 'flex-start' }]}>
            {FILTER_OPTIONS.map((opt, idx) => {
              const isActive = filter === opt.key;
              const iconColor = isActive ? SELECTED_COLOR : '#333';
              return (
                <Pressable
                  key={opt.key}
                  style={[
                    cs.dropdownItem,
                    isActive && cs.dropdownItemActive,
                    idx < FILTER_OPTIONS.length - 1 && cs.dropdownItemBorder,
                  ]}
                  onPress={() => {
                    setFilter(opt.key);
                    setFilterDropdownVisible(false);
                  }}
                >
                  <View style={cs.dropdownItemLeft}>
                    <IconFA name={opt.icon} size={16} color={iconColor} style={cs.dropdownItemIcon} />
                    <Text style={[cs.dropdownItemText, isActive && cs.dropdownItemTextActive]}>
                      {getFilterLabel(opt.key)}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>

      {loading ? (
        <View style={cs.center}><ActivityIndicator size="large" color={Theme.primary} /></View>
      ) : (
        <FlatList
          data={filteredMeetings}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={cs.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
          ListEmptyComponent={
            <View style={cs.emptyWrap}>
              <IconIon name="videocam-off-outline" size={48} color="#ccc" />
              <Text style={cs.emptyText}>
                {searchKeyword.trim() ? t('meeting.noSearchResults') : t('im.noMeetings')}
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const cs = StyleSheet.create({
  wrapper: { flex: 1 },
  // 日历组件 — 与会议室 Tab 一致
  calendarSection: {
    flexDirection: 'row',
    backgroundColor: '#f8fafc',
    paddingVertical: rpx(16),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  monthYearPanel: {
    width: rpx(120),
    paddingLeft: rpx(32),
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  monthTextLarge: {
    fontSize: rpx(36),
    fontWeight: '600',
    color: CALENDAR_TEAL,
    lineHeight: rpx(42),
  },
  yearTextLarge: {
    fontSize: rpx(24),
    color: '#64748b',
    marginTop: rpx(4),
    flexShrink: 0,
    minWidth: rpx(80),
  },
  dateScrollArea: { flex: 1 },
  dateScrollContent: { paddingHorizontal: rpx(24) },
  dateColumn: {
    alignItems: 'center',
    paddingVertical: rpx(8),
  },
  weekdayText: {
    fontSize: rpx(24),
    color: '#64748b',
    marginBottom: rpx(8),
    textAlign: 'center',
  },
  weekdaySelected: { color: CALENDAR_TEAL, fontWeight: '600' },
  weekdayPast: { color: '#cbd5e1' },
  dayCell: {
    width: rpx(48),
    height: rpx(48),
    borderRadius: rpx(24),
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  dayCellSelected: { backgroundColor: CALENDAR_TEAL },
  dayNum: { fontSize: rpx(30), color: '#334155' },
  dayNumSelected: { color: Theme.bgWhite, fontWeight: '600' },
  dayNumPast: { color: '#cbd5e1' },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: rpx(24),
    paddingVertical: rpx(4),
    minHeight: 36,
    backgroundColor: Theme.bgWhite,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e8e9eb',
  },
  filterCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rpx(4),
    paddingHorizontal: rpx(18),
    minHeight: 28,
  },
  capsuleIcon: { marginRight: rpx(8) },
  filterTextTrigger: { fontSize: 12, color: TRIGGER_TEXT_COLOR, fontWeight: '500' },
  filterTextTriggerActive: { color: SELECTED_COLOR },
  filterArrow: { marginLeft: rpx(4) },
  searchIconBtn: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: -rpx(8),
  },
  searchIconBtnActive: {},
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: rpx(24),
    paddingVertical: rpx(8),
    backgroundColor: Theme.bgWhite,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e8e9eb',
    gap: rpx(10),
  },
  searchInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f2f5',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e8e9eb',
    paddingHorizontal: rpx(12),
    minHeight: 36,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: Theme.textPrimary,
    paddingVertical: rpx(6),
  },
  searchCloseBtn: {
    paddingVertical: rpx(8),
    paddingHorizontal: rpx(12),
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchCloseText: { fontSize: 14, color: SELECTED_COLOR },
  dropdownOverlay: {
    flex: 1,
    backgroundColor: 'transparent',
    justifyContent: 'flex-start',
    paddingHorizontal: rpx(24),
  },
  dropdown: {
    backgroundColor: Theme.bgWhite,
    borderRadius: 8,
    paddingVertical: rpx(10),
    paddingHorizontal: 0,
    borderWidth: 1,
    borderColor: '#ebeef5',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 8,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: rpx(18),
    paddingHorizontal: rpx(24),
    backgroundColor: 'transparent',
    borderRadius: 0,
    marginHorizontal: rpx(10),
  },
  dropdownItemBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e8e8e8',
  },
  dropdownItemActive: { backgroundColor: SELECTED_BG },
  dropdownItemLeft: { flexDirection: 'row', alignItems: 'center' },
  dropdownItemIcon: { marginRight: rpx(14) },
  dropdownItemText: { fontSize: 14, color: Theme.textPrimary },
  dropdownItemTextActive: { color: SELECTED_COLOR, fontWeight: '500' },
  listContent: { padding: rpx(24), gap: rpx(16), paddingBottom: rpx(120) },
  card: {
    backgroundColor: Theme.bgWhite,
    borderRadius: rpx(16),
    padding: rpx(28),
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 2,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: rpx(16),
    marginBottom: rpx(16),
  },
  cardTitleWrap: { flex: 1 },
  cardTitle: { fontSize: rpx(30), fontWeight: '600', color: Theme.textPrimary },
  cardDesc: { fontSize: rpx(24), color: Theme.textSecondary, marginTop: rpx(6) },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rpx(8),
    paddingHorizontal: rpx(14),
    paddingVertical: rpx(6),
    borderRadius: rpx(8),
  },
  statusDot: { width: rpx(12), height: rpx(12), borderRadius: rpx(6) },
  statusText: { fontSize: rpx(22), fontWeight: '600' },
  cardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#f0f0f0',
    paddingTop: rpx(16),
  },
  cardInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rpx(8),
  },
  cardTimeText: { fontSize: rpx(24), color: Theme.textSecondary },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rpx(8),
    paddingHorizontal: rpx(14),
    paddingVertical: rpx(6),
    borderRadius: rpx(8),
    backgroundColor: '#eafaf1',
  },
  liveDot: { width: rpx(12), height: rpx(12), borderRadius: rpx(6), backgroundColor: '#27ae60' },
  liveText: { fontSize: rpx(22), fontWeight: '700', color: '#27ae60' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: rpx(160) },
  emptyWrap: { alignItems: 'center', paddingTop: rpx(160), gap: rpx(16) },
  emptyText: { fontSize: rpx(28), color: Theme.textSecondary },
});

/**
 * Standalone screen — used when navigated to directly (e.g. from IM).
 */
export default function OnlineMeetingListScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View style={[ss.container, { paddingTop: insets.top }]}>
      <View style={ss.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          activeOpacity={0.5}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={ss.backBtn}
        >
          <Text style={ss.backArrow}>{'‹'}</Text>
        </TouchableOpacity>
        <Text style={ss.headerTitle}>{t('im.onlineMeetingList')}</Text>
        <TouchableOpacity
          onPress={() => router.push('/meeting/online-create')}
          activeOpacity={0.5}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={ss.rightBtn}
        >
          <Text style={[ss.rightText, { color: '#409eff' }]}>{t('im.createMeeting')}</Text>
        </TouchableOpacity>
      </View>

      <OnlineMeetingContent />
    </View>
  );
}

const ss = StyleSheet.create({
  container: { flex: 1, backgroundColor: Theme.bgPage },
  header: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    backgroundColor: Theme.bgWhite,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  backBtn: { width: 32, alignItems: 'flex-start', justifyContent: 'center', zIndex: 1 },
  backArrow: { fontSize: 32, lineHeight: 34, color: Theme.textPrimary, fontWeight: '300' },
  headerTitle: {
    position: 'absolute', left: 0, right: 0,
    textAlign: 'center', fontSize: 17, fontWeight: '600', color: Theme.textPrimary,
  },
  rightBtn: { marginLeft: 'auto', paddingHorizontal: 8, justifyContent: 'center', zIndex: 1 },
  rightText: { fontSize: 14 },
});
