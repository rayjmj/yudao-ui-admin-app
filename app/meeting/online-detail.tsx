/**
 * 在线会议详情 — 商业级，含时间/参与者/议事录/操作
 */
import React from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, Pressable } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconIon } from '@/src/platform/IconIon';
import { Theme } from '@/constants/theme';
import { useOnlineMeetingDetail } from '@/src/hooks/meeting/useOnlineMeetingDetail';
import { OnlineMeetingDetailContent } from '@/src/components/meeting/OnlineMeetingDetailContent';
import { onlineDetailStyles as s } from '@/src/features/meeting/onlineDetailStyles';

export default function OnlineMeetingDetailScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id, invitedBy } = useLocalSearchParams<{ id: string; invitedBy?: string }>();
  const meetingId = id ? Number(id) : 0;
  const inviterId = invitedBy ? Number(invitedBy) : 0;

  const {
    meeting,
    loading,
    joining,
    enrichedNames,
    participantsExpanded,
    setParticipantsExpanded,
    inviterName,
    duration,
    canJoin,
    canCancel,
    getStatusLabel,
    formatDateTime,
    handleJoin,
    handleCancel,
    handleViewSummary,
    handleCopyInvitation,
  } = useOnlineMeetingDetail(meetingId, inviterId);

  if (loading) {
    return (
      <View style={[s.page, s.center, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={Theme.primary} />
      </View>
    );
  }

  if (!meeting) {
    return (
      <View style={[s.page, s.center, { paddingTop: insets.top }]}>
        <Text style={s.emptyText}>{t('im.noMeetings')}</Text>
      </View>
    );
  }

  return (
    <View style={s.page}>
      <View style={[s.header, { paddingTop: insets.top }]}>
        <View style={s.headerInner}>
          <TouchableOpacity
            onPress={() => router.back()}
            activeOpacity={0.5}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            style={s.navBtn}
          >
            <Text style={s.backArrow}>{'‹'}</Text>
          </TouchableOpacity>
          <Text style={s.headerTitle}>{t('im.meetingDetail')}</Text>
          {meeting.status !== 'ENDED' && meeting.status !== 'CANCELLED' ? (
            <TouchableOpacity
              onPress={handleCopyInvitation}
              activeOpacity={0.5}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              style={[s.navBtn, s.navBtnCopy]}
            >
              <Text style={s.navBtnText}>{t('im.copyInvitation')}</Text>
            </TouchableOpacity>
          ) : (
            <View style={s.navBtn} />
          )}
        </View>
      </View>

      <OnlineMeetingDetailContent
        meeting={meeting}
        inviterId={inviterId}
        inviterName={inviterName}
        enrichedNames={enrichedNames}
        participantsExpanded={participantsExpanded}
        setParticipantsExpanded={setParticipantsExpanded}
        duration={duration}
        formatDateTime={formatDateTime}
        getStatusLabel={getStatusLabel}
        onViewSummary={handleViewSummary}
        bottomInset={insets.bottom}
      />

      {(canJoin || canCancel) && (
        <View style={[s.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
          {canCancel && (
            <Pressable style={s.cancelBtn} onPress={handleCancel}>
              <Text style={s.cancelBtnText}>{t('meeting.cancelBooking')}</Text>
            </Pressable>
          )}
          {canJoin && (
            <Pressable style={[s.joinBtn, joining && { opacity: 0.6 }]} onPress={handleJoin} disabled={joining}>
              {joining ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <IconIon name="videocam" size={20} color="#fff" />
                  <Text style={s.joinBtnText}>{t('im.joinMeeting')}</Text>
                </>
              )}
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}
