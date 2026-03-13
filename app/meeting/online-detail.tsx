/**
 * 在线会议详情 — 商业级，含时间/参与者/议事录/操作
 */
import React, { useCallback, useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
  Image,
  Platform,
} from 'react-native';
import * as ExpoLinking from 'expo-linking';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconIon } from '@/src/platform/IconIon';
import { Theme, rpx } from '@/constants/theme';
import {
  getMeeting,
  cancelMeeting,
  getMeetingToken,
  type MeetingResp,
} from '@/src/services/meeting/online';
import { getUser } from '@/src/services/systemUser';
import { setStringAsync } from '@/src/platform/clipboard';
import { useMeetingContextOptional } from '@/src/contexts/MeetingContext';

const STATUS_COLORS: Record<string, string> = {
  SCHEDULED: '#3498db',
  ONGOING: '#27ae60',
  ENDED: '#95a5a6',
  CANCELLED: '#e74c3c',
};

const STATUS_BG: Record<string, string> = {
  SCHEDULED: '#ebf5fb',
  ONGOING: '#eafaf1',
  ENDED: '#f4f4f4',
  CANCELLED: '#fdedec',
};

export default function OnlineMeetingDetailScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const meetingCtx = useMeetingContextOptional();
  const insets = useSafeAreaInsets();
  const { id, invitedBy } = useLocalSearchParams<{ id: string; invitedBy?: string }>();
  const meetingId = id ? Number(id) : 0;
  const inviterId = invitedBy ? Number(invitedBy) : 0;

  const [meeting, setMeeting] = useState<MeetingResp | null>(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [enrichedNames, setEnrichedNames] = useState<Record<number, string>>({});
  const [participantsExpanded, setParticipantsExpanded] = useState(false);
  const [inviterName, setInviterName] = useState<string | null>(null);
  const isFirstLoad = useRef(true);

  const PARTICIPANT_COLLAPSE_LIMIT = 5;

  /** 判断是否为占位名称（如 User 1） */
  const isPlaceholderName = (name: string | undefined) =>
    !name || /^User\s+\d+$/i.test(name.trim());

  const fetchDetail = useCallback(async () => {
    if (!meetingId) return;
    try {
      const data = await getMeeting(meetingId);
      setMeeting(data);

      // 对组织者与参与人中占位名称进行补全
      const idsToEnrich = new Set<number>();
      if (data.organizerId && isPlaceholderName(data.organizerName)) {
        idsToEnrich.add(data.organizerId);
      }
      (data.participants ?? []).forEach((p) => {
        if (p.userId && isPlaceholderName(p.userName)) idsToEnrich.add(p.userId);
      });
      if (idsToEnrich.size === 0) return;

      if (inviterId && inviterId > 0) idsToEnrich.add(inviterId);

      const results = await Promise.allSettled(
        Array.from(idsToEnrich).map((uid) => getUser(uid))
      );
      const next: Record<number, string> = {};
      results.forEach((r, i) => {
        const uid = Array.from(idsToEnrich)[i];
        if (r.status === 'fulfilled' && r.value) {
          next[uid] = r.value.nickname || r.value.username || '';
        }
      });
      setEnrichedNames((prev) => ({ ...prev, ...next }));
      if (inviterId && inviterId > 0) {
        setInviterName(next[inviterId] || null);
      }
    } catch {
      Alert.alert(t('common.tip'), t('meeting.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [meetingId, inviterId, t]);

  useEffect(() => {
    fetchDetail();
    isFirstLoad.current = false;
  }, [fetchDetail]);

  useFocusEffect(
    useCallback(() => {
      if (!isFirstLoad.current) {
        fetchDetail();
      }
    }, [fetchDetail])
  );

  const formatDateTime = (iso: string) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const getDuration = () => {
    if (!meeting?.startTime || !meeting?.endTime) return '';
    const start = new Date(meeting.startTime);
    const end = new Date(meeting.endTime);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) return '';
    const mins = Math.round((end.getTime() - start.getTime()) / 60000);
    if (mins <= 0) return '';
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h > 0 && m > 0) return `${h}h ${m}min`;
    if (h > 0) return `${h}h`;
    return `${m}min`;
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'SCHEDULED': return t('im.meetingStatusScheduled');
      case 'ONGOING': return t('im.meetingStatusOngoing');
      case 'ENDED': return t('im.meetingStatusEnded');
      case 'CANCELLED': return t('im.meetingStatusCancelled');
      default: return status;
    }
  };

  const handleJoin = useCallback(async () => {
    if (!meetingId || joining) return;
    setJoining(true);
    try {
      const resp = await getMeetingToken(meetingId);
      const params = {
        type: 'meeting' as const,
        meetingId: String(meetingId),
        roomName: resp.roomName,
        token: resp.token,
        serverUrl: resp.serverUrl,
        mode: 'video' as const,
        title: meeting?.title ?? '',
      };
      meetingCtx?.startMeeting(params);
    } catch (e) {
      Alert.alert(t('common.tip'), e instanceof Error ? e.message : t('im.meetingStartFailed'));
    } finally {
      setJoining(false);
    }
  }, [meetingId, joining, meeting, meetingCtx, router, t]);

  const handleCancel = useCallback(() => {
    Alert.alert(t('common.tip'), t('im.confirmCancelMeeting'), [
      { text: t('meeting.cancelNo'), style: 'cancel' },
      {
        text: t('meeting.confirmCancel'),
        style: 'destructive',
        onPress: async () => {
          try {
            await cancelMeeting(meetingId);
            Alert.alert('', t('im.meetingCancelled'));
            fetchDetail();
          } catch (e) {
            Alert.alert(t('common.tip'), e instanceof Error ? e.message : t('common.failed'));
          }
        },
      },
    ]);
  }, [meetingId, fetchDetail, t]);

  const handleViewSummary = useCallback(() => {
    router.push({ pathname: '/meeting/online-summary', params: { id: String(meetingId) } });
  }, [meetingId, router]);

  const meetingLink = meetingId ? ExpoLinking.createURL('meeting/online-detail', { queryParams: { id: String(meetingId) } }) : '';

  const handleCopyInvitation = useCallback(async () => {
    if (!meeting) return;
    const msg = [
      meeting.title,
      `${formatDateTime(meeting.startTime)} – ${formatDateTime(meeting.endTime)}`,
      `${t('im.meetingNumber')}: ${meetingId}`,
      `${t('im.meetingLink')}: ${meetingLink}`,
    ].join('\n');
    try {
      await setStringAsync(msg);
      Alert.alert('', t('im.linkCopied'));
    } catch {
      Alert.alert(t('common.tip'), t('common.failed'));
    }
  }, [meeting, meetingId, meetingLink, t]);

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

  const canJoin = meeting.status === 'SCHEDULED' || meeting.status === 'ONGOING';
  const canCancel = meeting.status === 'SCHEDULED';
  const duration = getDuration();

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

      <ScrollView style={s.body} contentContainerStyle={{ paddingBottom: insets.bottom }}>
        {/* 被邀请横幅 */}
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
        {/* Header card: title + status + time overview */}
        <View style={s.card}>
          <View style={s.titleRow}>
            <Text style={s.meetingTitle} numberOfLines={2}>{meeting.title}</Text>
            <View style={[s.statusBadge, { backgroundColor: STATUS_BG[meeting.status] || '#f4f4f4' }]}>
              <View style={[s.statusDot, { backgroundColor: STATUS_COLORS[meeting.status] || '#999' }]} />
              <Text style={[s.statusText, { color: STATUS_COLORS[meeting.status] || '#999' }]}>
                {getStatusLabel(meeting.status)}
              </Text>
            </View>
          </View>
          {meeting.description ? (
            <Text style={s.desc}>{meeting.description}</Text>
          ) : null}
        </View>

        {/* Time & Organizer info */}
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
          <InfoRow icon="person-outline" label={t('im.meetingOrganizer')} value={enrichedNames[meeting.organizerId] || meeting.organizerName || `User ${meeting.organizerId}`} />
        </View>

        {/* Participants */}
        <View style={s.card}>
          <Text style={s.sectionTitle}>
            {t('im.meetingParticipants')} {meeting.participants && meeting.participants.length > 0 ? `(${meeting.participants.length})` : ''}
          </Text>
          {meeting.participants && meeting.participants.length > 0 ? (
            <>
              {(participantsExpanded ? meeting.participants : meeting.participants.slice(0, PARTICIPANT_COLLAPSE_LIMIT)).map((p, i) => (
                <View key={p.userId}>
                  {i > 0 && <View style={s.divider} />}
                  <Pressable
                    style={s.participantRow}
                    onPress={() => router.push(`/contact-detail/${p.userId}` as any)}
                    android_ripple={{ color: 'rgba(0,0,0,0.06)' }}
                  >
                    {p.avatar ? (
                      <Image source={{ uri: p.avatar }} style={s.participantAvatar} />
                    ) : (
                      <View style={[s.participantAvatar, s.participantAvatarPlaceholder]}>
                        <Text style={s.participantAvatarText}>{(enrichedNames[p.userId] || p.userName || '?')[0]}</Text>
                      </View>
                    )}
                    <View style={s.participantInfo}>
                      <Text style={s.participantName}>{enrichedNames[p.userId] || p.userName || `User ${p.userId}`}</Text>
                      {p.role && <Text style={s.participantRole}>{p.role === 'HOST' ? t('im.meetingRoleHost') : p.role === 'CO_HOST' ? t('im.meetingRoleCoHost') : ''}</Text>}
                    </View>
                    {p.joinStatus === 'JOINED' && (
                      <View style={s.onlineBadge}>
                        <View style={s.onlineDot} />
                      </View>
                    )}
                  </Pressable>
                </View>
              ))}
              {meeting.participants.length > PARTICIPANT_COLLAPSE_LIMIT && (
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
                        : t('meeting.expandParticipants', { n: meeting.participants.length })}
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

        {/* Quick actions */}
        <View style={s.actionGroup}>
          {(meeting.status === 'ENDED' || meeting.status === 'ONGOING') && (
            <Pressable style={s.actionCard} onPress={handleViewSummary}>
              <IconIon name="document-text-outline" size={22} color={Theme.primary} />
              <Text style={s.actionText}>{t('im.meetingSummary')}</Text>
              <IconIon name="chevron-forward" size={16} color="#ccc" />
            </Pressable>
          )}
        </View>
      </ScrollView>

      {/* Bottom actions */}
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

function InfoRow({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <View style={s.infoRow}>
      <IconIon name={icon as any} size={16} color={Theme.textSecondary} />
      <Text style={s.infoLabel}>{label}</Text>
      <Text style={s.infoValue}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: Theme.bgPage },
  center: { justifyContent: 'center', alignItems: 'center' },
  header: { backgroundColor: Theme.bgWhite },
  headerInner: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  navBtn: { width: 32, alignItems: 'flex-start', justifyContent: 'center', zIndex: 1 },
  navBtnCopy: { width: undefined, minWidth: rpx(120), alignItems: 'flex-end' },
  navBtnText: { fontSize: rpx(28), color: Theme.primary, fontWeight: '500' },
  backArrow: { fontSize: 32, lineHeight: 34, color: Theme.textPrimary, fontWeight: '300' },
  headerTitle: {
    flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '600', color: Theme.textPrimary,
  },
  body: { flex: 1, padding: rpx(24) },
  invitedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E6F4FF',
    borderRadius: rpx(12),
    padding: rpx(20),
    marginBottom: rpx(20),
  },
  invitedBannerText: { fontSize: rpx(28), color: '#1890ff', fontWeight: '500', flex: 1 },

  card: {
    backgroundColor: Theme.bgWhite,
    borderRadius: rpx(16),
    padding: rpx(28),
    marginBottom: rpx(20),
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 4,
    elevation: 1,
  },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: rpx(16) },
  meetingTitle: { fontSize: rpx(36), fontWeight: '700', color: Theme.textPrimary, flex: 1 },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rpx(8),
    paddingHorizontal: rpx(14),
    paddingVertical: rpx(6),
    borderRadius: rpx(8),
    marginTop: rpx(4),
  },
  statusDot: { width: rpx(12), height: rpx(12), borderRadius: rpx(6) },
  statusText: { fontSize: rpx(22), fontWeight: '600' },
  desc: { fontSize: rpx(26), color: Theme.textSecondary, marginTop: rpx(12), lineHeight: rpx(40) },

  infoRow: { flexDirection: 'row', alignItems: 'center', gap: rpx(12), paddingVertical: rpx(16) },
  infoLabel: { fontSize: rpx(26), color: Theme.textSecondary, minWidth: rpx(110) },
  infoValue: { fontSize: rpx(26), color: Theme.textPrimary, flex: 1, textAlign: 'right' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: '#f0f0f0' },

  sectionTitle: { fontSize: rpx(28), fontWeight: '600', color: Theme.textPrimary, marginBottom: rpx(12) },
  participantRow: { flexDirection: 'row', alignItems: 'center', gap: rpx(16), paddingVertical: rpx(14) },
  participantAvatar: { width: rpx(60), height: rpx(60), borderRadius: rpx(30) },
  participantAvatarPlaceholder: { backgroundColor: Theme.primary, alignItems: 'center', justifyContent: 'center' },
  participantAvatarText: { fontSize: rpx(24), color: '#fff', fontWeight: '600' },
  participantInfo: { flex: 1, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: rpx(8) },
  participantName: { fontSize: rpx(28), color: Theme.textPrimary, fontWeight: '500', lineHeight: rpx(40) },
  participantRole: { fontSize: rpx(22), color: Theme.textSecondary },
  onlineBadge: { padding: rpx(4) },
  onlineDot: { width: rpx(14), height: rpx(14), borderRadius: rpx(7), backgroundColor: '#27ae60' },
  noParticipantsText: { fontSize: rpx(26), color: Theme.textSecondary, paddingVertical: rpx(8) },
  expandBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rpx(6),
    paddingVertical: rpx(16),
    marginTop: rpx(4),
  },
  expandBtnText: { fontSize: rpx(26), color: Theme.textSecondary, fontWeight: '400' },

  actionGroup: { marginBottom: rpx(20) },
  actionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rpx(12),
    backgroundColor: Theme.bgWhite,
    borderRadius: rpx(16),
    padding: rpx(28),
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 4,
    elevation: 1,
  },
  actionText: { fontSize: rpx(28), color: Theme.primary, flex: 1 },

  bottomBar: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: rpx(24),
    paddingHorizontal: rpx(24),
    paddingTop: rpx(20),
    backgroundColor: Theme.bgWhite,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Theme.border,
  },
  cancelBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#e74c3c',
    borderRadius: rpx(12),
    paddingVertical: rpx(22),
    alignItems: 'center',
  },
  cancelBtnText: { fontSize: rpx(28), color: '#e74c3c', fontWeight: '500' },
  joinBtn: {
    flex: 2,
    backgroundColor: '#4096ff',
    borderRadius: rpx(12),
    paddingVertical: rpx(22),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rpx(10),
  },
  joinBtnText: { fontSize: rpx(28), color: '#fff', fontWeight: '600' },
  emptyText: { fontSize: rpx(28), color: Theme.textSecondary },
});
