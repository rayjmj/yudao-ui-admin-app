/**
 * 汇报详情 — 内容展示 + 接收人已读状态 + 评论区
 */
import React from 'react';
import { View, Text, ScrollView, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { ReportStackHeader } from '@/components/ReportStackHeader';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { ReportTheme } from '@/constants/theme';
import { ActivityIndicator } from 'react-native';
import { useReportDetail } from '@/src/hooks/report/useReportDetail';
import { ReportDetailHeader } from '@/src/components/report/ReportDetailHeader';
import { ReportDetailContent } from '@/src/components/report/ReportDetailContent';
import { ReportDetailReceivers } from '@/src/components/report/ReportDetailReceivers';
import { ReportDetailComments } from '@/src/components/report/ReportDetailComments';
import { ReportCommentInput } from '@/src/components/report/ReportCommentInput';
import { reportDetailStyles } from '@/src/features/report/detailStyles';
import { useEffect } from 'react';

export default function ReportDetailScreen() {
  const navigation = useNavigation<any>();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const { id } = useAppLocalSearchParams<{ id: string }>();

  useEffect(() => {
    navigation.setOptions({ header: () => <ReportStackHeader title={t('report.detailTitle')} /> });
  }, [navigation, t, i18n.language]);

  const {
    report,
    template,
    comments,
    loading,
    commentText,
    setCommentText,
    submittingComment,
    handleSendComment,
    t: tFn,
  } = useReportDetail(id, {
    onLoadError: (msg) => Alert.alert(t('report.loadFailed'), msg),
    onCommentError: (msg) => Alert.alert(t('report.commentFailed'), msg),
  });

  if (loading) {
    return (
      <View style={reportDetailStyles.center}>
        <ActivityIndicator size="large" color={ReportTheme.primary} />
      </View>
    );
  }

  if (!report) {
    return (
      <View style={reportDetailStyles.center}>
        <Text style={reportDetailStyles.emptyText}>{t('report.reportNotFound')}</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={reportDetailStyles.page}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView style={reportDetailStyles.body} contentContainerStyle={reportDetailStyles.bodyContent}>
        <ReportDetailHeader report={report} t={tFn} />
        <ReportDetailContent report={report} template={template} t={tFn} />
        <ReportDetailReceivers report={report} t={tFn} />
        <ReportDetailComments comments={comments} t={tFn} />
      </ScrollView>
      <ReportCommentInput
        value={commentText}
        onChangeText={setCommentText}
        onSend={handleSendComment}
        disabled={!commentText.trim()}
        submitting={submittingComment}
        bottomInset={insets.bottom}
        t={tFn}
      />
    </KeyboardAvoidingView>
  );
}
