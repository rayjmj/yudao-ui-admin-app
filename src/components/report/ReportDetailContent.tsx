import React from 'react';
import { View, Text } from 'react-native';
import { reportDetailStyles } from '@/src/features/report/detailStyles';
import type { ReportVO } from '@/src/services/report/report';
import type { ReportTemplateVO, TemplateField } from '@/src/services/report/template';

interface ReportDetailContentProps {
  report: ReportVO;
  template: ReportTemplateVO | null;
  t: (key: string, opts?: Record<string, string | number>) => string;
}

function renderFieldContent(
  field: TemplateField,
  value: unknown,
  t: (key: string, opts?: Record<string, string | number>) => string
) {
  if (value === undefined || value === null || value === '') return null;

  return (
    <View key={field.key} style={reportDetailStyles.fieldItem}>
      <Text style={reportDetailStyles.fieldLabel}>{field.label}</Text>
      {field.type === 'images' ? (
        <Text style={reportDetailStyles.fieldValue}>
          {Array.isArray(value) ? t('report.imagesCount', { count: value.length }) : '-'}
        </Text>
      ) : field.type === 'number' ? (
        <Text style={reportDetailStyles.fieldValue}>
          {String(value)}
          {field.unit ? ` ${field.unit}` : ''}
        </Text>
      ) : (
        <Text style={reportDetailStyles.fieldValue}>{String(value)}</Text>
      )}
    </View>
  );
}

export function ReportDetailContent({ report, template, t }: ReportDetailContentProps) {
  return (
    <>
      <Text style={reportDetailStyles.title}>{report.title}</Text>
      <View style={reportDetailStyles.contentCard}>
        {template?.fields.map((field) =>
          renderFieldContent(field, report.content?.[field.key], t)
        )}
        {!template && (
          <Text style={reportDetailStyles.fieldValue}>
            {JSON.stringify(report.content)}
          </Text>
        )}
      </View>
    </>
  );
}
