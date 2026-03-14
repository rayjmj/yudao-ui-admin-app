/**
 * 在线会议列表空状态
 */
import React from 'react';
import { View, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconIon } from '@/src/platform/IconIon';
import { OnlineMeetingListStyles as s } from './OnlineMeetingListStyles';

type Props = {
  hasSearchKeyword: boolean;
};

export function OnlineMeetingListEmpty({ hasSearchKeyword }: Props) {
  const { t } = useTranslation();
  return (
    <View style={s.emptyWrap}>
      <IconIon name="videocam-off-outline" size={48} color="#ccc" />
      <Text style={s.emptyText}>
        {hasSearchKeyword ? t('meeting.noSearchResults') : t('im.noMeetings')}
      </Text>
    </View>
  );
}
