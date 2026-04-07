import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NotifyFilterMode } from '@/src/hooks/notify/useNotifyList';
import { notifyStyles } from '@/src/features/notify/notifyStyles';

type NotifyFilterBarProps = {
  filterMode: NotifyFilterMode;
  onFilterChange: (mode: NotifyFilterMode) => void;
};

export function NotifyFilterBar({ filterMode, onFilterChange }: NotifyFilterBarProps) {
  const { t } = useTranslation();
  return (
    <View style={notifyStyles.filterRow}>
      <Pressable
        style={[notifyStyles.filterSegment, filterMode === 'all' && notifyStyles.filterSegmentActive]}
        onPress={() => onFilterChange('all')}
      >
        <Text
          style={[
            notifyStyles.filterSegmentText,
            filterMode === 'all' && notifyStyles.filterSegmentTextActive,
          ]}
        >
          {t('notify.filterAll')}
        </Text>
      </Pressable>
      <Pressable
        style={[notifyStyles.filterSegment, filterMode === 'unread' && notifyStyles.filterSegmentActive]}
        onPress={() => onFilterChange('unread')}
      >
        <Text
          style={[
            notifyStyles.filterSegmentText,
            filterMode === 'unread' && notifyStyles.filterSegmentTextActive,
          ]}
        >
          {t('notify.filterUnread')}
        </Text>
      </Pressable>
    </View>
  );
}
