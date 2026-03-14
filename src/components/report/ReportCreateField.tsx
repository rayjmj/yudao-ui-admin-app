/**
 * 写汇报 — 单个表单字段渲染
 */
import React from 'react';
import { View, Text, Pressable, Image } from 'react-native';
import { useTranslation } from 'react-i18next';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { IconFA } from '@/src/platform/IconFA';
import { Theme } from '@/constants/theme';
import { rpx } from '@/constants/theme';
import type { TemplateField } from '@/src/services/report/template';
import { reportCreateStyles } from '@/src/features/report/createStyles';
import { DEFAULT_MAX_IMAGES } from '@/src/features/report/createConstants';

type Props = {
  field: TemplateField;
  value: any;
  onUpdate: (key: string, value: any) => void;
  onPickImages: (fieldKey: string, maxCount: number) => void;
  onRemoveImage: (fieldKey: string, index: number) => void;
};

export function ReportCreateField({ field, value, onUpdate, onPickImages, onRemoveImage }: Props) {
  const { t } = useTranslation();

  switch (field.type) {
    case 'textarea':
      return (
        <View key={field.key} style={reportCreateStyles.fieldItem}>
          <Text style={reportCreateStyles.fieldLabel}>
            {field.label}
            {field.required && <Text style={reportCreateStyles.required}> *</Text>}
          </Text>
          <SafeTextInput
            style={[reportCreateStyles.input, reportCreateStyles.textareaInput]}
            placeholder={field.placeholder || t('report.enterField', { label: field.label })}
            placeholderTextColor={Theme.textPlaceholder}
            value={value}
            onChangeText={(text) => onUpdate(field.key, text)}
            multiline
          />
        </View>
      );
    case 'text':
      return (
        <View key={field.key} style={reportCreateStyles.fieldItem}>
          <Text style={reportCreateStyles.fieldLabel}>
            {field.label}
            {field.required && <Text style={reportCreateStyles.required}> *</Text>}
          </Text>
          <SafeTextInput
            style={reportCreateStyles.input}
            placeholder={field.placeholder || t('report.enterField', { label: field.label })}
            placeholderTextColor={Theme.textPlaceholder}
            value={value}
            onChangeText={(text) => onUpdate(field.key, text)}
          />
        </View>
      );
    case 'number':
      return (
        <View key={field.key} style={reportCreateStyles.fieldItem}>
          <Text style={reportCreateStyles.fieldLabel}>
            {field.label}
            {field.required && <Text style={reportCreateStyles.required}> *</Text>}
          </Text>
          <View style={reportCreateStyles.numberRow}>
            <SafeTextInput
              style={[reportCreateStyles.input, reportCreateStyles.numberInput]}
              placeholder={field.placeholder || t('report.enterField', { label: field.label })}
              placeholderTextColor={Theme.textPlaceholder}
              value={value}
              onChangeText={(text) => onUpdate(field.key, text)}
              keyboardType="numeric"
            />
            {field.unit ? <Text style={reportCreateStyles.unit}>{field.unit}</Text> : null}
          </View>
        </View>
      );
    case 'images': {
      const valueArr = (value || []) as string[];
      const maxCount = Math.min(Number(field.maxCount) || DEFAULT_MAX_IMAGES, DEFAULT_MAX_IMAGES);
      return (
        <View key={field.key} style={reportCreateStyles.fieldItem}>
          <Text style={reportCreateStyles.fieldLabel}>{field.label}</Text>
          <View style={reportCreateStyles.imageList}>
            {valueArr.map((uri, idx) => (
              <Pressable
                key={`${uri}-${idx}`}
                style={reportCreateStyles.imageItem}
                onPress={() => onRemoveImage(field.key, idx)}
              >
                <Image source={{ uri }} style={reportCreateStyles.imageThumb} resizeMode="cover" />
                <View style={reportCreateStyles.imageCheckWrap}>
                  <IconFA name="check-circle" size={rpx(40)} color="#fff" />
                </View>
              </Pressable>
            ))}
            {valueArr.length < maxCount && (
              <Pressable
                style={reportCreateStyles.imagePicker}
                onPress={() => onPickImages(field.key, maxCount)}
              >
                <Text style={reportCreateStyles.imagePickerPlus}>+</Text>
              </Pressable>
            )}
          </View>
        </View>
      );
    }
    case 'date':
      return (
        <View key={field.key} style={reportCreateStyles.fieldItem}>
          <Text style={reportCreateStyles.fieldLabel}>
            {field.label}
            {field.required && <Text style={reportCreateStyles.required}> *</Text>}
          </Text>
          <SafeTextInput
            style={reportCreateStyles.input}
            placeholder={t('report.selectDate')}
            placeholderTextColor={Theme.textPlaceholder}
            value={value}
            onChangeText={(text) => onUpdate(field.key, text)}
          />
        </View>
      );
    default:
      return null;
  }
}
