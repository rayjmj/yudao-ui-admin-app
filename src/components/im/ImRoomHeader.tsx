/**
 * IM 聊天室 Header：返回、标题、省略号菜单（群聊/单聊详情）
 */
import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { IconIon } from '@/src/platform/IconIon';
import { imRoomStyles as s } from '@/src/components/im/ImRoomStyles';

export interface ImRoomHeaderProps {
  roomId: string | undefined;
  type: string;
  headerName: string;
  groupMemberNames: string[];
  otherUserId?: string;
  onBack: () => void;
  router: {
    back: () => void;
    push: (path: string | { pathname: string; params?: Record<string, string | number | undefined> }, params?: Record<string, string | number | undefined>) => void;
  };
  t: (key: string, opts?: Record<string, string | number>) => string;
}

export function ImRoomHeader({
  roomId,
  type,
  headerName,
  groupMemberNames,
  otherUserId = '',
  onBack,
  router,
}: ImRoomHeaderProps) {
  const title =
    type === 'p' && groupMemberNames.length > 0
      ? `${headerName}(${groupMemberNames.length})`
      : headerName;

  return (
    <View style={s.header}>
      <TouchableOpacity
        onPress={onBack}
        activeOpacity={0.5}
        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        style={s.headerBack}
      >
        <Text style={s.headerBackIcon}>{'‹'}</Text>
      </TouchableOpacity>
      <Text style={s.headerTitle} numberOfLines={1}>
        {title}
      </Text>
      {type === 'p' ? (
        <TouchableOpacity
          onPress={() =>
            router.push({
              pathname: '/im/group/[roomId]',
              params: { roomId: roomId!, name: headerName },
            })
          }
          style={s.headerBack}
        >
          <IconIon name="ellipsis-horizontal" size={22} color="#333" />
        </TouchableOpacity>
      ) : type === 'd' ? (
        <TouchableOpacity
          onPress={() =>
            router.push({
              pathname: '/im/room-detail',
              params: {
                roomId: roomId!,
                roomType: type,
                name: headerName,
                otherUserId: otherUserId || '',
              },
            } as any)
          }
          style={s.headerBack}
        >
          <IconIon name="ellipsis-horizontal" size={22} color="#333" />
        </TouchableOpacity>
      ) : (
        <View style={s.headerBack} />
      )}
    </View>
  );
}
