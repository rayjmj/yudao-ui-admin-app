import React from 'react';
import { View, Text } from 'react-native';
import { reportDetailStyles } from '@/src/features/report/detailStyles';
import type { ReportVO } from '@/src/services/report/report';

interface ReportDetailReceiversProps {
  report: ReportVO;
  t: (key: string, opts?: Record<string, string | number>) => string;
}

export function ReportDetailReceivers({ report, t }: ReportDetailReceiversProps) {
  if (!report.receivers || report.receivers.length === 0) return null;

  return (
    <View style={reportDetailStyles.section}>
      <Text style={reportDetailStyles.sectionTitle}>
        {t('report.receiversRead', {
          read: report.readCount || 0,
          total: report.receivers.length,
        })}
      </Text>
      <View style={reportDetailStyles.receiverList}>
        {report.receivers.map((r) => (
          <View key={r.userId} style={reportDetailStyles.receiverItem}>
            <View
              style={[
                reportDetailStyles.receiverAvatar,
                r.readStatus === 1 && reportDetailStyles.receiverAvatarRead,
              ]}
            >
              <Text style={reportDetailStyles.receiverAvatarText}>
                {(r.userNickname || '?').charAt(0)}
              </Text>
            </View>
            <Text style={reportDetailStyles.receiverName} numberOfLines={1}>
              {r.userNickname || t('report.unknown')}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
