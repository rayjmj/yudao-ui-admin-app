import { useTranslation } from 'react-i18next';
import { View, Text, Pressable, ActivityIndicator } from 'react-native';
import { ApprovalTheme } from '@/constants/theme';
import { useApprovalStartApply } from '@/src/hooks/approval/useApprovalStartApply';
import { StartApplyCategorySection } from '@/src/components/approval/StartApplyCategorySection';
import { approvalScreenStyles } from '@/src/features/approval/approvalStyles';

export function StartApplyTab() {
  const { t } = useTranslation();
  const { grouped, loading, error, load } = useApprovalStartApply();

  if (loading) {
    return (
      <View style={approvalScreenStyles.centered}>
        <ActivityIndicator size="large" color={ApprovalTheme.primary} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={approvalScreenStyles.centered}>
        <Text style={approvalScreenStyles.errorText}>{error}</Text>
        <Pressable style={approvalScreenStyles.retryBtn} onPress={load}>
          <Text style={approvalScreenStyles.retryBtnText}>{t('common.retry')}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <StartApplyCategorySection
      grouped={grouped}
      emptyText={t('approval.empty.noProcess')}
    />
  );
}
