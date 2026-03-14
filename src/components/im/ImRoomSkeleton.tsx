/**
 * IM 聊天室加载骨架：6 行气泡 + ActivityIndicator
 */
import React from 'react';
import { View, ActivityIndicator } from 'react-native';
import { imRoomStyles as s } from '@/src/components/im/ImRoomStyles';

export function ImRoomSkeleton() {
  return (
    <View style={s.skeletonWrap}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <View
          key={i}
          style={[
            s.skeletonRow,
            i % 2 === 0 ? s.skeletonRowRight : s.skeletonRowLeft,
          ]}
        >
          <View
            style={[
              s.skeletonBubble,
              i % 2 === 0 ? s.skeletonBubbleSelf : s.skeletonBubbleOther,
            ]}
          />
        </View>
      ))}
      <ActivityIndicator size="small" color="#ccc" style={{ marginTop: 12 }} />
    </View>
  );
}
