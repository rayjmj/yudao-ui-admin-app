/**
 * 修改手机号：用户可更改管理员创建账号时填写的手机号
 */
import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Theme, rpx } from '@/constants/theme';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { put } from '@/src/services/api';
import { getUserProfile } from '@/src/services/user';
import { setCachedUserProfile } from '@/src/store/userProfile';

function isValidMobile(mobile: string): boolean {
  return /^1[3-9]\d{9}$/.test(mobile.trim());
}

export default function UpdateMobileScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const [mobile, setMobile] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    const trimmed = mobile.trim();
    if (!trimmed) {
      Alert.alert(t('settings.tip'), t('updateMobile.enterMobile'));
      return;
    }
    if (!isValidMobile(trimmed)) {
      Alert.alert(t('settings.tip'), t('updateMobile.invalidMobile'));
      return;
    }
    setSubmitting(true);
    try {
      await put('/system/user/profile/update', { mobile: trimmed });
      const profile = await getUserProfile();
      await setCachedUserProfile(profile);
      Alert.alert(t('settings.success'), t('updateMobile.success'), [
        { text: t('settings.confirm'), onPress: () => router.back() },
      ]);
    } catch (e: unknown) {
      const msg = (e as { message?: string })?.message ?? t('updateMobile.failed');
      Alert.alert(t('settings.tip'), msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.page}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + rpx(32) }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.form}>
          <Text style={styles.label}>{t('updateMobile.newMobile')}</Text>
          <TextInput
            style={styles.input}
            placeholder={t('updateMobile.placeholder')}
            placeholderTextColor={Theme.textPlaceholder}
            value={mobile}
            onChangeText={setMobile}
            keyboardType="phone-pad"
            maxLength={11}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Text style={styles.hint}>{t('updateMobile.hint')}</Text>
          <Pressable
            style={({ pressed }) => [
              styles.submitBtn,
              pressed && styles.submitBtnPressed,
              submitting && styles.submitBtnDisabled,
            ]}
            onPress={handleSubmit}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.submitText}>{t('updateMobile.submit')}</Text>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Theme.bgPage },
  scroll: { flex: 1 },
  scrollContent: { padding: rpx(32), paddingTop: rpx(24) },
  form: {},
  label: {
    fontSize: rpx(28),
    color: Theme.textSecondary,
    marginBottom: rpx(12),
    marginTop: rpx(20),
  },
  input: {
    height: rpx(88),
    backgroundColor: Theme.bgWhite,
    borderRadius: 8,
    paddingHorizontal: rpx(24),
    fontSize: rpx(30),
    color: Theme.textPrimary,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Theme.border,
  },
  hint: {
    fontSize: rpx(24),
    color: Theme.textSecondary,
    marginTop: rpx(12),
  },
  submitBtn: {
    marginTop: rpx(48),
    height: rpx(88),
    backgroundColor: Theme.primary,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnPressed: { opacity: 0.9 },
  submitBtnDisabled: { opacity: 0.7 },
  submitText: { fontSize: rpx(32), color: '#fff', fontWeight: '600' },
});
