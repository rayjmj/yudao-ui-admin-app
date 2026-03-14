/**
 * 创建在线会议页头
 */
import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { onlineCreateStyles as s } from '@/src/features/meeting/onlineCreateStyles';

type Props = {
  title: string;
  topInset: number;
};

export function OnlineMeetingCreateHeader({ title, topInset }: Props) {
  const router = useAppRouter();
  return (
    <View style={[s.header, { paddingTop: topInset }]}>
      <View style={s.headerInner}>
        <TouchableOpacity
          onPress={() => router.back()}
          activeOpacity={0.5}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={s.backBtn}
        >
          <Text style={s.backArrow}>{'‹'}</Text>
        </TouchableOpacity>
        <Text style={s.headerTitle}>{title}</Text>
        <View style={s.backBtn} />
      </View>
    </View>
  );
}
