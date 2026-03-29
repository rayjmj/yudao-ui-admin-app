/**
 * 在线会议详情内容：邀请横幅、标题卡片、时间信息、参与者、快捷操作
 */
import React from 'react';
import { View, Text, Pressable, Image, ScrollView } from 'react-native';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useTranslation } from 'react-i18next';
import { IconIon } from '@/src/platform/IconIon';
import { Theme } from '@/constants/theme';
import { STATUS_COLORS, STATUS_BG } from '@/src/features/meeting/onlineListConstants';
import { PARTICIPANT_COLLAPSE_LIMIT } from '@/src/features/meeting/onlineDetailConstants';
import { onlineDetailStyles as s } from '@/src/features/meeting/onlineDetailStyles';
import type { MeetingResp, MeetingParticipant } from '@/src/services/meeting/online';

function InfoRow({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <View style={s.infoRow}>
      <IconIon name={icon as any} size={16} color={Theme.textSecondary} />
      <Text style={s.infoLabel}>{label}</Text>
      <Text style={s.infoValue}>{value}</Text>
    </View>
  );
}

function ParticipantRow({
  p,
  enrichedNames,
  onPress,
  t,
}: {
  p: MeetingParticipant;
  enrichedNames: Record<number, string>;
  onPress: () => void;
  t: (key: string) => string;
}) {
  const displayName = enrichedNames[p.userId] || p.userName || `User ${p.userId}`;
  return (
    <Pressable style={s.participantRow} onPress={onPress} android_ripple={{ color: 'rgba(0,0,0,0.06)' }}>
      {p.avatar ? (
        <Image source={{ uri: p.avatar }} style={s.participantAvatar} />
      ) : (
        <View style={[s.participantAvatar, s.participantAvatarPlaceholder]}>
          <Text style={s.participantAvatarText}>{displayName[0]}</Text>
        </View>
      )}
      <View style={s.participantInfo}>
        <Text style={s.participantName}>{displayName}</Text>
        {p.role && (
          <Text style={s.participantRole}>
            {p.role === 'HOST' ? t('im.meetingRoleHost') : p.role === 'CO_HOST' ? t('im.meetingRoleCoHost') : ''}
          </Text>
        )}
      </View>
      {p.joinStatus === 'JOINED' && (
        <View style={s.onlineBadge}>
          <View style={s.onlineDot} />
        </View>
      )}
    </Pressable>
  );
}

type Props = {
  meeting: MeetingResp;
  /** 展示用状态（含客户端过期视为已结束） */
  effectiveStatus: string;
  inviterId: number;
  inviterName: string | null;
  enrichedNames: Record<number, string>;
  participantsExpanded: boolean;
  setParticipantsExpanded: (fn: (v: boolean) => boolean) => void;
  duration: string;
  formatDateTime: (iso: string) => string;
  getStatusLabel: (status: string) => string;
  onViewSummary: () => void;
  bottomInset: number;
};

export function OnlineMeetingDetailContent({
  meeting,
  effectiveStatus,
  inviterId,
  inviterName,
  enrichedNames,
  participantsExpanded,
  setParticipantsExpanded,
  duration,
  formatDateTime,
  getStatusLabel,
  onViewSummary,
  bottomInset,
}: Props) {
  const { t } = useTranslation();
  const router = useAppRouter();
  const participants = meeting.participants ?? [];
  const visibleParticipants = participantsExpanded ? participants : participants.slice(0, PARTICIPANT_COLLAPSE_LIMIT);

  return (
    <ScrollView style={s.body} contentContainerStyle={{ paddingBottom: bottomInset }}>
      {inviterId > 0 && (
        <View style={s.invitedBanner}>
          <IconIon name="person-add" size={20} color="#1890ff" style={{ marginRight: 8 }} />
          <Text style={s.invitedBannerText}>
            {inviterName
              ? t('im.invitedToJoinMeeting', { name: inviterName })
              : t('im.invitedToJoinMeetingUnknown')}
          </Text>
        </View>
      )}

      <View style={s.card}>
        <View style={s.titleRow}>
          <Text style={s.meetingTitle} numberOfLines={2}>{meeting.title}</Text>
          <View style={[s.statusBadge, { backgroundColor: STATUS_BG[effectiveStatus] || '#f4f4f4' }]}>
            <View style={[s.statusDot, { backgroundColor: STATUS_COLORS[effectiveStatus] || '#999' }]} />
            <Text style={[s.statusText, { color: STATUS_COLORS[effectiveStatus] || '#999' }]}>
              {getStatusLabel(effectiveStatus)}
            </Text>
          </View>
        </View>
        {meeting.description ? <Text style={s.desc}>{meeting.description}</Text> : null}
      </View>

      <View style={s.card}>
        <InfoRow icon="time-outline" label={t('im.meetingStartTime')} value={formatDateTime(meeting.startTime)} />
        <View style={s.divider} />
        <InfoRow icon="time-outline" label={t('im.meetingEndTime')} value={formatDateTime(meeting.endTime)} />
        {duration ? (
          <>
            <View style={s.divider} />
            <InfoRow icon="hourglass-outline" label={t('meeting.duration')} value={duration} />
          </>
        ) : null}
        <View style={s.divider} />
        <InfoRow
          icon="person-outline"
          label={t('im.meetingOrganizer')}
          value={enrichedNames[meeting.organizerId] || meeting.organizerName || `User ${meeting.organizerId}`}
        />
      </View>

      <View style={s.card}>
        <Text style={s.sectionTitle}>
          {t('im.meetingParticipants')} {participants.length > 0 ? `(${participants.length})` : ''}
        </Text>
        {participants.length > 0 ? (
          <>
            {visibleParticipants.map((p, i) => (
              <View key={p.userId}>
                {i > 0 && <View style={s.divider} />}
                <ParticipantRow
                  p={p}
                  enrichedNames={enrichedNames}
                  onPress={() => router.push(`/contact-detail/${p.userId}` as any)}
                  t={t}
                />
              </View>
            ))}
            {participants.length > PARTICIPANT_COLLAPSE_LIMIT && (
              <>
                <View style={s.divider} />
                <Pressable
                  style={s.expandBtn}
                  onPress={() => setParticipantsExpanded((v) => !v)}
                  android_ripple={{ color: 'rgba(0,0,0,0.04)' }}
                >
                  <Text style={s.expandBtnText}>
                    {participantsExpanded
                      ? t('meeting.collapseParticipants')
                      : t('meeting.expandParticipants', { n: participants.length })}
                  </Text>
                  <IconIon
                    name={participantsExpanded ? 'chevron-up' : 'chevron-down'}
                    size={16}
                    color={Theme.textSecondary}
                  />
                </Pressable>
              </>
            )}
          </>
        ) : (
          <Text style={s.noParticipantsText}>—</Text>
        )}
      </View>

      {(effectiveStatus === 'ENDED' || effectiveStatus === 'ONGOING') && (
        <View style={s.actionGroup}>
          <Pressable style={s.actionCard} onPress={onViewSummary}>
            <IconIon name="document-text-outline" size={22} color={Theme.primary} />
            <Text style={s.actionText}>{t('im.meetingSummary')}</Text>
            <IconIon name="chevron-forward" size={16} color="#ccc" />
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}
