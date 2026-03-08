/**
 * 语言与地区设置：中、英、日，切换后立即生效
 */
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Theme, rpx } from '@/constants/theme';
import { IconFA } from '@/src/platform/IconFA';
import i18n from 'i18next';
import { SUPPORTED_LOCALES, getSavedLocale, saveLocale, type LocaleCode } from '@/src/i18n';

export default function LocaleSettingsScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [locale, setLocale] = useState<LocaleCode>('zh');

  const loadLocale = useCallback(async () => {
    const saved = await getSavedLocale();
    setLocale(saved);
  }, []);

  useEffect(() => {
    loadLocale();
  }, [loadLocale]);

  const handleSelect = async (value: LocaleCode) => {
    setLocale(value);
    await saveLocale(value);
    await i18n.changeLanguage(value);
  };

  return (
    <View style={styles.page}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + rpx(32) }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('locale.appLanguage')}</Text>
          {SUPPORTED_LOCALES.map((opt) => (
            <Pressable
              key={opt.value}
              style={styles.row}
              onPress={() => handleSelect(opt.value as LocaleCode)}
            >
              <Text style={styles.rowLabel}>{t(`locale.${opt.value}`)}</Text>
              {locale === opt.value ? (
                <IconFA name="check" size={18} color={Theme.primary} />
              ) : (
                <View style={styles.radioEmpty} />
              )}
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Theme.bgPage },
  scroll: { flex: 1 },
  scrollContent: { paddingTop: rpx(16) },
  section: { marginBottom: rpx(24) },
  sectionTitle: {
    fontSize: rpx(26),
    color: Theme.textSecondary,
    paddingVertical: rpx(12),
    paddingHorizontal: rpx(32),
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: rpx(28),
    paddingHorizontal: rpx(32),
    backgroundColor: Theme.bgWhite,
    marginBottom: StyleSheet.hairlineWidth,
  },
  rowLabel: { fontSize: rpx(30), color: Theme.textPrimary },
  radioEmpty: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: Theme.border },
});
