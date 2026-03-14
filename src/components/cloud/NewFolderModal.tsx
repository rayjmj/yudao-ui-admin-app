/**
 * 新建文件夹弹窗（含可见范围）
 */
import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { resolveAutoFocus } from '@/src/platform/useAutoFocus';
import { Theme } from '@/constants/theme';
import { SPACE_TYPE, VISIBLE_SCOPE } from '@/src/services/cloud/constants';
import { cloudStyles } from './CloudStyles';

type NewFolderModalProps = {
  visible: boolean;
  newFolderName: string;
  onNameChange: (v: string) => void;
  visibleScope: number;
  onVisibleScopeChange: (s: number) => void;
  spaceType: number;
  folderId: number | null;
  onClose: () => void;
  onSubmit: () => void;
};

export function NewFolderModal({
  visible,
  newFolderName,
  onNameChange,
  visibleScope,
  onVisibleScopeChange,
  spaceType,
  folderId,
  onClose,
  onSubmit,
}: NewFolderModalProps) {
  const { t } = useTranslation();
  if (!visible) return null;

  const showVisibleScope = spaceType === SPACE_TYPE.DEPARTMENT && folderId == null;

  return (
    <View style={cloudStyles.modalMask}>
      <View style={cloudStyles.modal}>
        <Text style={cloudStyles.modalTitle}>{t('cloud.newFolder')}</Text>
        <Text style={cloudStyles.modalLabel}>{t('cloud.folderName')}</Text>
        <SafeTextInput
          style={cloudStyles.modalInput}
          placeholder={t('cloud.folderNamePlaceholder')}
          placeholderTextColor={Theme.textPlaceholder}
          value={newFolderName}
          onChangeText={onNameChange}
          autoFocus={resolveAutoFocus(true)}
        />
        {showVisibleScope && (
          <>
            <Text style={cloudStyles.modalLabel}>{t('cloud.visibleScopeLabel')}</Text>
            <View style={cloudStyles.visibleScopeRow}>
              {[VISIBLE_SCOPE.ALL_DEPT, VISIBLE_SCOPE.SPECIFIED, VISIBLE_SCOPE.SELF_ONLY].map((s) => (
                <Pressable
                  key={s}
                  style={[cloudStyles.visibleScopeBtn, visibleScope === s && cloudStyles.visibleScopeBtnActive]}
                  onPress={() => onVisibleScopeChange(s)}
                >
                  <Text style={[cloudStyles.visibleScopeText, visibleScope === s && cloudStyles.visibleScopeTextActive]}>
                    {s === VISIBLE_SCOPE.ALL_DEPT ? t('cloud.visibleAllDept') : s === VISIBLE_SCOPE.SPECIFIED ? t('cloud.visibleSpecified') : t('cloud.visibleSelfOnly')}
                  </Text>
                </Pressable>
              ))}
            </View>
            {visibleScope === VISIBLE_SCOPE.SPECIFIED && (
              <Text style={cloudStyles.modalHint}>{t('cloud.visibleSpecifiedHint')}</Text>
            )}
          </>
        )}
        <View style={cloudStyles.modalActions}>
          <Pressable style={cloudStyles.modalBtn} onPress={onClose}>
            <Text style={cloudStyles.modalBtnText}>{t('common.cancel')}</Text>
          </Pressable>
          <Pressable style={[cloudStyles.modalBtn, cloudStyles.modalBtnPrimary]} onPress={onSubmit}>
            <Text style={[cloudStyles.modalBtnText, cloudStyles.modalBtnTextPrimary]}>{t('common.confirm')}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
