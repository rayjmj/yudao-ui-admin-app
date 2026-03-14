/**
 * 重命名弹窗
 */
import React from 'react';
import { Modal, View, Text, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { resolveAutoFocus } from '@/src/platform/useAutoFocus';
import { Theme } from '@/constants/theme';
import { cloudStyles } from './CloudStyles';

type RenameTarget = { type: 'file' | 'folder'; id: number; name: string };

type RenameModalProps = {
  visible: boolean;
  target: RenameTarget | null;
  name: string;
  onNameChange: (v: string) => void;
  onClose: () => void;
  onSubmit: () => void;
};

export function RenameModal({
  visible,
  target,
  name,
  onNameChange,
  onClose,
  onSubmit,
}: RenameModalProps) {
  const { t } = useTranslation();
  if (!visible || !target) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={cloudStyles.modalMask} onPress={onClose}>
        <Pressable style={[cloudStyles.modal, cloudStyles.renameModal]} onPress={(e) => e.stopPropagation()}>
          <Text style={cloudStyles.renameModalTitle}>
            {target.type === 'file' ? t('cloud.renameFile') : t('cloud.renameFolder')}
          </Text>
          <Text style={cloudStyles.renameModalLabel}>{t('cloud.newName')}</Text>
          <SafeTextInput
            style={cloudStyles.renameModalInput}
            placeholder={t('cloud.newNamePlaceholder')}
            placeholderTextColor={Theme.textPlaceholder}
            value={name}
            onChangeText={onNameChange}
            autoFocus={resolveAutoFocus(true)}
          />
          <View style={cloudStyles.renameModalActions}>
            <Pressable style={cloudStyles.renameModalBtnSecondary} onPress={onClose}>
              <Text style={cloudStyles.renameModalBtnSecondaryText}>{t('common.cancel')}</Text>
            </Pressable>
            <Pressable style={cloudStyles.renameModalBtnPrimary} onPress={onSubmit}>
              <Text style={cloudStyles.renameModalBtnPrimaryText}>{t('common.confirm')}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
