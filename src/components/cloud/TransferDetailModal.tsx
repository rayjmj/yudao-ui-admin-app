/**
 * 下载任务详情弹窗
 *
 * 职责：纯 UI 展示 + 触发回调。加载/进度状态由自身管理。
 * 弹窗关闭由 hook 控制（操作完成后才关），不自行关闭。
 */
import React, { useState, useCallback, useEffect } from 'react';
import { Modal, View, Text, Pressable, ActivityIndicator } from 'react-native';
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
  onOpenWithThirdParty: (task: TransferTask, onProgress: (pct: number) => void) => Promise<void>;
  onSaveToAlbum: (task: TransferTask, onProgress: (pct: number) => void) => Promise<void>;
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
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);

  // 弹窗每次打开时重置状态
  useEffect(() => {
    if (visible) {
      setBusy(false);
      setProgress(null);
    }
  }, [visible]);

  const onProgress = useCallback((pct: number) => setProgress(pct), []);

  if (!task) return null;

  const doAction = async (action: (task: TransferTask, onProgress: (pct: number) => void) => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setProgress(null);
    try {
      await action(task, onProgress);
    } catch {
      // hook 内部已处理错误提示
    }
    // 不在这里重置 busy/progress，弹窗关闭后 useEffect 会重置
  };

  const progressText = progress != null && progress < 100
    ? `${t('cloud.downloadingFile')} ${progress}%`
    : busy ? t('cloud.preparing') : null;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={busy ? undefined : onClose}>
      <Pressable style={cloudStyles.actionSheetOverlay} onPress={busy ? undefined : onClose}>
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
          <Pressable
            style={[cloudStyles.transferDetailActionBtn, busy && { opacity: 0.5 }]}
            onPress={() => doAction(onOpenWithThirdParty)}
            disabled={busy}
          >
            {busy && progressText ? (
              <ActivityIndicator size="small" color="#1890ff" style={cloudStyles.actionSheetBtnIcon} />
            ) : (
              <IconFA name="external-link" size={rpx(36)} color="#333" style={cloudStyles.actionSheetBtnIcon} />
            )}
            <Text style={cloudStyles.actionSheetBtnText}>
              {progressText ?? t('cloud.openWithThirdParty')}
            </Text>
          </Pressable>

          {isMediaFile(task.fileName) && (
            <>
              <View style={cloudStyles.actionSheetDivider} />
              <Pressable
                style={[cloudStyles.transferDetailActionBtn, busy && { opacity: 0.5 }]}
                onPress={() => doAction(onSaveToAlbum)}
                disabled={busy}
              >
                {busy && progressText ? (
                  <ActivityIndicator size="small" color="#1890ff" style={cloudStyles.actionSheetBtnIcon} />
                ) : (
                  <IconFA name="picture-o" size={rpx(36)} color="#333" style={cloudStyles.actionSheetBtnIcon} />
                )}
                <Text style={cloudStyles.actionSheetBtnText}>
                  {progressText ?? t('cloud.saveToAlbum')}
                </Text>
              </Pressable>
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
