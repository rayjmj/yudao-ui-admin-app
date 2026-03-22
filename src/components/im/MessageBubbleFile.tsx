/**
 * IM 文件消息气泡
 */
import React from 'react';
import { Text, Pressable, Linking } from 'react-native';
import { IconIon } from '@/src/platform/IconIon';
import { imRoomStyles as s } from './ImRoomStyles';
import type { RcMessage } from '@/src/services/im/rocketChat';

export type MessageBubbleFileProps = {
  item: RcMessage;
  fileAtts: Array<{ title_link?: string; title?: string }>;
  hasText: boolean;
  imageAttsLength: number;
  audioAttsLength: number;
  self: boolean;
  getRcFileUrl: (path?: string) => string;
  multiSelectMode: boolean;
  toggleSelect: () => void;
  onLongPress: (e?: { nativeEvent?: { pageX?: number; pageY?: number; locationX?: number; locationY?: number } }) => void;
  msgMeasureRef: React.MutableRefObject<Record<string, unknown>>;
  t: (key: string, opts?: { [k: string]: number | string }) => string;
};

export function MessageBubbleFile({
  item,
  fileAtts,
  hasText,
  imageAttsLength,
  audioAttsLength,
  self,
  getRcFileUrl,
  multiSelectMode,
  toggleSelect,
  onLongPress,
  msgMeasureRef,
  t,
}: MessageBubbleFileProps) {
  return (
    <>
      {fileAtts.map((att, i) => {
        const isFirstContent = !hasText && imageAttsLength === 0 && audioAttsLength === 0 && i === 0;
        return (
          <Pressable
            key={`f-${i}`}
            ref={isFirstContent ? (r) => { if (r) msgMeasureRef.current[item._id] = r; } : undefined}
            {...(isFirstContent && { collapsable: false })}
            style={[s.fileBubble, self ? s.bubbleSelf : s.bubbleOther]}
            onPress={multiSelectMode ? toggleSelect : () => Linking.openURL(getRcFileUrl(att.title_link))}
            onLongPress={onLongPress}
            delayLongPress={400}
          >
            <IconIon name="document-outline" size={20} color={self ? '#FFFFFF' : '#666'} />
            <Text style={[s.fileText, self && { color: '#FFFFFF' }]} numberOfLines={2}>
              {att.title || t('im.file')}
            </Text>
          </Pressable>
        );
      })}
    </>
  );
}
