/**
 * IM 聊天室群通话来电横幅
 */
import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { IconIon } from '@/src/platform/IconIon';
import { imRoomStyles as s } from './ImRoomStyles';

export interface GroupCallBannerProps {
  callId: number;
  mode: 'audio' | 'video';
  callerName: string;
  onJoin: () => void;
  onDismiss: () => void;
  t: (key: string, opts?: { [k: string]: string }) => string;
}

export function GroupCallBanner({ callId, mode, callerName, onJoin, onDismiss, t }: GroupCallBannerProps) {
  return (
    <Pressable style={s.groupCallBanner} onPress={onJoin}>
      <View style={s.groupCallBannerIcon}>
        <IconIon
          name={mode === 'video' ? 'videocam' : 'call'}
          size={20}
          color="#fff"
        />
      </View>
      <View style={s.groupCallBannerContent}>
        <Text style={s.groupCallBannerTitle}>
          {t('im.incomingGroupCallDesc', {
            name: callerName,
            mode: mode === 'video' ? t('im.videoCall') : t('im.voiceCall'),
          })}
        </Text>
        <Text style={s.groupCallBannerSub}>{t('im.tapToJoinGroupCall')}</Text>
      </View>
      <Pressable onPress={onDismiss} hitSlop={8}>
        <IconIon name="close" size={18} color="rgba(255,255,255,0.7)" />
      </Pressable>
    </Pressable>
  );
}
