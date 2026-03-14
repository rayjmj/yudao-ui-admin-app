/**
 * IM 聊天室语音/视频通话选择弹窗
 */
import React from 'react';
import { View, Text, Modal, Pressable, TouchableOpacity } from 'react-native';
import { IconIon } from '@/src/platform/IconIon';
import { imRoomStyles as s } from './ImRoomStyles';

export interface CallTypeSheetProps {
  visible: boolean;
  onClose: () => void;
  onVideoCall: () => void;
  onVoiceCall: () => void;
  canStartGroupCall: boolean;
  callStarting: boolean;
  paddingBottom?: number;
  t: (key: string) => string;
}

export function CallTypeSheet({
  visible,
  onClose,
  onVideoCall,
  onVoiceCall,
  canStartGroupCall,
  callStarting,
  paddingBottom = 12,
  t,
}: CallTypeSheetProps) {
  return (
    <Modal visible={visible} transparent animationType="none">
      <Pressable style={s.callSheetOverlay} onPress={onClose} />
      <View style={[s.callSheetPanel, { paddingBottom }]}>
        <TouchableOpacity style={s.callSheetItem} onPress={onVideoCall} disabled={callStarting}>
          <IconIon name="videocam-outline" size={24} color="#000" style={s.callSheetIcon} />
          <Text style={s.callSheetLabel}>{t('im.videoCall')}</Text>
        </TouchableOpacity>
        <View style={s.callSheetDivider} />
        <TouchableOpacity style={s.callSheetItem} onPress={onVoiceCall} disabled={callStarting}>
          <IconIon name="call-outline" size={24} color="#000" style={s.callSheetIcon} />
          <Text style={s.callSheetLabel}>{t('im.voiceCall')}</Text>
        </TouchableOpacity>
        <View style={s.callSheetDivider} />
        <TouchableOpacity style={s.callSheetItem} onPress={onClose} disabled={callStarting}>
          <Text style={[s.callSheetLabel, s.callSheetCancel]}>{t('im.callTypeSheetCancel')}</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
}
