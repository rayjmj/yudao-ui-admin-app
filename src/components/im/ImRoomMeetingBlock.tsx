/**
 * IM 聊天室关联会议块
 */
import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import type { MeetingResp } from '@/src/services/meeting/online';
import { imRoomStyles as s } from '@/src/components/im/ImRoomStyles';

export interface ImRoomMeetingBlockProps {
  meetings: MeetingResp[];
  effectiveRoomId: string;
  router: {
    push: (path: string | { pathname: string; params?: Record<string, string | number | undefined> }, params?: Record<string, string | number | undefined>) => void;
  };
  t: (key: string, opts?: Record<string, string | number>) => string;
}

export function ImRoomMeetingBlock({
  meetings,
  effectiveRoomId,
  router,
  t,
}: ImRoomMeetingBlockProps) {
  return (
    <View style={s.membersBlockTop}>
      <Text style={s.systemMsgText}>{t('im.relatedMeetings')}:</Text>
      {meetings.slice(0, 3).map((m) => (
        <TouchableOpacity
          key={m.id}
          style={{
            marginTop: 4,
            paddingVertical: 4,
            paddingHorizontal: 8,
            backgroundColor: 'rgba(64,158,255,0.15)',
            borderRadius: 6,
          }}
          onPress={() =>
            router.push({
              pathname: '/meeting/online-detail',
              params: { id: String(m.id) },
            })
          }
        >
          <Text
            style={[s.systemMsgText, { color: '#409eff', fontSize: 13 }]}
            numberOfLines={1}
          >
            {m.title} · {m.status}
          </Text>
        </TouchableOpacity>
      ))}
      {meetings.length > 3 && (
        <TouchableOpacity
          style={{ marginTop: 4 }}
          onPress={() =>
            router.push({
              pathname: '/meeting/online-list',
              params: { conversationRid: effectiveRoomId },
            })
          }
        >
          <Text style={[s.systemMsgText, { color: '#409eff', fontSize: 12 }]}>
            {t('im.viewAllMeetings')}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}
