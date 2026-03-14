import React from 'react';
import { View, Text, Pressable, Modal, StyleSheet } from 'react-native';
import { IconFA } from '@/src/platform/IconFA';
import { attendanceStyles } from '@/src/features/attendance/attendanceStyles';
import { COLORS } from '@/src/features/attendance/attendanceConstants';

export type PhotoSheetProps = {
  visible: boolean;
  onClose: () => void;
  onTakePhoto: () => void;
  onPickFromAlbum: () => void;
  onCancel: () => void;
  t: (k: string) => string;
  insetsBottom: number;
};

export function PhotoSheet({
  visible,
  onClose,
  onTakePhoto,
  onPickFromAlbum,
  onCancel,
  t,
  insetsBottom,
}: PhotoSheetProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={attendanceStyles.sheetOverlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            attendanceStyles.sheetPanel,
            { paddingBottom: Math.max(insetsBottom, 16) },
          ]}
        >
          <View style={attendanceStyles.sheetHandle} />
          <Pressable style={attendanceStyles.sheetItem} onPress={onTakePhoto}>
            <IconFA name="camera" size={18} color={COLORS.TEXT_PRIMARY} />
            <Text style={attendanceStyles.sheetItemText}>{t('attendance.takePhoto')}</Text>
          </Pressable>
          <Pressable style={attendanceStyles.sheetItem} onPress={onPickFromAlbum}>
            <IconFA name="image" size={18} color={COLORS.TEXT_PRIMARY} />
            <Text style={attendanceStyles.sheetItemText}>{t('attendance.pickFromAlbum')}</Text>
          </Pressable>
          <View style={attendanceStyles.sheetDivider} />
          <Pressable style={attendanceStyles.sheetItem} onPress={onCancel}>
            <Text style={attendanceStyles.sheetCancelText}>{t('settings.cancel')}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
