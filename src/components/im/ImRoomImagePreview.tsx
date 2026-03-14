import React from 'react';
import { View, Text, Modal, Pressable, Image } from 'react-native';
import { imRoomStyles as s } from './ImRoomStyles';

interface ImRoomImagePreviewProps {
  previewUrl: string;
  onClose: () => void;
  t: (key: string) => string;
}

export function ImRoomImagePreview({ previewUrl, onClose, t }: ImRoomImagePreviewProps) {
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={s.previewOverlay} onPress={onClose}>
        <Image
          source={{ uri: previewUrl }}
          style={s.previewImage}
          resizeMode="contain"
        />
        <Text style={s.previewHint}>{t('im.previewHint')}</Text>
      </Pressable>
    </Modal>
  );
}
