/**
 * 下载任务详情弹窗
 */
import React from 'react';
import { Modal, View, Text, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconFA } from '@/src/platform/IconFA';
import { rpx } from '@/constants/theme';
import { formatFileSize } from '@/src/services/cloud/constants';
import { fmtDate, getExtFromName, isMediaFile } from '@/src/features/cloud/cloudUtils';
import { cloudStyles } from './CloudStyles';
import type { TransferTask } from '@/src/features/cloud/cloudConstants';

type TransferDetailModalProps = {
  visible: boolean;
  task: TransferTask | null;
  onClose: () => void;
  onOpenWithThirdParty: (task: TransferTask) => void;
  onSaveToAlbum: (task: TransferTask) => void;
  bottomInset: number;
};

export function TransferDetailModal({
  visible,
  task,
  onClose,
  onOpenWithThirdParty,
  onSaveToAlbum,
  bottomInset,
}: TransferDetailModalProps) {
  const { t } = useTranslation();
  if (!task) return null;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <Pressable style={cloudStyles.actionSheetOverlay} onPress={onClose}>
        <Pressable style={[cloudStyles.actionSheetSheet, { paddingBottom: rpx(24) + bottomInset }]} onPress={(e) => e.stopPropagation()}>
          <View style={cloudStyles.uploadHandle} />
          <View style={cloudStyles.transferDetailInfo}>
            <View style={cloudStyles.transferDetailRow}>
              <Text style={cloudStyles.transferDetailLabel}>{t('cloud.name')}</Text>
              <Text style={cloudStyles.transferDetailValue} numberOfLines={2}>{task.fileName}</Text>
            </View>
            <View style={cloudStyles.transferDetailRow}>
              <Text style={cloudStyles.transferDetailLabel}>{t('cloud.extension')}</Text>
              <Text style={cloudStyles.transferDetailValue}>{getExtFromName(task.fileName) || '-'}</Text>
            </View>
            <View style={cloudStyles.transferDetailRow}>
              <Text style={cloudStyles.transferDetailLabel}>{t('cloud.location')}</Text>
              <Text style={cloudStyles.transferDetailValue}>{t('cloud.localAlbum')}</Text>
            </View>
            <View style={cloudStyles.transferDetailRow}>
              <Text style={cloudStyles.transferDetailLabel}>{t('cloud.size')}</Text>
              <Text style={cloudStyles.transferDetailValue}>{task.fileSize != null ? formatFileSize(task.fileSize) : '-'}</Text>
            </View>
            <View style={cloudStyles.transferDetailRow}>
              <Text style={cloudStyles.transferDetailLabel}>{t('cloud.downloadTime')}</Text>
              <Text style={cloudStyles.transferDetailValue}>{fmtDate(task.addTime)}</Text>
            </View>
          </View>
          <View style={cloudStyles.actionSheetDivider} />
          <Pressable style={cloudStyles.transferDetailActionBtn} onPress={() => onOpenWithThirdParty(task)}>
            <IconFA name="external-link" size={rpx(36)} color="#333" style={cloudStyles.actionSheetBtnIcon} />
            <Text style={cloudStyles.actionSheetBtnText}>{t('cloud.openWithThirdParty')}</Text>
          </Pressable>
          {isMediaFile(task.fileName) && (
            <>
              <View style={cloudStyles.actionSheetDivider} />
              <Pressable style={cloudStyles.transferDetailActionBtn} onPress={() => onSaveToAlbum(task)}>
                <IconFA name="picture-o" size={rpx(36)} color="#333" style={cloudStyles.actionSheetBtnIcon} />
                <Text style={cloudStyles.actionSheetBtnText}>{t('cloud.saveToAlbum')}</Text>
              </Pressable>
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
