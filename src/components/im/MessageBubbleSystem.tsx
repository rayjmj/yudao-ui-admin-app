/**
 * IM 系统消息组件（群创建、撤回、群通话、单聊通话、会议邀请等）
 */
import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { IconIon } from '@/src/platform/IconIon';
import { formatTimeDivider, needTimeDivider } from '@/src/features/im/roomUtils';
import { RECALL_EDIT_MAX_AGE_MS } from '@/src/features/im/roomConstants';
import { imRoomStyles as s } from './ImRoomStyles';
import type { RcMessage } from '@/src/services/im/rocketChat';

export type MessageBubbleSystemProps = {
  item: RcMessage;
  index: number;
  messages: RcMessage[];
  groupMemberNames: string[];
  endedCallIds: Set<number>;
  t: (key: string, opts?: { [k: string]: number | string }) => string;
  router: { push: (params: { pathname: string; params?: Record<string, string> }) => void };
  onReEdit: (text: string) => void;
  onJoinGroupCall: (callId: number, mode: 'audio' | 'video') => void;
};

export function MessageBubbleSystem({
  item,
  index,
  messages,
  groupMemberNames,
  endedCallIds,
  t,
  router,
  onReEdit,
  onJoinGroupCall,
}: MessageBubbleSystemProps) {
  const showTime = needTimeDivider(messages, index);

  if (item.t === 'room_created') {
    const systemText =
      groupMemberNames.length > 0
        ? t('im.groupMembersFormat', { names: groupMemberNames.join('、') })
        : t('im.groupCreated');
    return (
      <View>
        {showTime && (
          <View style={s.timeDivider}>
            <Text style={s.timeDividerText}>{formatTimeDivider(item.ts, t)}</Text>
          </View>
        )}
        <View style={s.systemMsgWrap}>
          <Text style={s.systemMsgText}>{systemText}</Text>
        </View>
      </View>
    );
  }

  if (item.t === 'recalled') {
    const recalledAt = (item as RcMessage & { recalledAt?: string }).recalledAt;
    const within3Min = recalledAt && Date.now() - new Date(recalledAt).getTime() <= RECALL_EDIT_MAX_AGE_MS;
    return (
      <View>
        {showTime && (
          <View style={s.timeDivider}>
            <Text style={s.timeDividerText}>{formatTimeDivider(item.ts, t)}</Text>
          </View>
        )}
        <View style={[s.systemMsgWrap, { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' }]}>
          <Text style={s.systemMsgText}>{t('im.recallMessage')}</Text>
          {within3Min && (
            <>
              <Text style={s.systemMsgText}> </Text>
              <Pressable onPress={() => onReEdit(item.msg || '')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Text style={s.recallReEditText}>{t('im.reEdit')}</Text>
              </Pressable>
            </>
          )}
        </View>
      </View>
    );
  }

  if (item.t === 'group_call_started') {
    const extra = item.extra;
    const gcCallId = Number(extra?.callId ?? 0);
    const gcMode = extra?.mode === 'video' ? 'video' : 'audio';
    const callerName = item.u?.name || item.u?.username || '?';
    const ended = endedCallIds.has(gcCallId);
    return (
      <View>
        {showTime && (
          <View style={s.timeDivider}>
            <Text style={s.timeDividerText}>{formatTimeDivider(item.ts, t)}</Text>
          </View>
        )}
        {ended ? (
          <View style={[s.groupCallCard, { opacity: 0.6 }]}>
            <View style={s.groupCallCardIcon}>
              <IconIon name={gcMode === 'video' ? 'videocam' : 'call'} size={24} color="#999" />
            </View>
            <View style={s.groupCallCardContent}>
              <Text style={[s.groupCallCardTitle, { color: '#999' }]}>{t('im.groupCallEnded')}</Text>
              <Text style={s.groupCallCardSub}>{callerName} {t('im.initiated')}</Text>
            </View>
          </View>
        ) : (
          <Pressable style={s.groupCallCard} onPress={() => onJoinGroupCall(gcCallId, gcMode)}>
            <View style={s.groupCallCardIcon}>
              <IconIon name={gcMode === 'video' ? 'videocam' : 'call'} size={24} color="#07c160" />
            </View>
            <View style={s.groupCallCardContent}>
              <Text style={s.groupCallCardTitle}>
                {gcMode === 'video' ? t('im.groupVideoCallInProgress') : t('im.groupCallInProgress')}
              </Text>
              <Text style={s.groupCallCardSub}>{callerName} {t('im.initiated')}</Text>
            </View>
            <IconIon name="chevron-forward" size={18} color="#999" />
          </Pressable>
        )}
      </View>
    );
  }

  if (item.t === 'group_call_ended') {
    return (
      <View>
        {showTime && (
          <View style={s.timeDivider}>
            <Text style={s.timeDividerText}>{formatTimeDivider(item.ts, t)}</Text>
          </View>
        )}
        <View style={s.systemMsgWrap}>
          <Text style={s.systemMsgText}>{t('im.groupCallEnded')}</Text>
        </View>
      </View>
    );
  }

  if (item.t === 'call_started') {
    const extra = item.extra;
    const callMode = extra?.mode === 'video' ? 'video' : 'audio';
    const callerName = item.u?.name || item.u?.username || '?';
    const callLabel = callMode === 'video' ? t('im.videoCallMsg') : t('im.voiceCallMsg');
    const cId = Number(extra?.callId ?? 0);
    const ended = endedCallIds.has(cId);
    return (
      <View>
        {showTime && (
          <View style={s.timeDivider}>
            <Text style={s.timeDividerText}>{formatTimeDivider(item.ts, t)}</Text>
          </View>
        )}
        <View style={[s.groupCallCard, ended && { opacity: 0.6 }]}>
          <View style={s.groupCallCardIcon}>
            <IconIon name={callMode === 'video' ? 'videocam' : 'call'} size={24} color={ended ? '#999' : '#07c160'} />
          </View>
          <View style={s.groupCallCardContent}>
            <Text style={[s.groupCallCardTitle, ended && { color: '#999' }]}>
              {ended ? t('im.callEnded') : callLabel}
            </Text>
            <Text style={s.groupCallCardSub}>{callerName} {t('im.initiated')}</Text>
          </View>
        </View>
      </View>
    );
  }

  if (item.t === 'call_ended') {
    const extra = item.extra;
    const durationSec = typeof extra?.duration === 'number' ? extra.duration : 0;
    const durationStr =
      durationSec > 0
        ? `${Math.floor(durationSec / 60)}:${String(durationSec % 60).padStart(2, '0')}`
        : '';
    const durationText =
      durationStr ? ` · ${t('im.callEndedDuration', { duration: durationStr })}` : '';
    return (
      <View>
        {showTime && (
          <View style={s.timeDivider}>
            <Text style={s.timeDividerText}>{formatTimeDivider(item.ts, t)}</Text>
          </View>
        )}
        <View style={s.systemMsgWrap}>
          <Text style={s.systemMsgText}>
            {t('im.callEnded')}
            {durationText}
          </Text>
        </View>
      </View>
    );
  }

  if (item.t === 'call_missed') {
    const extra = item.extra;
    const callMode = extra?.mode === 'video' ? 'video' : 'audio';
    const callerName = item.u?.name || item.u?.username || '?';
    return (
      <View>
        {showTime && (
          <View style={s.timeDivider}>
            <Text style={s.timeDividerText}>{formatTimeDivider(item.ts, t)}</Text>
          </View>
        )}
        <View style={[s.groupCallCard, { opacity: 0.6 }]}>
          <View style={s.groupCallCardIcon}>
            <IconIon name={callMode === 'video' ? 'videocam' : 'call'} size={24} color="#999" />
          </View>
          <View style={s.groupCallCardContent}>
            <Text style={[s.groupCallCardTitle, { color: '#999' }]}>{t('im.callMissed')}</Text>
            <Text style={s.groupCallCardSub}>{callerName} {t('im.initiated')}</Text>
          </View>
        </View>
      </View>
    );
  }

  if (item.t === 'meeting_invite') {
    const extra = item.extra;
    const meetingId = Number(extra?.meetingId ?? 0);
    const inviterName = (extra?.inviterName as string) || item.u?.name || item.u?.username || '?';
    const meetingTitle = (extra?.meetingTitle as string) || t('im.meeting');
    const inviterId = Number(extra?.inviterId ?? 0);
    return (
      <View>
        {showTime && (
          <View style={s.timeDivider}>
            <Text style={s.timeDividerText}>{formatTimeDivider(item.ts, t)}</Text>
          </View>
        )}
        <Pressable
          style={s.groupCallCard}
          onPress={() => {
            if (meetingId > 0) {
              router.push({
                pathname: '/meeting/online-detail',
                params: inviterId > 0 ? { id: String(meetingId), invitedBy: String(inviterId) } : { id: String(meetingId) },
              });
            }
          }}
        >
          <View style={s.groupCallCardIcon}>
            <IconIon name="videocam" size={24} color="#1890ff" />
          </View>
          <View style={s.groupCallCardContent}>
            <Text style={s.groupCallCardTitle}>{t('im.meetingInviteTitle')}</Text>
            <Text style={s.groupCallCardSub}>
              {inviterName} {t('im.invitedToJoinMeetingShort', { title: meetingTitle })}
            </Text>
          </View>
          {meetingId > 0 && (
            <Text style={s.meetingInviteJoinText}>{t('im.joinMeeting')}</Text>
          )}
        </Pressable>
      </View>
    );
  }

  return null;
}
