/**
 * 会议中邀请参与人 — 通讯录式选择，邀请后通过 IM 私聊通知
 */
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { Theme, rpx } from '@/constants/theme';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconFA } from '@/src/platform/IconFA';
import { getSimpleUserList, type SystemUserVO } from '@/src/services/systemUser';
import { getSimpleDeptList, type DeptVO } from '@/src/services/dept';
import { getSimplePostList } from '@/src/services/post';
import { getUserId } from '@/src/store/auth';
import { getCachedUserProfile } from '@/src/store/userProfile';
import { isUnauthorizedError } from '@/src/services/api';
import { inviteMeetingParticipants, getMeeting } from '@/src/services/meeting/online';
import { createDm, sendCustomMessage } from '@/src/services/im/rocketChat';

const MEETING_BLUE = '#1890ff';

interface DeptSection {
  deptId: number;
  deptName: string;
  users: SystemUserVO[];
}

async function loadPostsMap(): Promise<Map<number | string, string>> {
  try {
    const list = await getSimplePostList();
    const map = new Map<number | string, string>();
    list.forEach((p) => {
      if (p.id != null) {
        map.set(p.id, p.name);
        map.set(String(p.id), p.name);
      }
    });
    return map;
  } catch {
    return new Map();
  }
}

export default function OnlineMeetingInviteScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const params = useAppLocalSearchParams<{ meetingId?: string; title?: string }>();

  const meetingId = params?.meetingId ? Number(params.meetingId) : 0;
  const meetingTitle = params?.title ?? '';

  const [depts, setDepts] = useState<DeptVO[]>([]);
  const [allUsers, setAllUsers] = useState<SystemUserVO[]>([]);
  const [postMap, setPostMap] = useState<Map<number | string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [submitting, setSubmitting] = useState(false);
  const [existingParticipantIds, setExistingParticipantIds] = useState<Set<number>>(new Set());

  const loadData = useCallback(async () => {
    if (!meetingId || meetingId <= 0) {
      setLoading(false);
      return;
    }
    try {
      const [list, posts, deptList, meeting] = await Promise.all([
        getSimpleUserList(),
        loadPostsMap(),
        getSimpleDeptList(),
        getMeeting(meetingId),
      ]);
      setPostMap(posts);
      setDepts(deptList);
      const myId = getUserId();
      const existing = new Set((meeting.participants ?? []).map((p) => p.userId));
      setExistingParticipantIds(existing);
      setAllUsers(
        list.filter((u) => (u.status === undefined || u.status === 0) && u.id !== myId)
      );
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      Alert.alert(t('common.tip'), e instanceof Error ? e.message : t('common.failed'));
    } finally {
      setLoading(false);
    }
  }, [meetingId, t]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const sections: DeptSection[] = useMemo(() => {
    const keyword = searchKeyword.trim().toLowerCase();
    const filtered = keyword
      ? allUsers.filter(
          (u) =>
            (u.nickname || '').toLowerCase().includes(keyword) ||
            (u.username || '').toLowerCase().includes(keyword)
        )
      : allUsers;

    const usersByDept = new Map<number, SystemUserVO[]>();
    filtered.forEach((u) => {
      const deptId = u.deptId ?? 0;
      if (!usersByDept.has(deptId)) usersByDept.set(deptId, []);
      usersByDept.get(deptId)!.push(u);
    });

    const sorted = [...depts].sort((a, b) => a.sort - b.sort);
    const deptIdSet = new Set(depts.map((d) => d.id));

    const result: DeptSection[] = sorted
      .filter((d) => (usersByDept.get(d.id)?.length ?? 0) > 0)
      .map((d) => ({
        deptId: d.id,
        deptName: d.name,
        users: (usersByDept.get(d.id) ?? []).sort((a, b) =>
          (a.nickname || a.username || '').localeCompare(b.nickname || b.username || '', 'zh-Hans')
        ),
      }));

    const otherIds = [...usersByDept.keys()].filter((id) => !deptIdSet.has(id));
    otherIds.forEach((deptId) => {
      const list = usersByDept.get(deptId) ?? [];
      if (list.length > 0) {
        result.push({
          deptId,
          deptName: t('common.unassignedDept'),
          users: list.sort((a, b) =>
            (a.nickname || a.username || '').localeCompare(b.nickname || b.username || '', 'zh-Hans')
          ),
        });
      }
    });

    return result;
  }, [depts, allUsers, searchKeyword, t]);

  const toggle = (user: SystemUserVO) => {
    if (existingParticipantIds.has(user.id)) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(user.id)) next.delete(user.id);
      else next.add(user.id);
      return next;
    });
  };

  const onConfirm = useCallback(async () => {
    const userIds = Array.from(selectedIds);
    if (userIds.length === 0) {
      Alert.alert(t('common.tip'), t('im.selectAtLeastOne'));
      return;
    }
    if (!meetingId || meetingId <= 0) return;

    setSubmitting(true);
    try {
      await inviteMeetingParticipants(meetingId, userIds);

      const profile = getCachedUserProfile();
      const inviterName = profile?.nickname || profile?.username || t('im.you');
      const inviterId = getUserId() ?? 0;

      const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
      for (let i = 0; i < userIds.length; i++) {
        if (i > 0) await delay(400); // 避免 create-dm / sendMessage 接口限流，确保每个被邀请人都能收到
        const userId = userIds[i];
        try {
          const dm = await createDm(userId);
          if (dm?.roomId) {
            await sendCustomMessage(dm.roomId, 'meeting_invite', '', {
              meetingId,
              inviterId,
              inviterName,
              meetingTitle: meetingTitle || t('im.meeting'),
            });
          }
        } catch {
          // 单用户发送失败不阻断，继续下一个
        }
      }

      router.back();
    } catch (e) {
      Alert.alert(t('common.tip'), e instanceof Error ? e.message : t('common.failed'));
    } finally {
      setSubmitting(false);
    }
  }, [meetingId, meetingTitle, selectedIds, router, t]);

  const getPostName = (postIds?: number[] | string[]) => {
    if (!postIds || postIds.length === 0) return t('common.employee');
    const first = postIds[0];
    return postMap.get(first) ?? postMap.get(Number(first)) ?? postMap.get(String(first)) ?? t('common.employee');
  };

  if (!meetingId || meetingId <= 0) {
    return (
      <View style={styles.page}>
        <View style={[styles.header, { paddingTop: insets.top }]}>
          <TouchableOpacity onPress={() => router.back()} activeOpacity={0.5} style={styles.backBtn}>
            <Text style={styles.backArrow}>{'‹'}</Text>
          </TouchableOpacity>
          <Text style={styles.emptyText}>{t('im.noMeetings')}</Text>
        </View>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.page}>
        <View style={[styles.header, { paddingTop: insets.top }]}>
          <View style={styles.headerInner}>
            <TouchableOpacity onPress={() => router.back()} activeOpacity={0.5} style={styles.backBtn}>
              <Text style={styles.backArrow}>{'‹'}</Text>
            </TouchableOpacity>
            <Text style={styles.headerTitle}>{t('im.inviteToMeeting')}</Text>
            <View style={styles.backBtn} />
          </View>
        </View>
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={MEETING_BLUE} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerInner}>
          <TouchableOpacity onPress={() => router.back()} activeOpacity={0.5} style={styles.backBtn}>
            <Text style={styles.backArrow}>{'‹'}</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{t('im.inviteToMeeting')}</Text>
          <View style={styles.backBtn} />
        </View>
      </View>

      <View style={styles.searchWrap}>
        <IconFA name="search" size={18} color={Theme.textSecondary} style={styles.searchIcon} />
        <SafeTextInput
          style={styles.searchInput}
          placeholder={t('common.searchByName')}
          placeholderTextColor={Theme.textPlaceholder}
          value={searchKeyword}
          onChangeText={setSearchKeyword}
          returnKeyType="search"
        />
        {searchKeyword.length > 0 && (
          <Pressable onPress={() => setSearchKeyword('')} hitSlop={8}>
            <IconFA name="times-circle" size={18} color={Theme.textSecondary} />
          </Pressable>
        )}
      </View>

      <ScrollView
        style={styles.scroll}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 120 }]}
      >
        {sections.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyText}>
              {searchKeyword.trim() ? t('common.noMatch') : t('common.noMembers')}
            </Text>
          </View>
        ) : (
          sections.map((section) => (
            <View key={section.deptId}>
              <View style={styles.deptHeader}>
                <Text style={styles.deptName}>{section.deptName}</Text>
              </View>
              {section.users.map((u) => {
                const checked = selectedIds.has(u.id);
                const isExisting = existingParticipantIds.has(u.id);
                return (
                  <Pressable
                    key={u.id}
                    style={[styles.userRow, isExisting && styles.userRowDisabled]}
                    onPress={() => toggle(u)}
                    disabled={isExisting}
                  >
                    {u.avatar ? (
                      <Image source={{ uri: u.avatar }} style={styles.userAvatar} />
                    ) : (
                      <View style={[styles.userAvatar, styles.userAvatarPlaceholder]}>
                        <Text style={styles.userAvatarText}>{(u.nickname || u.username || '?')[0]}</Text>
                      </View>
                    )}
                    <View style={styles.userInfo}>
                      <Text style={styles.userName}>{u.nickname || u.username}</Text>
                      <Text style={styles.userMeta}>
                        {isExisting ? t('im.alreadyInMeeting') : getPostName(u.postIds)}
                      </Text>
                    </View>
                    {!isExisting && (
                      <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                        {checked ? <IconFA name="check" size={14} color="#fff" /> : null}
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
          ))
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 24 }]}>
        <Pressable
          style={[styles.confirmBtn, (selectedIds.size === 0 || submitting) && styles.confirmBtnDisabled]}
          onPress={onConfirm}
          disabled={selectedIds.size === 0 || submitting}
        >
          {submitting ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.confirmBtnText}>
              {t('im.inviteSelected', { count: selectedIds.size })}
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Theme.bgPage },
  header: {
    backgroundColor: '#f8fafc',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 2,
  },
  headerInner: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  backBtn: { width: 32, alignItems: 'flex-start', justifyContent: 'center' },
  backArrow: { fontSize: 32, lineHeight: 34, color: Theme.textPrimary, fontWeight: '300' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '600', color: Theme.textPrimary },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: rpx(200) },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Theme.bgWhite,
    marginHorizontal: rpx(20),
    marginVertical: rpx(16),
    paddingHorizontal: rpx(20),
    height: 40,
    borderRadius: rpx(8),
    borderWidth: 1,
    borderColor: Theme.border,
  },
  searchIcon: { marginRight: rpx(12) },
  searchInput: {
    flex: 1,
    minWidth: 0,
    fontSize: rpx(28),
    color: Theme.textPrimary,
    paddingVertical: 0,
    padding: 0,
  },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: rpx(120) },
  deptHeader: {
    backgroundColor: '#E6F4FF60',
    paddingVertical: rpx(12),
    paddingHorizontal: rpx(24),
  },
  deptName: {
    fontSize: rpx(26),
    color: Theme.textSecondary,
    fontWeight: '600',
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingVertical: rpx(20),
    paddingHorizontal: rpx(24),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0,0,0,0.06)',
  },
  userRowDisabled: { opacity: 0.6 },
  userAvatar: {
    width: rpx(80),
    height: rpx(80),
    borderRadius: rpx(40),
    marginRight: rpx(20),
  },
  userAvatarPlaceholder: {
    backgroundColor: MEETING_BLUE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userAvatarText: { fontSize: rpx(32), color: '#fff', fontWeight: '600' },
  userInfo: { flex: 1 },
  userName: {
    fontSize: rpx(28),
    color: Theme.textPrimary,
    fontWeight: '500',
    marginBottom: rpx(4),
  },
  userMeta: { fontSize: rpx(24), color: Theme.textSecondary },
  checkbox: {
    width: rpx(40),
    height: rpx(40),
    borderRadius: rpx(8),
    borderWidth: 1,
    borderColor: Theme.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: MEETING_BLUE,
    borderColor: MEETING_BLUE,
  },
  emptyWrap: { paddingVertical: rpx(60), alignItems: 'center' },
  emptyText: { fontSize: rpx(28), color: Theme.textSecondary },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: rpx(24),
    backgroundColor: Theme.bgWhite,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Theme.border,
  },
  confirmBtn: {
    backgroundColor: MEETING_BLUE,
    paddingVertical: rpx(24),
    borderRadius: rpx(12),
    alignItems: 'center',
  },
  confirmBtnDisabled: { opacity: 0.5 },
  confirmBtnText: { fontSize: rpx(30), color: '#fff', fontWeight: '600' },
});
