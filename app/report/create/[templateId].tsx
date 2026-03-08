/**
 * 写汇报 — 根据模板动态渲染表单 + 汇报对象（从通讯录选择）
 */
import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Image,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { ReportStackHeader } from '@/components/ReportStackHeader';
import SafeTextInput from '@/src/platform/SafeTextInput';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme, ReportTheme, rpx } from '@/constants/theme';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { IconFA } from '@/src/platform/IconFA';
import { getTemplate, ReportTemplateVO, TemplateField } from '@/src/services/report/template';
import { createReport } from '@/src/services/report/report';
import { useReportReceivers } from '@/src/contexts/ReportReceiverContext';
import { getSimpleUserList } from '@/src/services/systemUser';

export default function ReportCreateScreen() {
  const navigation = useNavigation<any>();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const { templateId } = useAppLocalSearchParams<{ templateId: string }>();
  const router = useAppRouter();
  const { receiverList, setReceiverList } = useReportReceivers();
  const initedReceiversForTemplate = useRef<string | null>(null);
  useEffect(() => {
    navigation.setOptions({ header: () => <ReportStackHeader title={t('report.write')} /> });
  }, [navigation, t, i18n.language]);

  const [template, setTemplate] = useState<ReportTemplateVO | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formValues, setFormValues] = useState<Record<string, any>>({});
  const [reportDate, setReportDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );

  const lang = i18n.language?.startsWith('zh') ? 'zh' : i18n.language?.startsWith('ja') ? 'ja' : i18n.language?.startsWith('en') ? 'en' : undefined;

  useEffect(() => {
    if (!templateId) return;
    loadTemplate();
  }, [templateId, lang]);

  const loadTemplate = async () => {
    try {
      const data = await getTemplate(Number(templateId), lang ? { lang } : undefined);
      setTemplate(data);
      const initValues: Record<string, any> = {};
      (data.fields || []).forEach((field) => {
        if (field.type === 'number') {
          initValues[field.key] = '';
        } else if (field.type === 'images') {
          initValues[field.key] = [];
        } else {
          initValues[field.key] = '';
        }
      });
      setFormValues(initValues);

      if (initedReceiversForTemplate.current !== templateId && data.defaultReceiverIds?.length) {
        initedReceiversForTemplate.current = templateId;
        const allUsers = await getSimpleUserList();
        const idToName = new Map(allUsers.map((u) => [u.id, u.nickname || u.username || t('report.unknown')]));
        setReceiverList(
          data.defaultReceiverIds.map((id) => ({ id, name: idToName.get(id) || t('report.unknown') }))
        );
      } else if (initedReceiversForTemplate.current !== templateId) {
        initedReceiversForTemplate.current = templateId;
        setReceiverList([]);
      }
    } catch (e: any) {
      Alert.alert(t('report.loadFailed'), e?.message || t('report.getTemplateFailed'));
    } finally {
      setLoading(false);
    }
  };

  const updateField = useCallback((key: string, value: any) => {
    setFormValues((prev) => ({ ...prev, [key]: value }));
  }, []);

  /** 选择图片（相册），多选，最多 maxCount 张（默认 9 张） */
  const pickImages = useCallback(
    async (fieldKey: string, maxCount: number = 9) => {
      try {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert(t('settings.tip'), t('report.needAlbumPermission'));
          return;
        }
        const current = (formValues[fieldKey] || []) as string[];
        const remaining = Math.min(maxCount - current.length, maxCount);
        if (remaining <= 0) return;

        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsMultipleSelection: true,
          selectionLimit: remaining,
          quality: 0.8,
          ...(Platform.OS === 'ios' && {
            presentationStyle: ImagePicker.UIImagePickerPresentationStyle.FULL_SCREEN,
          }),
        });
        if (result.canceled) return;
        const newUris = result.assets.map((a) => a.uri);
        const combined = [...current, ...newUris].slice(0, maxCount);
        updateField(fieldKey, combined);
      } catch (e: any) {
        Alert.alert(t('settings.tip'), e?.message || t('report.selectImageFailed'));
      }
    },
    [formValues, updateField]
  );

  /** 移除某张图片（再次点击取消选中） */
  const removeImage = useCallback(
    (fieldKey: string, index: number) => {
      const current = ((formValues[fieldKey] || []) as string[]).slice();
      current.splice(index, 1);
      updateField(fieldKey, current);
    },
    [formValues, updateField]
  );

  /** 校验必填（含汇报对象） */
  const validate = (isDraft: boolean): boolean => {
    if (!template) return false;
    if (!isDraft && receiverList.length === 0) {
      Alert.alert(t('settings.tip'), t('report.selectReceiversRequired'));
      return false;
    }
    for (const field of template.fields) {
      if (field.required) {
        const val = formValues[field.key];
        if (val === undefined || val === null || val === '') {
          Alert.alert(t('settings.tip'), t('report.fillField', { label: field.label }));
          return false;
        }
        if (field.type === 'images' && Array.isArray(val) && val.length === 0) {
          Alert.alert(t('settings.tip'), t('report.addField', { label: field.label }));
          return false;
        }
      }
    }
    return true;
  };

  const handleSubmit = async (isDraft: boolean) => {
    if (!template || !templateId) return;
    if (!validate(isDraft)) return;
    setSubmitting(true);
    try {
      const content: Record<string, any> = {};
      for (const [key, val] of Object.entries(formValues)) {
        const field = template?.fields.find((f) => f.key === key);
        if (field?.type === 'number' && val !== '') {
          content[key] = Number(val);
        } else {
          content[key] = val;
        }
      }

      await createReport({
        templateId: Number(templateId),
        title: `${reportDate} ${template?.name || t('report.title')}`,
        content,
        reportDate,
        receiverIds: receiverList.map((r) => r.id),
        status: isDraft ? 0 : 20,
      });
      Alert.alert(t('settings.tip'), isDraft ? t('report.draftSaved') : t('report.submitSuccess'), [
        { text: t('settings.confirm'), onPress: () => router.back() },
      ]);
    } catch (e: any) {
      Alert.alert(t('report.submitFailed'), e?.message || t('report.retryLater'));
    } finally {
      setSubmitting(false);
    }
  };

  const renderField = (field: TemplateField) => {
    const value = formValues[field.key];
    switch (field.type) {
      case 'textarea':
        return (
          <View key={field.key} style={styles.fieldItem}>
            <Text style={styles.fieldLabel}>
              {field.label}
              {field.required && <Text style={styles.required}> *</Text>}
            </Text>
            <SafeTextInput
              style={[styles.input, styles.textareaInput]}
              placeholder={field.placeholder || t('report.enterField', { label: field.label })}
              placeholderTextColor={Theme.textPlaceholder}
              value={value}
              onChangeText={(text) => updateField(field.key, text)}
              multiline
            />
          </View>
        );
      case 'text':
        return (
          <View key={field.key} style={styles.fieldItem}>
            <Text style={styles.fieldLabel}>
              {field.label}
              {field.required && <Text style={styles.required}> *</Text>}
            </Text>
            <SafeTextInput
              style={styles.input}
              placeholder={field.placeholder || t('report.enterField', { label: field.label })}
              placeholderTextColor={Theme.textPlaceholder}
              value={value}
              onChangeText={(text) => updateField(field.key, text)}
            />
          </View>
        );
      case 'number':
        return (
          <View key={field.key} style={styles.fieldItem}>
            <Text style={styles.fieldLabel}>
              {field.label}
              {field.required && <Text style={styles.required}> *</Text>}
            </Text>
            <View style={styles.numberRow}>
              <SafeTextInput
                style={[styles.input, styles.numberInput]}
                placeholder={field.placeholder || t('report.enterField', { label: field.label })}
                placeholderTextColor={Theme.textPlaceholder}
                value={value}
                onChangeText={(text) => updateField(field.key, text)}
                keyboardType="numeric"
              />
              {field.unit ? <Text style={styles.unit}>{field.unit}</Text> : null}
            </View>
          </View>
        );
      case 'images': {
        const valueArr = (formValues[field.key] || []) as string[];
        const maxCount = Math.min(Number(field.maxCount) || 9, 9);
        return (
          <View key={field.key} style={styles.fieldItem}>
            <Text style={styles.fieldLabel}>{field.label}</Text>
            <View style={styles.imageList}>
              {valueArr.map((uri, idx) => (
                <Pressable
                  key={`${uri}-${idx}`}
                  style={styles.imageItem}
                  onPress={() => removeImage(field.key, idx)}
                >
                  <Image source={{ uri }} style={styles.imageThumb} resizeMode="cover" />
                  <View style={styles.imageCheckWrap}>
                    <IconFA name="check-circle" size={rpx(40)} color="#fff" />
                  </View>
                </Pressable>
              ))}
              {valueArr.length < maxCount && (
                <Pressable
                  style={styles.imagePicker}
                  onPress={() => pickImages(field.key, maxCount)}
                >
                  <Text style={styles.imagePickerPlus}>+</Text>
                </Pressable>
              )}
            </View>
          </View>
        );
      }
      case 'date':
        return (
          <View key={field.key} style={styles.fieldItem}>
            <Text style={styles.fieldLabel}>
              {field.label}
              {field.required && <Text style={styles.required}> *</Text>}
            </Text>
            <SafeTextInput
              style={styles.input}
              placeholder={t('report.selectDate')}
              placeholderTextColor={Theme.textPlaceholder}
              value={value}
              onChangeText={(text) => updateField(field.key, text)}
            />
          </View>
        );
      default:
        return null;
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={ReportTheme.primary} />
      </View>
    );
  }

  if (!template) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyText}>{t('report.templateNotFound')}</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.page}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        <View style={styles.dateRow}>
          <Text style={styles.dateLabel}>{t('report.reportDate')}</Text>
          <Text style={styles.dateValue}>{reportDate}</Text>
        </View>

        <View style={styles.fieldItem}>
          <Text style={styles.fieldLabel}>
            {t('report.receiverLabel')} <Text style={styles.required}>*</Text>
          </Text>
          <Pressable
            style={styles.receiverBlock}
            onPress={() => router.push('/report/select-receivers' as any)}
          >
            {receiverList.length > 0 ? (
              <Text style={styles.receiverNames} numberOfLines={2}>
                {receiverList.map((r) => r.name).join('、')}
              </Text>
            ) : (
              <Text style={styles.receiverPlaceholder}>{t('report.selectFromContacts')}</Text>
            )}
            <IconFA name="angle-right" size={16} color={Theme.textSecondary} />
          </Pressable>
        </View>

        {template.fields.map((field) => renderField(field))}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, rpx(24)) }]}>
        <Pressable
          style={[styles.btn, styles.draftBtn]}
          onPress={() => handleSubmit(true)}
          disabled={submitting}
        >
          <Text style={styles.draftBtnText}>{t('report.saveDraft')}</Text>
        </Pressable>
        <Pressable
          style={[styles.btn, styles.submitBtn]}
          onPress={() => handleSubmit(false)}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.submitBtnText}>{t('report.submit')}</Text>
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: ReportTheme.bgPage },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { fontSize: rpx(28), color: Theme.textSecondary },
  body: { flex: 1 },
  bodyContent: { padding: rpx(24), paddingBottom: rpx(180) },
  dateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Theme.bgWhite,
    borderRadius: rpx(12),
    padding: rpx(28),
    marginBottom: rpx(20),
    borderLeftWidth: 4,
    borderLeftColor: ReportTheme.primary,
  },
  dateLabel: { fontSize: rpx(30), color: Theme.textPrimary, fontWeight: '500' },
  dateValue: { fontSize: rpx(28), color: ReportTheme.primary, fontWeight: '500' },
  receiverBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: rpx(8),
    paddingHorizontal: rpx(20),
    paddingVertical: rpx(16),
    backgroundColor: '#E6F4FF60',
  },
  receiverNames: { flex: 1, fontSize: rpx(28), color: Theme.textPrimary },
  receiverPlaceholder: { flex: 1, fontSize: rpx(28), color: Theme.textPlaceholder },
  fieldItem: {
    backgroundColor: Theme.bgWhite,
    borderRadius: rpx(12),
    padding: rpx(28),
    marginBottom: rpx(16),
    shadowColor: '#4096ff',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  fieldLabel: {
    fontSize: rpx(28),
    color: Theme.textPrimary,
    fontWeight: '500',
    marginBottom: rpx(16),
  },
  required: { color: '#f56c6c' },
  input: {
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: rpx(8),
    paddingHorizontal: rpx(20),
    paddingVertical: rpx(16),
    fontSize: rpx(28),
    color: Theme.textPrimary,
    backgroundColor: ReportTheme.bgPage,
  },
  textareaInput: {
    minHeight: rpx(160),
    textAlignVertical: 'top',
  },
  numberRow: { flexDirection: 'row', alignItems: 'center' },
  numberInput: { flex: 1 },
  unit: { fontSize: rpx(28), color: Theme.textSecondary, marginLeft: rpx(12) },
  imageList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: rpx(16),
  },
  imageItem: {
    position: 'relative',
    width: rpx(160),
    height: rpx(160),
  },
  imageThumb: {
    width: '100%',
    height: '100%',
    borderRadius: rpx(8),
  },
  imageCheckWrap: {
    position: 'absolute',
    bottom: rpx(8),
    right: rpx(8),
    backgroundColor: ReportTheme.primary,
    borderRadius: rpx(20),
  },
  imagePicker: {
    width: rpx(160),
    height: rpx(160),
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: rpx(8),
    borderStyle: 'dashed',
    padding: rpx(16),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E6F4FF80',
  },
  imagePickerPlus: {
    fontSize: rpx(56),
    fontWeight: '200',
    color: ReportTheme.primary,
  },
  footer: {
    flexDirection: 'row',
    paddingHorizontal: rpx(24),
    paddingVertical: rpx(20),
    paddingBottom: rpx(48),
    backgroundColor: Theme.bgWhite,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Theme.border,
  },
  btn: {
    flex: 1,
    paddingVertical: rpx(24),
    borderRadius: rpx(8),
    alignItems: 'center',
    justifyContent: 'center',
  },
  draftBtn: {
    backgroundColor: ReportTheme.primaryLight,
    marginRight: rpx(16),
    borderWidth: 1,
    borderColor: Theme.border,
  },
  draftBtnText: { fontSize: rpx(30), color: ReportTheme.primary, fontWeight: '600' },
  submitBtn: {
    backgroundColor: ReportTheme.primary,
  },
  submitBtnText: { fontSize: rpx(30), color: '#fff', fontWeight: '600' },
});
