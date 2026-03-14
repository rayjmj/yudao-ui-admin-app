import React from 'react';
import { View, Text } from 'react-native';
import { reportDetailStyles } from '@/src/features/report/detailStyles';
import type { ReportVO } from '@/src/services/report/report';

interface ReportDetailHeaderProps {
  report: ReportVO;
  t: (key: string) => string;
}

export function ReportDetailHeader({ report, t }: ReportDetailHeaderProps) {
  return (
    <View style={reportDetailStyles.header}>
      <View style={reportDetailStyles.headerAvatar}>
        <Text style={reportDetailStyles.headerAvatarText}>
          {(report.userNickname || '?').charAt(0)}
        </Text>
      </View>
      <View style={reportDetailStyles.headerMeta}>
        <Text style={reportDetailStyles.headerName}>
          {report.userNickname || t('report.unknown')}
        </Text>
        <Text style={reportDetailStyles.headerSub}>
          {report.deptName ? `${report.deptName} · ` : ''}
          {report.reportDate}
        </Text>
      </View>
      <Text
        style={[
          reportDetailStyles.statusTag,
          report.status === 0 ? reportDetailStyles.draftTag : reportDetailStyles.submittedTag,
        ]}
      >
        {report.status === 0 ? t('report.draft') : t('report.submittedStatus')}
      </Text>
    </View>
  );
}
