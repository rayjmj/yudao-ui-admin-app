/**
 * IM 聊天室空列表 / 加载失败状态
 */
import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { imRoomStyles as s } from '@/src/components/im/ImRoomStyles';

export interface ImRoomListEmptyProps {
  loadFailed: boolean;
  loadHistory: () => void;
  t: (key: string) => string;
}

export function ImRoomListEmpty({
  loadFailed,
  loadHistory,
  t,
}: ImRoomListEmptyProps) {
  return (
    <View style={s.centered}>
      {loadFailed ? (
        <TouchableOpacity onPress={() => loadHistory()} style={{ padding: 12 }}>
          <Text style={s.emptyText}>{t('im.loadFailed')}</Text>
          <Text
            style={[s.emptyText, { marginTop: 4, fontSize: 13, color: '#1890ff' }]}
          >
            {t('im.tapRetry')}
          </Text>
        </TouchableOpacity>
      ) : (
        <Text style={s.emptyText}>{t('im.noMessages')}</Text>
      )}
    </View>
  );
}
