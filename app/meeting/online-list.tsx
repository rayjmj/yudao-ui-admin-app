/**
 * 在线会议列表 — 商业级卡片展示，支持 useFocusEffect 自动刷新
 * 含与会议室一致的日历筛选组件
 */
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  TouchableOpacity,
  useWindowDimensions,
} from 'react-native';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme } from '@/constants/theme';
import { useOnlineMeetingList } from '@/src/hooks/meeting';
import {
  MeetingRoomDateBar,
  OnlineMeetingFilterBar,
  OnlineMeetingListCard,
  OnlineMeetingListEmpty,
} from '@/src/components/meeting';
import { OnlineMeetingListStyles as s } from '@/src/components/meeting/OnlineMeetingListStyles';

export function OnlineMeetingContent() {
  const params = useAppLocalSearchParams<{ conversationRid?: string }>();
  const conversationRid = params.conversationRid ?? '';
  const { width: screenWidth } = useWindowDimensions();

  const {
    monthYear,
    allDates,
    selectedDate,
    setSelectedDate,
    dateColumnWidth,
    flatListRef,
    selectedIndex,
    onViewableItemsChanged,
    viewabilityConfig,
    weekdays,
    todayStr,
    meetings,
    loading,
    refreshing,
    filter,
    setFilter,
    searchKeyword,
    setSearchKeyword,
    searchExpanded,
    setSearchExpanded,
    filterDropdownVisible,
    setFilterDropdownVisible,
    handleRefresh,
    getStatusLabel,
    getFilterLabel,
    getEffectiveStatus,
  } = useOnlineMeetingList(conversationRid);

  return (
    <View style={s.wrapper}>
      <MeetingRoomDateBar
        monthYear={monthYear}
        allDates={allDates}
        selectedDate={selectedDate}
        setSelectedDate={setSelectedDate}
        dateColumnWidth={dateColumnWidth}
        flatListRef={flatListRef}
        selectedIndex={selectedIndex}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        weekdays={weekdays}
        todayStr={todayStr}
      />

      <OnlineMeetingFilterBar
        filter={filter}
        setFilter={setFilter}
        searchKeyword={searchKeyword}
        setSearchKeyword={setSearchKeyword}
        searchExpanded={searchExpanded}
        setSearchExpanded={setSearchExpanded}
        filterDropdownVisible={filterDropdownVisible}
        setFilterDropdownVisible={setFilterDropdownVisible}
        getFilterLabel={getFilterLabel}
        screenWidth={screenWidth}
      />

      {loading ? (
        <View style={s.center}>
          <ActivityIndicator size="large" color={Theme.primary} />
        </View>
      ) : (
        <FlatList
            data={meetings}
            keyExtractor={(item) => String(item.id)}
            renderItem={({ item }) => (
              <OnlineMeetingListCard
                item={item}
                getStatusLabel={getStatusLabel}
                getEffectiveStatus={getEffectiveStatus}
              />
            )}
            contentContainerStyle={s.listContent}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
            ListEmptyComponent={
              <OnlineMeetingListEmpty hasSearchKeyword={!!searchKeyword.trim()} />
            }
          />
      )}
    </View>
  );
}

/**
 * Standalone screen — used when navigated to directly (e.g. from IM).
 */
export default function OnlineMeetingListScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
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
        <View style={ss.headerTitle} pointerEvents="none">
          <Text style={ss.headerTitleText}>{t('im.onlineMeetingList')}</Text>
        </View>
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
  backBtn: { width: 32, alignItems: 'flex-start', justifyContent: 'center', zIndex: 10 },
  backArrow: { fontSize: 32, lineHeight: 34, color: Theme.textPrimary, fontWeight: '300' },
  headerTitle: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 0,
  },
  headerTitleText: {
    fontSize: 17,
    fontWeight: '600',
    color: Theme.textPrimary,
  },
  rightBtn: { marginLeft: 'auto', paddingHorizontal: 8, justifyContent: 'center', zIndex: 10 },
  rightText: { fontSize: 14 },
});
