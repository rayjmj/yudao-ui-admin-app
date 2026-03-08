/**
 * 修改密码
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
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme, rpx } from '@/constants/theme';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { put } from '@/src/services/api';

export default function ChangePasswordScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!oldPassword.trim()) {
      Alert.alert(t('settings.tip'), t('settingsChangePassword.placeholderOld'));
      return;
    }
    if (!newPassword.trim()) {
      Alert.alert(t('settings.tip'), t('settingsChangePassword.placeholderNew'));
      return;
    }
    if (newPassword.length < 6) {
      Alert.alert(t('settings.tip'), t('settingsChangePassword.minPasswordLength'));
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert(t('settings.tip'), t('settingsChangePassword.passwordMismatch'));
      return;
    }
    setSubmitting(true);
    try {
      await put('/system/user/profile/update-password', {
        oldPassword: oldPassword.trim(),
        newPassword: newPassword.trim(),
      });
      Alert.alert(t('settings.success'), t('settingsChangePassword.successMessage'), [
        { text: t('settings.confirm'), onPress: () => router.back() },
      ]);
    } catch (e: unknown) {
      const msg = (e as { message?: string })?.message ?? t('updateMobile.failed');
      Alert.alert(t('settings.tip'), msg.includes('401') ? t('settingsChangePassword.wrongPassword') : msg);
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
          <Text style={styles.label}>{t('settingsChangePassword.oldPwd')}</Text>
          <TextInput
            style={styles.input}
            placeholder={t('settingsChangePassword.placeholderOld')}
            placeholderTextColor={Theme.textPlaceholder}
            value={oldPassword}
            onChangeText={setOldPassword}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Text style={styles.label}>{t('settingsChangePassword.newPwd')}</Text>
          <TextInput
            style={styles.input}
            placeholder={t('settingsChangePassword.placeholderNew')}
            placeholderTextColor={Theme.textPlaceholder}
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Text style={styles.label}>{t('settingsChangePassword.confirmPwd')}</Text>
          <TextInput
            style={styles.input}
            placeholder={t('settingsChangePassword.placeholderConfirm')}
            placeholderTextColor={Theme.textPlaceholder}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Pressable
            style={({ pressed }) => [styles.submitBtn, pressed && styles.submitBtnPressed, submitting && styles.submitBtnDisabled]}
            onPress={handleSubmit}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.submitText}>{t('settingsChangePassword.submit')}</Text>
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
