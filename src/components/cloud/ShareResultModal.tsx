/**
 * 分享结果弹窗：复制链接、提取码
 */
import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconFA } from '@/src/platform/IconFA';
import { Theme, rpx } from '@/constants/theme';
import { buildShareUrl } from '@/src/services/cloud/share';
import { getFileIcon } from '@/src/features/cloud/cloudUtils';
import { cloudStyles } from './CloudStyles';
import type { CloudShareVO } from '@/src/services/cloud/share';

export type CopyFeedback = 'link' | 'pwd' | 'all' | 'link_fail' | 'pwd_fail' | 'all_fail' | null;

type ShareResultModalProps = {
  visible: boolean;
  share: CloudShareVO | null;
  copyFeedback: CopyFeedback;
  onClose: () => void;
  onGoToShares: () => void;
  onCopyLink: () => void;
  onCopyExtractCode: () => void;
  onCopyAll: () => void;
};

export function ShareResultModal({
  visible,
  share,
  copyFeedback,
  onClose,
  onGoToShares,
  onCopyLink,
  onCopyExtractCode,
  onCopyAll,
}: ShareResultModalProps) {
  const { t } = useTranslation();
  if (!visible || !share) return null;

  return (
    <Pressable style={cloudStyles.modalMask} onPress={onClose}>
      <Pressable style={[cloudStyles.modal, cloudStyles.shareModal, cloudStyles.shareResultModal]} onPress={(e) => e.stopPropagation()}>
        <View style={cloudStyles.shareSuccessIconWrap}>
          <IconFA name="check-circle" size={rpx(64)} color={Theme.primary} />
        </View>
        <Text style={cloudStyles.shareResultTitle}>{t('cloud.shareCreateSuccess')}</Text>
        <View style={cloudStyles.shareFileCard}>
          <IconFA
            name={share.resourceType === 2 ? 'folder' : getFileIcon(share.resourceName).icon}
            size={rpx(32)}
            color={share.resourceType === 2 ? '#8B7355' : getFileIcon(share.resourceName).color}
          />
          <Text style={cloudStyles.shareFileName} numberOfLines={1}>{share.resourceName}</Text>
        </View>
        <View style={cloudStyles.shareResultBlock}>
          <Text style={cloudStyles.shareResultLabel}>{t('cloud.shareLink')}</Text>
          <View style={cloudStyles.shareResultField}>
            <Text style={cloudStyles.shareResultValue} numberOfLines={1} ellipsizeMode="tail" selectable>
              {buildShareUrl(share.shareCode)}
            </Text>
            <Pressable
              style={[cloudStyles.shareCopyBtn, copyFeedback === 'link' && cloudStyles.shareCopyBtnDone, copyFeedback === 'link' && cloudStyles.shareCopyBtnDisabled]}
              onPress={onCopyLink}
              disabled={copyFeedback === 'link'}
            >
              <Text style={cloudStyles.shareCopyText}>
                {copyFeedback === 'link' ? t('cloud.copied') : copyFeedback === 'link_fail' ? t('cloud.copyFailed') : t('cloud.copy')}
              </Text>
            </Pressable>
          </View>
        </View>
        {share.password && (
          <View style={cloudStyles.shareResultBlock}>
            <Text style={cloudStyles.shareResultLabel}>{t('cloud.extractCode')}</Text>
            <View style={cloudStyles.shareResultField}>
              <Text style={[cloudStyles.shareResultValue, cloudStyles.shareResultPwd]} selectable>{share.password}</Text>
              <Pressable
                style={[cloudStyles.shareCopyBtn, copyFeedback === 'pwd' && cloudStyles.shareCopyBtnDone, copyFeedback === 'pwd' && cloudStyles.shareCopyBtnDisabled]}
                onPress={onCopyExtractCode}
                disabled={copyFeedback === 'pwd'}
              >
                <Text style={cloudStyles.shareCopyText}>
                  {copyFeedback === 'pwd' ? t('cloud.copied') : copyFeedback === 'pwd_fail' ? t('cloud.copyFailed') : t('cloud.copy')}
                </Text>
              </Pressable>
            </View>
          </View>
        )}
        {share.password && (
          <Pressable
            style={[cloudStyles.shareCopyAllBtn, copyFeedback === 'all' && cloudStyles.shareCopyBtnDone, copyFeedback === 'all' && cloudStyles.shareCopyBtnDisabled]}
            onPress={onCopyAll}
            disabled={copyFeedback === 'all'}
          >
            <Text style={[cloudStyles.shareCopyAllText, copyFeedback === 'all' && { color: '#fff' }]}>
              {copyFeedback === 'all' ? t('cloud.copied') : copyFeedback === 'all_fail' ? t('cloud.copyFailed') : t('cloud.copyAll')}
            </Text>
          </Pressable>
        )}
        <View style={cloudStyles.shareResultActions}>
          <Pressable style={cloudStyles.shareResultBtnSecondary} onPress={onClose}>
            <Text style={cloudStyles.shareResultBtnSecondaryText}>{t('common.close')}</Text>
          </Pressable>
          <Pressable style={cloudStyles.shareResultBtnPrimary} onPress={onGoToShares}>
            <Text style={cloudStyles.shareResultBtnPrimaryText}>{t('cloud.goToMyShares')}</Text>
          </Pressable>
        </View>
      </Pressable>
    </Pressable>
  );
}
