/**
 * 发起申请 - 动态表单页
 * 根据 Web 端流程定义的表单配置（formFields）动态渲染表单并提交。
 * 若流程中有「发起人自选」节点，则展示「选择审批人」并从通讯录选人。
 */
import React from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { useApprovalCreate } from '@/src/hooks/approval/useApprovalCreate';
import { ApprovalTheme, rpx } from '@/constants/theme';
import { ApprovalCreateHeader } from '@/src/components/approval/ApprovalCreateHeader';
import { ApprovalCreateSelectApprovers } from '@/src/components/approval/ApprovalCreateSelectApprovers';
import { ApprovalCreateForm } from '@/src/components/approval/ApprovalCreateForm';
import { ApprovalCreateFooter } from '@/src/components/approval/ApprovalCreateFooter';
import { ApprovalCreateDatePicker } from '@/src/components/approval/ApprovalCreateDatePicker';
import { approvalCreateStyles as styles } from '@/src/features/approval/createStyles';

export type { FormFieldSchema } from '@/src/features/approval/createConstants';

export default function ApprovalCreateScreen() {
  const {
    t,
    insets,
    loading,
    submitting,
    definition,
    fieldsWithI18n,
    values,
    updateValue,
    datePicker,
    setDatePicker,
    skipDateCloseRef,
    startUserSelectNodes,
    selectedAssigneeNames,
    handleSubmit,
    openApproverPicker,
    router,
    routeName,
  } = useApprovalCreate();

  if (loading) {
    return (
      <View style={[styles.page, styles.centered]}>
        <ActivityIndicator size="large" color={ApprovalTheme.primary} />
      </View>
    );
  }

  if (!definition) {
    return (
      <View style={[styles.page, styles.centered]}>
        <Text style={styles.emptyText}>{t('approval.create.processNotFound')}</Text>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>{t('common.back')}</Text>
        </Pressable>
      </View>
    );
  }

  const headerTitle = routeName || definition?.name?.trim() || t('approval.create.apply');

  return (
    <KeyboardAvoidingView
      style={styles.page}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ApprovalCreateHeader
        title={headerTitle}
        onBack={() => router.back()}
        paddingTop={insets.top}
      />

      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.bodyContent}
        keyboardShouldPersistTaps="handled"
      >
        <ApprovalCreateSelectApprovers
          startUserSelectNodes={startUserSelectNodes}
          selectedAssigneeNames={selectedAssigneeNames}
          onOpenApproverPicker={openApproverPicker}
        />
        <ApprovalCreateForm
          fields={fieldsWithI18n}
          values={values}
          onUpdate={updateValue}
          onOpenDatePicker={(field, mode) =>
            setDatePicker({ field, mode: mode as 'date' | 'time' | 'datetime' })
          }
        />
      </ScrollView>

      <ApprovalCreateFooter
        submitting={submitting}
        onSaveDraft={() => handleSubmit(true)}
        onSubmit={() => handleSubmit(false)}
        paddingBottom={Math.max(insets.bottom, rpx(24))}
      />

      <ApprovalCreateDatePicker
        datePicker={datePicker}
        values={values}
        onUpdate={updateValue}
        onClose={() => setDatePicker(null)}
        onSetPending={(d) =>
          setDatePicker((prev) => (prev ? { ...prev, pendingDate: d } : null))
        }
        skipDateCloseRef={skipDateCloseRef}
      />
    </KeyboardAvoidingView>
  );
}
