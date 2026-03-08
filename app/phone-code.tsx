/**
 * 国家/地区区号选择页（从登录页手机号处跳转，参考企业微信）
 */
import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  Pressable,
  FlatList,
  StyleSheet,
  ListRenderItem,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme, rpx } from '@/constants/theme';
import { PHONE_CODES, type PhoneCodeItem } from '@/src/data/phoneCodes';
import { setPhoneCode } from '@/src/store/phoneCode';

export default function PhoneCodeScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const [keyword, setKeyword] = useState('');

  const filtered = useMemo(() => {
    const k = keyword.trim().toLowerCase();
    if (!k) return PHONE_CODES;
    return PHONE_CODES.filter(
      (item) =>
        item.name.toLowerCase().includes(k) || item.code.includes(k)
    );
  }, [keyword]);

  const onSelect = (item: PhoneCodeItem) => {
    setPhoneCode(item);
    (router as { back?: () => void }).back?.();
  };

  const renderItem: ListRenderItem<PhoneCodeItem> = ({ item }) => (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
      onPress={() => onSelect(item)}
    >
      <Text style={styles.rowName}>{item.name}</Text>
      <Text style={styles.rowCode}>+{item.code}</Text>
    </Pressable>
  );

  return (
    <View style={styles.page}>
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerInner}>
          <Pressable
            style={styles.backBtn}
            onPress={() => router.back()}
            hitSlop={12}
          >
            <Text style={styles.backArrow}>{'‹'}</Text>
          </Pressable>
          <Text style={styles.headerTitle}>{t('phoneCode.title')}</Text>
          <View style={styles.backBtn} />
        </View>
        <View style={styles.searchWrap}>
          <SafeTextInput
            style={styles.searchInput}
            placeholder={t('phoneCode.placeholder')}
            placeholderTextColor={Theme.textPlaceholder}
            value={keyword}
            onChangeText={setKeyword}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(item) => `${item.code}-${item.name}`}
        renderItem={renderItem}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>{t('phoneCode.empty')}</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: Theme.bgPage,
  },
  header: {
    backgroundColor: Theme.bgWhite,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  headerInner: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  backBtn: {
    width: 32,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  backArrow: {
    fontSize: 32,
    lineHeight: 34,
    color: Theme.textPrimary,
    fontWeight: '300',
  },
  headerTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
    color: Theme.textPrimary,
    textAlign: 'center',
  },
  searchWrap: {
    paddingHorizontal: rpx(24),
    paddingBottom: rpx(16),
  },
  searchInput: {
    height: rpx(72),
    borderRadius: rpx(8),
    backgroundColor: Theme.bgPage,
    paddingHorizontal: rpx(24),
    fontSize: rpx(28),
    color: Theme.textPrimary,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingVertical: rpx(8),
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: rpx(24),
    paddingHorizontal: rpx(32),
    backgroundColor: Theme.bgWhite,
    marginHorizontal: rpx(24),
    marginBottom: rpx(2),
    borderRadius: rpx(8),
  },
  rowPressed: {
    opacity: 0.7,
  },
  rowName: {
    fontSize: rpx(30),
    color: Theme.textPrimary,
  },
  rowCode: {
    fontSize: rpx(28),
    color: Theme.textSecondary,
  },
  empty: {
    padding: rpx(48),
    alignItems: 'center',
  },
  emptyText: {
    fontSize: rpx(28),
    color: Theme.textSecondary,
  },
});
