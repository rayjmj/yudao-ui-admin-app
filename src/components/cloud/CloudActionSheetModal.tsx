/**
 * 文件/文件夹操作弹窗（底部弹窗）
 */
import React from 'react';
import { Modal, View, Text, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconFA } from '@/src/platform/IconFA';
import { rpx } from '@/constants/theme';
import { cloudStyles } from './CloudStyles';
import type { ActionSheetState } from '@/src/hooks/cloud/useCloudModals';

type CloudActionSheetModalProps = {
  visible: boolean;
  actionSheet: ActionSheetState | null;
  onClose: () => void;
  bottomInset: number;
};

export function CloudActionSheetModal({
  visible,
  actionSheet,
  onClose,
  bottomInset,
}: CloudActionSheetModalProps) {
  if (!actionSheet) return null;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <Pressable style={cloudStyles.actionSheetOverlay} onPress={onClose}>
        <Pressable style={[cloudStyles.actionSheetSheet, { paddingBottom: rpx(24) + bottomInset }]} onPress={(e) => e.stopPropagation()}>
          <View style={cloudStyles.uploadHandle} />
          <View style={cloudStyles.actionSheetHeader}>
            {actionSheet.titleIcon && (
              <IconFA
                name={actionSheet.titleIcon}
                size={rpx(44)}
                color={actionSheet.titleIconColor || '#8c8c8c'}
                style={cloudStyles.actionSheetTitleIcon}
              />
            )}
            <Text style={cloudStyles.actionSheetTitle} numberOfLines={2}>{actionSheet.title}</Text>
          </View>
          <View style={cloudStyles.actionSheetActions}>
            {actionSheet.buttons.map((btn, i) => {
              const isDestructive = btn.style === 'destructive';
              const iconColor = isDestructive ? '#ff4d4f' : '#333';
              return (
                <React.Fragment key={i}>
                  {i > 0 && <View style={cloudStyles.actionSheetDivider} />}
                  <Pressable
                    style={[cloudStyles.actionSheetBtn, isDestructive && cloudStyles.actionSheetBtnDestructive]}
                    onPress={btn.onPress}
                  >
                    {btn.icon && (
                      <IconFA name={btn.icon} size={rpx(36)} color={iconColor} style={cloudStyles.actionSheetBtnIcon} />
                    )}
                    <Text style={[cloudStyles.actionSheetBtnText, isDestructive && cloudStyles.actionSheetBtnTextDestructive]}>
                      {btn.text}
                    </Text>
                  </Pressable>
                </React.Fragment>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
