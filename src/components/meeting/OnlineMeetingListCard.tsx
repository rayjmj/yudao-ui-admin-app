/**
 * 在线会议列表卡片
 */
import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { IconIon } from '@/src/platform/IconIon';
import { Theme } from '@/constants/theme';
import type { MeetingResp } from '@/src/services/meeting/online';
import { STATUS_BG, STATUS_COLORS } from '@/src/features/meeting/onlineListConstants';
import { formatDateTime, formatTimeOnly, isSameDay } from '@/src/features/meeting/onlineListUtils';
import { OnlineMeetingListStyles as s } from './OnlineMeetingListStyles';

type Props = {
  item: MeetingResp;
  getStatusLabel: (status: string) => string;
  getEffectiveStatus: (m: MeetingResp) => string;
};

export function OnlineMeetingListCard({ item, getStatusLabel, getEffectiveStatus }: Props) {
  const router = useAppRouter();
  const effectiveStatus = getEffectiveStatus(item);

  const timeDisplay =
    item.startTime && item.endTime
      ? isSameDay(item.startTime, item.endTime)
        ? `${formatDateTime(item.startTime)} – ${formatTimeOnly(item.endTime)}`
        : `${formatDateTime(item.startTime)} – ${formatDateTime(item.endTime)}`
      : item.startTime
        ? formatDateTime(item.startTime)
        : '—';

  const participantCount = item.participants?.length ?? 0;

  return (
    <Pressable
      style={s.card}
      onPress={() => router.push({ pathname: '/meeting/online-detail', params: { id: String(item.id) } })}
    >
      <View style={s.cardTop}>
        <View style={s.cardTitleWrap}>
          <Text style={s.cardTitle} numberOfLines={1}>
            {item.title}
          </Text>
          {item.description ? (
            <Text style={s.cardDesc} numberOfLines={1}>
              {item.description}
            </Text>
          ) : null}
        </View>
        {effectiveStatus === 'ONGOING' ? (
          <View style={s.liveBadge}>
            <View style={s.liveDot} />
            <Text style={s.liveText}>{getStatusLabel('ONGOING')}</Text>
          </View>
        ) : (
          <View style={[s.statusBadge, { backgroundColor: STATUS_BG[effectiveStatus] || '#f4f4f4' }]}>
            <View style={[s.statusDot, { backgroundColor: STATUS_COLORS[effectiveStatus] || '#999' }]} />
            <Text style={[s.statusText, { color: STATUS_COLORS[effectiveStatus] || '#999' }]}>
              {getStatusLabel(effectiveStatus)}
            </Text>
          </View>
        )}
      </View>

      <View style={s.cardBottom}>
        <View style={s.cardInfoRow}>
          <IconIon name="time-outline" size={14} color={Theme.textSecondary} />
          <Text style={s.cardTimeText}>{timeDisplay}</Text>
        </View>
        {participantCount > 0 && (
          <View style={s.cardInfoRow}>
            <IconIon name="people-outline" size={14} color={Theme.textSecondary} />
            <Text style={s.cardTimeText}>{participantCount}</Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}
