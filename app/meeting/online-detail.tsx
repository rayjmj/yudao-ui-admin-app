/**
 * 在线会议详情 — 商业级，含时间/参与者/议事录/操作
 */
import React from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, Pressable, StyleSheet, Platform } from 'react-native';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconIon } from '@/src/platform/IconIon';
import { Theme } from '@/constants/theme';
import { useOnlineMeetingDetail } from '@/src/hooks/meeting/useOnlineMeetingDetail';
import { OnlineMeetingDetailContent } from '@/src/components/meeting/OnlineMeetingDetailContent';
import { onlineDetailStyles as s } from '@/src/features/meeting/onlineDetailStyles';

export default function OnlineMeetingDetailScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const { id, invitedBy } = useAppLocalSearchParams<{ id: string; invitedBy?: string }>();
  const meetingId = id ? Number(id) : 0;
  const inviterId = invitedBy ? Number(invitedBy) : 0;

  const {
    meeting,
    loading,
    joining,
    toastMessage,
    joinFrozen,
    joinDisabled,
    enrichedNames,
    participantsExpanded,
    setParticipantsExpanded,
    inviterName,
    duration,
    canJoin,
    canCancel,
    effectiveStatus,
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
          {effectiveStatus !== 'ENDED' && effectiveStatus !== 'CANCELLED' ? (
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
        effectiveStatus={effectiveStatus}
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
            <Pressable
              style={[s.joinBtn, (joining || joinFrozen || joinDisabled) && { opacity: 0.6 }]}
              onPress={handleJoin}
              disabled={joining || joinFrozen || joinDisabled}
            >
              {joining ? (
                <ActivityIndicator color="#fff" />
              ) : joinFrozen || joinDisabled ? (
                <ActivityIndicator color="#fff" size="small" />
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

      {(Platform.OS as string) === 'harmony' && toastMessage && (
        <View style={[toastStyles.toast, { bottom: insets.bottom + 80 }]}>
          <Text style={toastStyles.toastText}>{toastMessage}</Text>
        </View>
      )}
    </View>
  );
}

const toastStyles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: 24,
    right: 24,
    backgroundColor: 'rgba(0,0,0,0.75)',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignSelf: 'center',
    maxWidth: 280,
  },
  toastText: {
    color: '#fff',
    fontSize: 15,
    textAlign: 'center',
  },
});
