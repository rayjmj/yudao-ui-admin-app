/**
 * 会议邀请底部弹窗 — 无动画，邀请成功后 toast 并关闭
 */
import React from 'react';
import {
  View,
  Text,
  Modal,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  TouchableWithoutFeedback,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOnlineInvite } from '@/src/hooks/meeting';
import {
  OnlineInviteSearchBar,
  OnlineInviteUserRow,
  OnlineInviteFooter,
} from '@/src/components/meeting';
import { onlineInviteStyles } from '@/src/features/meeting/onlineInviteStyles';
import { MEETING_BLUE } from '@/src/features/meeting/onlineInviteConstants';

interface OnlineInviteSheetProps {
  visible: boolean;
  meetingId: number;
  meetingTitle: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function OnlineInviteSheet({
  visible,
  meetingId,
  meetingTitle,
  onClose,
  onSuccess,
}: OnlineInviteSheetProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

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
  } = useOnlineInvite(meetingId, meetingTitle, {
    onSuccess,
  });

  const handleConfirm = async () => {
    await onConfirm();
  };

  const footerPadding = insets.bottom + 24;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.backdrop} />
      </TouchableWithoutFeedback>
      <View style={[styles.sheet, { paddingBottom: insets.bottom }]}>
        <View style={styles.handle} />
        <View style={styles.header}>
          <Text style={styles.title}>{t('im.inviteToMeeting')}</Text>
          <TouchableOpacity onPress={onClose} hitSlop={12} style={styles.closeBtn}>
            <Text style={styles.closeText}>×</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={MEETING_BLUE} />
          </View>
        ) : (
          <>
            <OnlineInviteSearchBar
              value={searchKeyword}
              onChangeText={setSearchKeyword}
              placeholder={t('common.searchByName')}
            />
            <ScrollView
              style={styles.scroll}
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
              onConfirm={handleConfirm}
              confirmLabel={t('im.inviteSelected', { count: selectedIds.size })}
              paddingBottom={footerPadding}
            />
          </>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#fff',
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    maxHeight: '80%',
  },
  handle: {
    width: 36,
    height: 4,
    backgroundColor: 'rgba(0,0,0,0.2)',
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0,0,0,0.1)',
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    color: '#111',
  },
  closeBtn: {
    padding: 4,
  },
  closeText: {
    fontSize: 28,
    color: '#666',
    lineHeight: 32,
  },
  loadingWrap: {
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flex: 1,
    maxHeight: 400,
  },
});
