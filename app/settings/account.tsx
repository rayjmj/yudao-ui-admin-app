/**
 * 账号与安全：修改密码、绑定手机
 */
import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Theme, rpx } from '@/constants/theme';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { IconFA } from '@/src/platform/IconFA';
import { getCachedUserProfile } from '@/src/store/userProfile';

function maskMobile(mobile?: string, notBoundLabel?: string): string {
  if (!mobile || mobile.length < 11) return notBoundLabel ?? '';
  return mobile.slice(0, 3) + '****' + mobile.slice(-4);
}

export default function AccountSettingsScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const [mobile, setMobile] = useState<string>('');

  useEffect(() => {
    const profile = getCachedUserProfile();
    setMobile(profile?.mobile ?? '');
  }, []);

  return (
    <View style={styles.page}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + rpx(32) }]}
        showsVerticalScrollIndicator={false}
      >
        <Pressable
          style={styles.row}
          onPress={() => router.push('/settings/change-password' as any)}
        >
          <Text style={styles.rowLabel}>{t('account.changePassword')}</Text>
          <IconFA name="angle-right" size={16} color={Theme.textPlaceholder} />
        </Pressable>

        <Pressable
          style={styles.row}
          onPress={() => router.push('/settings/update-mobile' as any)}
        >
          <Text style={styles.rowLabel}>{t('account.bindMobile')}</Text>
          <View style={styles.rowRight}>
            <Text style={styles.rowValue}>{maskMobile(mobile, t('account.notBound'))}</Text>
            <IconFA name="angle-right" size={16} color={Theme.textPlaceholder} />
          </View>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Theme.bgPage },
  scroll: { flex: 1 },
  scrollContent: { paddingTop: rpx(16) },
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
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowValue: { fontSize: rpx(28), color: Theme.textSecondary },
});
