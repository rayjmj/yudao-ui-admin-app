import React from 'react';
import { View, Text, Pressable, Modal } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconFA } from '@/src/platform/IconFA';
import { rpx } from '@/constants/theme';
import { cloudStyles } from './CloudStyles';

interface CloudPlusMenuModalProps {
  visible: boolean;
  onClose: () => void;
  onNewFolder: () => void;
  onUploadPhoto: () => void;
  onUploadFile: () => void;
}

export function CloudPlusMenuModal({ visible, onClose, onNewFolder, onUploadPhoto, onUploadFile }: CloudPlusMenuModalProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={cloudStyles.uploadOverlay} onPress={onClose}>
        <Pressable style={[cloudStyles.uploadSheet, { paddingBottom: rpx(20) + insets.bottom }]} onPress={(e) => e.stopPropagation()}>
          <View style={cloudStyles.uploadHandle} />
          <View style={cloudStyles.uploadActions}>
            <Pressable style={cloudStyles.uploadActionItem} onPress={onNewFolder}>
              <View style={[cloudStyles.uploadActionIcon, cloudStyles.uploadActionIconFolder]}>
                <IconFA name="folder" size={rpx(48)} color="#1890ff" />
                <Text style={cloudStyles.uploadActionPlus}>+</Text>
              </View>
              <Text style={cloudStyles.uploadActionLabel}>{t('cloud.newFolder')}</Text>
            </Pressable>
            <Pressable style={cloudStyles.uploadActionItem} onPress={onUploadPhoto}>
              <View style={[cloudStyles.uploadActionIcon, cloudStyles.uploadActionIconPhoto]}>
                <IconFA name="image" size={rpx(48)} color="#52c41a" />
              </View>
              <Text style={cloudStyles.uploadActionLabel}>{t('cloud.uploadPhoto')}</Text>
            </Pressable>
            <Pressable style={cloudStyles.uploadActionItem} onPress={onUploadFile}>
              <View style={[cloudStyles.uploadActionIcon, cloudStyles.uploadActionIconFile]}>
                <IconFA name="file-o" size={rpx(48)} color="#1890ff" />
              </View>
              <Text style={cloudStyles.uploadActionLabel}>{t('cloud.uploadFile')}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
