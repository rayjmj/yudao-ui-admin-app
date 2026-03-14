import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { IconIon } from '@/src/platform/IconIon';
import { imRoomStyles as s } from './ImRoomStyles';
import type { RcMessage } from '@/src/services/im/rocketChat';

interface ImRoomQuotedBarProps {
  quotedMsg: RcMessage;
  onClose: () => void;
  t: (key: string) => string;
}

export function ImRoomQuotedBar({ quotedMsg, onClose, t }: ImRoomQuotedBarProps) {
  const displayText = quotedMsg.msg || (quotedMsg.attachments?.length ? '[图片/文件]' : '');
  return (
    <View style={s.quotedBar}>
      <View style={s.quotedContent}>
        <Text style={s.quotedLabel}>{t('im.quote')}</Text>
        <Text style={s.quotedText} numberOfLines={1}>
          {displayText}
        </Text>
      </View>
      <TouchableOpacity onPress={onClose} style={s.quotedClose}>
        <IconIon name="close-circle" size={22} color="#999" />
      </TouchableOpacity>
    </View>
  );
}
