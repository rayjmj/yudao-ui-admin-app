/**
 * 写汇报页主逻辑
 */
import { useState, useCallback, useEffect, useRef } from 'react';
import { getErrorMessage } from '@/src/utils/logger';
import { Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { getTemplate, ReportTemplateVO } from '@/src/services/report/template';
import { createReport } from '@/src/services/report/report';
import { useReportReceivers } from '@/src/contexts/ReportReceiverContext';
import { getSimpleUserList } from '@/src/services/systemUser';
import { getLang, initFormValues, buildContentForSubmit } from '@/src/features/report/createUtils';
import { DEFAULT_MAX_IMAGES, DEFAULT_IMAGE_QUALITY } from '@/src/features/report/createConstants';

export function useReportCreate() {
  const { t, i18n } = useTranslation();
  const router = useAppRouter();
  const { templateId } = useAppLocalSearchParams<{ templateId: string }>();
  const { receiverList, setReceiverList } = useReportReceivers();
  const initedReceiversForTemplate = useRef<string | null>(null);

  const [template, setTemplate] = useState<ReportTemplateVO | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formValues, setFormValues] = useState<Record<string, any>>({});
  const [reportDate] = useState<string>(new Date().toISOString().split('T')[0]);

  const lang = getLang(i18n.language);

  const loadTemplate = useCallback(async () => {
    if (!templateId) return;
    try {
      const data = await getTemplate(Number(templateId), lang ? { lang } : undefined);
      setTemplate(data);
      setFormValues(initFormValues(data.fields || []));

      if (initedReceiversForTemplate.current !== templateId && data.defaultReceiverIds?.length) {
        initedReceiversForTemplate.current = templateId;
        const allUsers = await getSimpleUserList();
        const idToName = new Map(
          allUsers.map((u) => [u.id, u.nickname || u.username || t('report.unknown')])
        );
        setReceiverList(
          data.defaultReceiverIds.map((id) => ({
            id,
            name: idToName.get(id) || t('report.unknown'),
          }))
        );
      } else if (initedReceiversForTemplate.current !== templateId) {
        initedReceiversForTemplate.current = templateId;
        setReceiverList([]);
      }
    } catch (e: unknown) {
      Alert.alert(t('report.loadFailed'), getErrorMessage(e) || t('report.getTemplateFailed'));
    } finally {
      setLoading(false);
    }
  }, [templateId, lang, setReceiverList, t]);

  useEffect(() => {
    loadTemplate();
  }, [loadTemplate]);

  const updateField = useCallback((key: string, value: any) => {
    setFormValues((prev) => ({ ...prev, [key]: value }));
  }, []);

  const pickImages = useCallback(
    async (fieldKey: string, maxCount: number = DEFAULT_MAX_IMAGES) => {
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
          quality: DEFAULT_IMAGE_QUALITY,
          ...(Platform.OS === 'ios' && {
            presentationStyle: ImagePicker.UIImagePickerPresentationStyle.FULL_SCREEN,
          }),
        });
        if (result.canceled || !result.assets) return;
        const newUris = result.assets.map((a) => a.uri);
        const combined = [...current, ...newUris].slice(0, maxCount);
        updateField(fieldKey, combined);
      } catch (e: unknown) {
        Alert.alert(t('settings.tip'), getErrorMessage(e) || t('report.selectImageFailed'));
      }
    },
    [formValues, updateField, t]
  );

  const removeImage = useCallback(
    (fieldKey: string, index: number) => {
      const current = ((formValues[fieldKey] || []) as string[]).slice();
      current.splice(index, 1);
      updateField(fieldKey, current);
    },
    [formValues, updateField]
  );

  const validate = useCallback(
    (isDraft: boolean): boolean => {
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
    },
    [template, receiverList, formValues, t]
  );

  const handleSubmit = useCallback(
    async (isDraft: boolean) => {
      if (!template || !templateId) return;
      if (!validate(isDraft)) return;
      setSubmitting(true);
      try {
        const content = buildContentForSubmit(formValues, template);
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
      } catch (e: unknown) {
        Alert.alert(t('report.submitFailed'), getErrorMessage(e) || t('report.retryLater'));
      } finally {
        setSubmitting(false);
      }
    },
    [template, templateId, reportDate, formValues, receiverList, validate, t, router]
  );

  return {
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
  };
}
