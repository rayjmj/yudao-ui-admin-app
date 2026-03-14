/**
 * IM 图片消息气泡
 */
import React from 'react';
import { View, Image, Pressable } from 'react-native';
import { imRoomStyles as s } from './ImRoomStyles';
import type { RcMessage } from '@/src/services/im/rocketChat';

export type MessageBubbleImageProps = {
  item: RcMessage;
  imageAtts: Array<{ image_url?: string }>;
  hasText: boolean;
  getRcImageSource: (path?: string) => { uri: string } | undefined;
  getRcFileUrl: (path?: string) => string;
  setPreviewUrl: (url: string | null) => void;
  multiSelectMode: boolean;
  toggleSelect: () => void;
  onLongPress: (e?: { nativeEvent?: { pageX?: number; pageY?: number; locationX?: number; locationY?: number } }) => void;
  msgMeasureRef: React.MutableRefObject<Record<string, unknown>>;
};

export function MessageBubbleImage({
  item,
  imageAtts,
  hasText,
  getRcImageSource,
  getRcFileUrl,
  setPreviewUrl,
  multiSelectMode,
  toggleSelect,
  onLongPress,
  msgMeasureRef,
}: MessageBubbleImageProps) {
  return (
    <>
      {imageAtts.map((att, i) => {
        const src = getRcImageSource(att.image_url);
        if (!src) return null;
        const isFirst = !hasText && i === 0;
        return (
          <Pressable
            key={`img-${i}`}
            ref={isFirst ? (r) => { if (r) msgMeasureRef.current[item._id] = r; } : undefined}
            {...(isFirst && { collapsable: false })}
            onPress={multiSelectMode ? toggleSelect : () => setPreviewUrl(getRcFileUrl(att.image_url))}
            onLongPress={onLongPress}
            delayLongPress={400}
            style={!isFirst && { marginTop: 4 }}
          >
            <Image source={src} style={s.imgAtt} resizeMode="cover" />
          </Pressable>
        );
      })}
    </>
  );
}
