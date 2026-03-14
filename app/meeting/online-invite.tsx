/**
 * 会议中邀请参与人 — 通讯录式选择，邀请后通过 IM 私聊通知
 */
import React from 'react';
import { View, Text, ScrollView, ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useOnlineInvite } from '@/src/hooks/meeting';
import {
  OnlineInviteHeader,
  OnlineInviteSearchBar,
  OnlineInviteUserRow,
  OnlineInviteFooter,
} from '@/src/components/meeting';
import { onlineInviteStyles } from '@/src/features/meeting/onlineInviteStyles';
import { MEETING_BLUE } from '@/src/features/meeting/onlineInviteConstants';

export default function OnlineMeetingInviteScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const params = useAppLocalSearchParams<{ meetingId?: string; title?: string }>();

  const meetingId = params?.meetingId ? Number(params.meetingId) : 0;
  const meetingTitle = params?.title ?? '';

  const {
    loading,
    searchKeyword,
    setSearchKeyword,
    selectedIds,
    submitting,
    existingParticipantIds,
    sections,
    toggle,
    onConfirm,
    getPostNameForUser,
  } = useOnlineInvite(meetingId, meetingTitle, { back: () => router.back() });

  const headerPadding = insets.top;
  const footerPadding = insets.bottom + 24;

  if (!meetingId || meetingId <= 0) {
    return (
      <View style={onlineInviteStyles.page}>
        <OnlineInviteHeader
          onBack={() => router.back()}
          title={t('im.noMeetings')}
          paddingTop={headerPadding}
        />
      </View>
    );
  }

  if (loading) {
    return (
      <View style={onlineInviteStyles.page}>
        <OnlineInviteHeader
          onBack={() => router.back()}
          title={t('im.inviteToMeeting')}
          paddingTop={headerPadding}
        />
        <View style={onlineInviteStyles.loadingWrap}>
          <ActivityIndicator size="large" color={MEETING_BLUE} />
        </View>
      </View>
    );
  }

  return (
    <View style={onlineInviteStyles.page}>
      <OnlineInviteHeader
        onBack={() => router.back()}
        title={t('im.inviteToMeeting')}
        paddingTop={headerPadding}
      />

      <OnlineInviteSearchBar
        value={searchKeyword}
        onChangeText={setSearchKeyword}
        placeholder={t('common.searchByName')}
      />

      <ScrollView
        style={onlineInviteStyles.scroll}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          onlineInviteStyles.scrollContent,
          { paddingBottom: insets.bottom + 120 },
        ]}
      >
        {sections.length === 0 ? (
          <View style={onlineInviteStyles.emptyWrap}>
            <Text style={onlineInviteStyles.emptyText}>
              {searchKeyword.trim() ? t('common.noMatch') : t('common.noMembers')}
            </Text>
          </View>
        ) : (
          sections.map((section) => (
            <View key={section.deptId}>
              <View style={onlineInviteStyles.deptHeader}>
                <Text style={onlineInviteStyles.deptName}>{section.deptName}</Text>
              </View>
              {section.users.map((u) => (
                <OnlineInviteUserRow
                  key={u.id}
                  user={u}
                  checked={selectedIds.has(u.id)}
                  isExisting={existingParticipantIds.has(u.id)}
                  metaText={
                    existingParticipantIds.has(u.id)
                      ? t('im.alreadyInMeeting')
                      : getPostNameForUser(u.postIds)
                  }
                  onPress={() => toggle(u)}
                />
              ))}
            </View>
          ))
        )}
      </ScrollView>

      <OnlineInviteFooter
        selectedCount={selectedIds.size}
        submitting={submitting}
        onConfirm={onConfirm}
        confirmLabel={t('im.inviteSelected', { count: selectedIds.size })}
        paddingBottom={footerPadding}
      />
    </View>
  );
}
