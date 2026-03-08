/**
 * Header 内的搜索栏占位
 * 点击跳转到全局搜索页 /search
 */
import React from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { IconFA } from '@/src/platform/IconFA';
import { Theme, rpx } from '@/constants/theme';

export default function HeaderSearchBar() {
  const { t } = useTranslation();
  const router = useAppRouter();

  return (
    <Pressable
      style={styles.wrap}
      onPress={() => router.push('/search')}
      hitSlop={8}
    >
      <IconFA name="search" size={16} color={Theme.textPlaceholder} style={styles.icon} />
      <Text style={styles.placeholder}>{t('search.placeholder')}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: rpx(8),
    paddingHorizontal: rpx(16),
    paddingVertical: rpx(10),
    marginHorizontal: rpx(16),
  },
  icon: { marginRight: rpx(8) },
  placeholder: {
    fontSize: rpx(28),
    color: Theme.textPlaceholder,
  },
});
