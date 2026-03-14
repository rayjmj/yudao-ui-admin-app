/**
 * 写汇报 — 根据模板动态渲染表单 + 汇报对象（从通讯录选择）
 */
import React, { useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { ReportStackHeader } from '@/components/ReportStackHeader';
import { ReportTheme } from '@/constants/theme';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useReportCreate } from '@/src/hooks/report';
import {
  ReportCreateField,
  ReportCreateReceiverBlock,
  ReportCreateFooter,
} from '@/src/components/report';
import { reportCreateStyles } from '@/src/features/report/createStyles';

export default function ReportCreateScreen() {
  const navigation = useNavigation<any>();
  const { t, i18n } = useTranslation();
  const router = useAppRouter();
  const {
    template,
    loading,
    submitting,
    formValues,
    reportDate,
    receiverList,
    updateField,
    pickImages,
    removeImage,
    handleSubmit,
  } = useReportCreate();

  useEffect(() => {
    navigation.setOptions({ header: () => <ReportStackHeader title={t('report.write')} /> });
  }, [navigation, t, i18n.language]);

  if (loading) {
    return (
      <View style={reportCreateStyles.center}>
        <ActivityIndicator size="large" color={ReportTheme.primary} />
      </View>
    );
  }

  if (!template) {
    return (
      <View style={reportCreateStyles.center}>
        <Text style={reportCreateStyles.emptyText}>{t('report.templateNotFound')}</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={reportCreateStyles.page}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView style={reportCreateStyles.body} contentContainerStyle={reportCreateStyles.bodyContent}>
        <View style={reportCreateStyles.dateRow}>
          <Text style={reportCreateStyles.dateLabel}>{t('report.reportDate')}</Text>
          <Text style={reportCreateStyles.dateValue}>{reportDate}</Text>
        </View>

        <ReportCreateReceiverBlock
          receiverList={receiverList}
          onPress={() => router.push('/report/select-receivers' as any)}
        />

        {template.fields.map((field) => (
          <ReportCreateField
            key={field.key}
            field={field}
            value={formValues[field.key]}
            onUpdate={updateField}
            onPickImages={pickImages}
            onRemoveImage={removeImage}
          />
        ))}
      </ScrollView>

      <ReportCreateFooter
        submitting={submitting}
        onSaveDraft={() => handleSubmit(true)}
        onSubmit={() => handleSubmit(false)}
      />
    </KeyboardAvoidingView>
  );
}
