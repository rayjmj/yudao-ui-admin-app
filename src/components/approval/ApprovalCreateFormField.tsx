import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { IconFA } from '@/src/platform/IconFA';
import { rpx } from '@/constants/theme';
import { Theme } from '@/constants/theme';
import type { FormFieldSchema } from '@/src/features/approval/createConstants';
import { formatDateTimeDisplay } from '@/src/features/approval/createUtils';
import { approvalCreateStyles as styles } from '@/src/features/approval/createStyles';

type Props = {
  field: FormFieldSchema & { label: string; options?: { label: string; value: string | number }[] };
  value: string | number;
  onUpdate: (field: string, v: string | number) => void;
  onOpenDatePicker: (field: string, mode: 'date' | 'time' | 'datetime') => void;
};

export function ApprovalCreateFormField({ field, value, onUpdate, onOpenDatePicker }: Props) {
  const { t } = useTranslation();

  return (
    <View style={styles.fieldItem}>
      <Text style={styles.fieldLabel}>
        {field.label}
        {field.required ? <Text style={styles.required}> *</Text> : null}
      </Text>
      {field.type === 'input' && (
        <SafeTextInput
          style={styles.input}
          placeholder={field.placeholder}
          placeholderTextColor={Theme.textPlaceholder}
          value={String(value ?? '')}
          onChangeText={(v) => onUpdate(field.field, v)}
        />
      )}
      {field.type === 'textarea' && (
        <SafeTextInput
          style={[styles.input, styles.textarea]}
          placeholder={field.placeholder}
          placeholderTextColor={Theme.textPlaceholder}
          value={String(value ?? '')}
          onChangeText={(v) => onUpdate(field.field, v)}
          multiline
          numberOfLines={4}
          textAlignVertical="top"
        />
      )}
      {(field.type === 'date' || field.type === 'datetime' || field.type === 'time') && (
        <Pressable
          style={styles.dateTouch}
          onPress={() =>
            onOpenDatePicker(
              field.field,
              field.type === 'time' ? 'time' : field.type === 'datetime' ? 'datetime' : 'date'
            )
          }
        >
          <Text style={[styles.dateTouchText, !value && styles.dateTouchPlaceholder]}>
            {value
              ? formatDateTimeDisplay(String(value), field.type)
              : field.type === 'datetime'
                ? field.placeholder || t('common.selectDateTime')
                : field.placeholder || t('common.selectDate')}
          </Text>
          <IconFA name="angle-right" size={rpx(24)} color={Theme.textPlaceholder} />
        </Pressable>
      )}
      {field.type === 'select' && (
        <View style={styles.selectWrap}>
          {(field.options ?? []).map((opt) => (
            <Pressable
              key={String(opt.value)}
              style={[
                styles.selectOpt,
                (field.options ?? []).length <= 2 && styles.selectOptWide,
                value === opt.value && styles.selectOptActive,
              ]}
              onPress={() => onUpdate(field.field, opt.value)}
            >
              <Text
                style={[
                  styles.selectOptText,
                  value === opt.value && styles.selectOptTextActive,
                ]}
              >
                {opt.label}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}
