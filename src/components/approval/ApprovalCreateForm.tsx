import React from 'react';
import { View, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { FormFieldSchema } from '@/src/features/approval/createConstants';
import { ApprovalCreateFormField } from './ApprovalCreateFormField';
import { approvalCreateStyles as styles } from '@/src/features/approval/createStyles';

type FieldWithI18n = FormFieldSchema & {
  label: string;
  options?: { label: string; value: string | number }[];
};

type Props = {
  fields: FieldWithI18n[];
  values: Record<string, string | number>;
  onUpdate: (field: string, v: string | number) => void;
  onOpenDatePicker: (field: string, mode: 'date' | 'time' | 'datetime') => void;
};

export function ApprovalCreateForm({ fields, values, onUpdate, onOpenDatePicker }: Props) {
  const { t } = useTranslation();

  if (fields.length === 0) {
    return (
      <View style={styles.emptyForm}>
        <Text style={styles.emptyFormText}>{t('approval.create.noFormConfig')}</Text>
      </View>
    );
  }

  return (
    <>
      {fields.map((f) => (
        <ApprovalCreateFormField
          key={f.field}
          field={f}
          value={values[f.field]}
          onUpdate={onUpdate}
          onOpenDatePicker={onOpenDatePicker}
        />
      ))}
    </>
  );
}
