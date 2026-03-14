/**
 * 编辑分享弹窗
 */
import React from 'react';
import { View, Text, ScrollView, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconFA } from '@/src/platform/IconFA';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { Theme, rpx } from '@/constants/theme';
import { Dimensions } from 'react-native';
import { getFileIcon } from '@/src/features/cloud/cloudUtils';
import { cloudStyles } from './CloudStyles';
import type { CloudShareVO } from '@/src/services/cloud/share';
import type { SharePasswordMode, ShareExpireKey } from '@/src/hooks/cloud/useCloudShare';

type ShareEditModalProps = {
  visible: boolean;
  share: CloudShareVO | null;
  passwordMode: SharePasswordMode;
  onPasswordModeChange: (m: SharePasswordMode) => void;
  passwordCustom: string;
  onPasswordCustomChange: (v: string) => void;
  expire: ShareExpireKey;
  onExpireChange: (e: ShareExpireKey) => void;
  updating: boolean;
  onClose: () => void;
  onSubmit: () => void;
};

export function ShareEditModal({
  visible,
  share,
  passwordMode,
  onPasswordModeChange,
  passwordCustom,
  onPasswordCustomChange,
  expire,
  onExpireChange,
  updating,
  onClose,
  onSubmit,
}: ShareEditModalProps) {
  const { t } = useTranslation();
  if (!visible || !share) return null;

  return (
    <Pressable style={cloudStyles.modalMask} onPress={onClose}>
      <Pressable
        style={[cloudStyles.modal, cloudStyles.shareModal, { maxHeight: Dimensions.get('window').height * 0.88 }]}
        onPress={(e) => e.stopPropagation()}
      >
        <View style={cloudStyles.shareModalHeader}>
          <Text style={cloudStyles.shareModalTitle}>{t('cloud.editShare')}</Text>
          <Pressable onPress={onClose} hitSlop={12} style={cloudStyles.shareModalClose}>
            <Text style={cloudStyles.shareModalCloseText}>×</Text>
          </Pressable>
        </View>
        <ScrollView
          style={{ maxHeight: Dimensions.get('window').height * 0.7 }}
          contentContainerStyle={cloudStyles.shareModalScrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={cloudStyles.shareFileCard}>
            <View style={cloudStyles.shareFileIconWrap}>
              <IconFA
                name={share.resourceType === 2 ? 'folder' : getFileIcon(share.resourceName).icon}
                size={rpx(44)}
                color={share.resourceType === 2 ? '#8B7355' : getFileIcon(share.resourceName).color}
              />
            </View>
            <Text style={cloudStyles.shareFileName} numberOfLines={2}>{share.resourceName}</Text>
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
          <Pressable style={[cloudStyles.shareCreateBtn, updating && cloudStyles.shareCreateBtnDisabled]} onPress={onSubmit} disabled={updating}>
            <Text style={cloudStyles.shareCreateBtnText}>{updating ? t('cloud.saving') : t('cloud.save')}</Text>
          </Pressable>
        </ScrollView>
      </Pressable>
    </Pressable>
  );
}
