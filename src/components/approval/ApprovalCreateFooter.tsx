import React from 'react';
import { View, Text, Pressable, ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import { approvalCreateStyles as styles } from '@/src/features/approval/createStyles';

type Props = {
  submitting: boolean;
  onSaveDraft: () => void;
  onSubmit: () => void;
  paddingBottom: number;
};

export function ApprovalCreateFooter({ submitting, onSaveDraft, onSubmit, paddingBottom }: Props) {
  const { t } = useTranslation();

  return (
    <View style={[styles.footer, { paddingBottom }]}>
      <Pressable
        style={[styles.btn, styles.draftBtn]}
        onPress={onSaveDraft}
        disabled={submitting}
      >
        <Text style={styles.draftBtnText}>{t('approval.create.saveDraft')}</Text>
      </Pressable>
      <Pressable
        style={[styles.btn, styles.submitBtn]}
        onPress={onSubmit}
        disabled={submitting}
      >
        {submitting ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <Text style={styles.submitBtnText}>{t('approval.create.start')}</Text>
        )}
      </Pressable>
    </View>
  );
}
