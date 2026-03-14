/**
 * 会议室日期选择器：日期列表、选中、滚动
 */
import { useState, useMemo, useEffect, useRef } from 'react';
import { Dimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import { rpx } from '@/constants/theme';
import { getTodayStr, getDateStr } from '@/src/features/meeting/roomListUtils';
import type { FlatList } from 'react-native';

const screenWidth = Dimensions.get('window').width;
const monthPanelWidth = rpx(120);
const horizontalPadding = rpx(24) * 2;
const availableWidth = screenWidth - monthPanelWidth - horizontalPadding;
export const DATE_COLUMN_WIDTH = availableWidth / 7;

export function useMeetingDatePicker() {
  const { t } = useTranslation();
  const todayStr = getTodayStr();
  const [selectedDate, setSelectedDate] = useState(() => getTodayStr());
  const [visibleDate, setVisibleDate] = useState(() => getTodayStr());
  const flatListRef = useRef<FlatList<any>>(null);
  const isInitialMount = useRef(true);

  const weekdays = useMemo(
    () => [
      t('meeting.weekday0'),
      t('meeting.weekday1'),
      t('meeting.weekday2'),
      t('meeting.weekday3'),
      t('meeting.weekday4'),
      t('meeting.weekday5'),
      t('meeting.weekday6'),
    ],
    [t]
  );

  const allDates = useMemo(() => {
    const today = new Date();
    const dates: {
      date: Date;
      dateStr: string;
      day: number;
      weekday: string;
      isToday: boolean;
      isPast: boolean;
    }[] = [];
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

  const selectedIndex = useMemo(
    () => allDates.findIndex((item) => item.dateStr === selectedDate),
    [allDates, selectedDate]
  );

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      setVisibleDate(selectedDate);
      return;
    }
    if (selectedIndex >= 0 && flatListRef.current) {
      setVisibleDate(selectedDate);
      setTimeout(() => {
        flatListRef.current?.scrollToIndex({
          index: selectedIndex,
          animated: true,
          viewPosition: 0.5,
        });
      }, 100);
    }
  }, [selectedIndex, selectedDate]);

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

  return {
    selectedDate,
    setSelectedDate,
    allDates,
    weekdays,
    monthYear,
    dateColumnWidth: DATE_COLUMN_WIDTH,
    flatListRef,
    selectedIndex,
    onViewableItemsChanged,
    viewabilityConfig,
    todayStr,
  };
}
