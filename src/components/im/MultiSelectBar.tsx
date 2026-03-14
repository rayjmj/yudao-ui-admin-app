/**
 * IM 聊天室多选模式底部栏（取消、删除、转发）
 */
import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { imRoomStyles as s } from './ImRoomStyles';

export interface MultiSelectBarProps {
  selectedCount: number;
  onCancel: () => void;
  onDelete: () => void;
  onForward: () => void;
  paddingBottom?: number;
  t: (key: string, opts?: { [k: string]: number }) => string;
}

export function MultiSelectBar({
  selectedCount,
  onCancel,
  onDelete,
  onForward,
  paddingBottom = 12,
  t,
}: MultiSelectBarProps) {
  return (
    <View style={[s.multiSelectBar, { paddingBottom }]}>
      <TouchableOpacity style={s.multiSelectBtn} onPress={onCancel}>
        <Text style={s.multiSelectBtnText}>{t('common.cancel')}</Text>
      </TouchableOpacity>
      <Text style={s.multiSelectCount}>{t('im.selectedCount', { n: selectedCount })}</Text>
      <TouchableOpacity style={[s.multiSelectBtn, s.multiSelectBtnPrimary]} onPress={onDelete}>
        <Text style={[s.multiSelectBtnText, { color: '#fff' }]}>{t('im.delete')}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[s.multiSelectBtn, s.multiSelectBtnPrimary]} onPress={onForward}>
        <Text style={[s.multiSelectBtnText, { color: '#fff' }]}>{t('im.forward')}</Text>
      </TouchableOpacity>
    </View>
  );
}
