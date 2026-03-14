import React, { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { PROCESS_STATUS_KEYS } from '@/src/features/approval/detailConstants';
import { formatTime, getDisplayFormItems } from '@/src/features/approval/detailUtils';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { Theme } from '@/constants/theme';
import { approvalDetailStyles as styles } from './ApprovalDetailStyles';

type Props = {
  processInstance: {
    name?: string;
    status?: number;
    startUser?: { nickname?: string };
    startTime?: string;
    formVariables?: Record<string, unknown>;
  } | null;
  processDefinitionName: string | null;
  canOperate: boolean;
  reason: string;
  onReasonChange: (v: string) => void;
};

export function ApprovalDetailForm({
  processInstance,
  processDefinitionName,
  canOperate,
  reason,
  onReasonChange,
}: Props) {
  const { t } = useTranslation();
  const [formExpanded, setFormExpanded] = useState(false);

  const formItems = processInstance?.formVariables
    ? getDisplayFormItems(
        processInstance.formVariables as Record<string, unknown>,
        (k) => t('approval.formFields.' + k)
      )
    : [];
  const showCount = formExpanded ? formItems.length : Math.min(4, formItems.length);
  const hasMore = formItems.length > 4;

  const getDisplayValue = (item: { key: string; value: string }) => {
    const optKey = 'approval.formFields.' + item.key + '_' + item.value;
    const translated = t(optKey);
    return translated !== optKey ? translated : item.value;
  };

  return (
    <>
      {/* 顶部卡片：标题 + 元信息 + 表单信息 */}
      <View style={styles.card}>
        <View style={styles.titleRow}>
          <Text style={styles.title} numberOfLines={2}>
            {processDefinitionName ?? processInstance?.name ?? ''}
          </Text>
          {processInstance?.status != null && (
            <View style={styles.statusTag}>
              <Text style={styles.statusTagText}>
                {t(
                  'approval.status.' +
                    (PROCESS_STATUS_KEYS[processInstance.status] ?? 'pending')
                )}
              </Text>
            </View>
          )}
        </View>
        <Text style={styles.metaText}>
          {processInstance?.startUser?.nickname ?? ''} ·{' '}
          {formatTime(processInstance?.startTime ?? '')}{' '}
          {t('approval.detail.submit')}
        </Text>
        {formItems.length > 0 && (
          <>
            {formItems.slice(0, showCount).map((item, index) => (
              <View key={index} style={styles.formRow}>
                <Text style={styles.formLabel}>{item.label}</Text>
                <Text style={styles.formValue}>{getDisplayValue(item)}</Text>
              </View>
            ))}
            {hasMore && (
              <Pressable
                style={styles.expandRow}
                onPress={() => setFormExpanded((v) => !v)}
              >
                <Text style={styles.expandText}>
                  {formExpanded
                    ? t('approval.detail.collapse')
                    : t('approval.detail.expandMore')}
                </Text>
                <Text
                  style={[styles.expandArrow, formExpanded && styles.expandArrowUp]}
                >
                  {'▼'}
                </Text>
              </Pressable>
            )}
          </>
        )}
      </View>

      {/* 审批意见输入 */}
      {canOperate && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('approval.detail.opinion')}</Text>
          <SafeTextInput
            style={styles.opinionInput}
            placeholder={t('approval.detail.opinionPlaceholder')}
            placeholderTextColor={Theme.textPlaceholder}
            value={reason}
            onChangeText={onReasonChange}
            multiline
            numberOfLines={3}
          />
        </View>
      )}
    </>
  );
}
