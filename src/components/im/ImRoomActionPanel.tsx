/**
 * IM 聊天室加号操作面板（图片、相机、文件、通话、会议）
 */
import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { IconIon } from '@/src/platform/IconIon';
import { imRoomStyles as s } from './ImRoomStyles';

export interface ImRoomActionPanelProps {
  actionItems: { icon: string; label: string; onPress: () => void }[];
  paddingBottom?: number;
}

export function ImRoomActionPanel({ actionItems, paddingBottom = 16 }: ImRoomActionPanelProps) {
  return (
    <View style={[s.actionPanel, { paddingBottom }]}>
      <View style={s.actionGrid}>
        {actionItems.map((item) => (
          <Pressable key={item.label} style={s.actionItem} onPress={item.onPress}>
            <View style={s.actionIconWrap}>
              <IconIon name={item.icon} size={28} color="#333" />
            </View>
            <Text style={s.actionLabel}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
