/**
 * 分享配置弹窗：提取码、有效期
 */
import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconFA } from '@/src/platform/IconFA';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { Theme, rpx } from '@/constants/theme';
import { getFileIcon } from '@/src/features/cloud/cloudUtils';
import { cloudStyles } from './CloudStyles';
import type { SharePasswordMode, ShareExpireKey } from '@/src/hooks/cloud/useCloudShare';

type ShareTarget = { resourceType: 1 | 2; resourceId: number; name: string };

type ShareConfigModalProps = {
  visible: boolean;
  target: ShareTarget | null;
  passwordMode: SharePasswordMode;
  onPasswordModeChange: (m: SharePasswordMode) => void;
  passwordCustom: string;
  onPasswordCustomChange: (v: string) => void;
  expire: ShareExpireKey;
  onExpireChange: (e: ShareExpireKey) => void;
  creating: boolean;
  onClose: () => void;
  onSubmit: () => void;
};

export function ShareConfigModal({
  visible,
  target,
  passwordMode,
  onPasswordModeChange,
  passwordCustom,
  onPasswordCustomChange,
  expire,
  onExpireChange,
  creating,
  onClose,
  onSubmit,
}: ShareConfigModalProps) {
  const { t } = useTranslation();
  if (!visible || !target) return null;

  return (
    <Pressable style={cloudStyles.modalMask} onPress={onClose}>
      <Pressable style={[cloudStyles.modal, cloudStyles.shareModal]} onPress={(e) => e.stopPropagation()}>
        <View style={cloudStyles.shareModalHeader}>
          <Text style={cloudStyles.shareModalTitle}>{t('cloud.createShare')}</Text>
          <Pressable onPress={onClose} hitSlop={12} style={cloudStyles.shareModalClose}>
            <Text style={cloudStyles.shareModalCloseText}>×</Text>
          </Pressable>
        </View>
        <View style={cloudStyles.shareFileCard}>
          <View style={cloudStyles.shareFileIconWrap}>
            <IconFA
              name={target.resourceType === 2 ? 'folder' : getFileIcon(target.name).icon}
              size={rpx(44)}
              color={target.resourceType === 2 ? '#8B7355' : getFileIcon(target.name).color}
            />
          </View>
          <Text style={cloudStyles.shareFileName} numberOfLines={2}>{target.name}</Text>
        </View>
        <View style={cloudStyles.shareInfoBox}>
          <View style={cloudStyles.shareInfoIconWrap}>
            <IconFA name="info-circle" size={rpx(28)} color="#1890ff" />
          </View>
          <Text style={cloudStyles.shareInfoText}>{t('cloud.shareInfoInternal')}</Text>
        </View>
        <Text style={cloudStyles.shareSectionLabel}>{t('cloud.extractCode')}</Text>
        <View style={cloudStyles.shareOptionGroup}>
          <Pressable style={[cloudStyles.shareOptionChip, passwordMode === 'none' && cloudStyles.shareOptionChipActive]} onPress={() => onPasswordModeChange('none')}>
            <Text style={[cloudStyles.shareOptionChipText, passwordMode === 'none' && cloudStyles.shareOptionChipTextActive]}>{t('cloud.noExtractCode')}</Text>
          </Pressable>
          <Pressable style={[cloudStyles.shareOptionChip, passwordMode === 'random' && cloudStyles.shareOptionChipActive]} onPress={() => onPasswordModeChange('random')}>
            <Text style={[cloudStyles.shareOptionChipText, passwordMode === 'random' && cloudStyles.shareOptionChipTextActive]}>{t('cloud.randomExtractCode')}</Text>
          </Pressable>
          <Pressable style={[cloudStyles.shareOptionChip, passwordMode === 'custom' && cloudStyles.shareOptionChipActive]} onPress={() => onPasswordModeChange('custom')}>
            <Text style={[cloudStyles.shareOptionChipText, passwordMode === 'custom' && cloudStyles.shareOptionChipTextActive]}>{t('cloud.custom')}</Text>
          </Pressable>
        </View>
        {passwordMode === 'custom' && (
          <SafeTextInput
            style={cloudStyles.sharePasswordInput}
            placeholder={t('cloud.extractCodePlaceholder')}
            placeholderTextColor={Theme.textPlaceholder}
            value={passwordCustom}
            onChangeText={onPasswordCustomChange}
            maxLength={6}
            keyboardType="default"
            autoCapitalize="none"
            autoCorrect={false}
          />
        )}
        <Text style={cloudStyles.shareSectionLabel}>{t('cloud.validity')}</Text>
        <View style={cloudStyles.shareOptionGroup}>
          {(['forever', '7', '30'] as const).map((k) => (
            <Pressable key={k} style={[cloudStyles.shareOptionChip, expire === k && cloudStyles.shareOptionChipActive]} onPress={() => onExpireChange(k)}>
              <Text style={[cloudStyles.shareOptionChipText, expire === k && cloudStyles.shareOptionChipTextActive]}>
                {k === 'forever' ? t('cloud.validityForever') : k === '7' ? t('cloud.validity7Days') : t('cloud.validity30Days')}
              </Text>
            </Pressable>
          ))}
        </View>
        <Pressable style={[cloudStyles.shareCreateBtn, creating && cloudStyles.shareCreateBtnDisabled]} onPress={onSubmit} disabled={creating}>
          <Text style={cloudStyles.shareCreateBtnText}>{creating ? t('cloud.creating') : t('cloud.createShare')}</Text>
        </Pressable>
      </Pressable>
    </Pressable>
  );
}
