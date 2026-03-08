/**
 * 全局搜索页
 * - 动态 Tab：根据 App 内全部功能模块分类
 * - 实现搜索与结果展示
 */
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
  FlatList,
  ActivityIndicator,
  Image,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme, rpx } from '@/constants/theme';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { IconFA } from '@/src/platform/IconFA';
import { resolveAutoFocus } from '@/src/platform/useAutoFocus';
import { getSearchCategories } from '@/src/config/searchConfig';
import { doSearch, type SearchResultItem } from '@/src/services/search';
import { isUnauthorizedError } from '@/src/services/api';

const HEADER_BG = '#c2d6ed';

export default function SearchScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const params = useAppLocalSearchParams<{ q?: string }>();
  const [keyword, setKeyword] = useState(params.q ?? '');
  const [scope, setScope] = useState<string>('all');
  const [items, setItems] = useState<SearchResultItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const search = useCallback(async () => {
    const kw = keyword.trim();
    if (!kw) {
      setItems([]);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await doSearch({ keyword: kw, scope });
      setItems(res.items);
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      setError(e instanceof Error ? e.message : t('search.searchFailed'));
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [keyword, scope, t]);

  useEffect(() => {
    const t = setTimeout(search, 300);
    return () => clearTimeout(t);
  }, [search]);

  const handleCancel = () => (router as { back?: () => void }).back?.();

  const handleItemPress = (item: SearchResultItem) => {
    router.push(item.route as any);
  };

  const handleQuickEntry = (route?: string) => {
    if (route) router.push(route as any);
  };

  const categories = React.useMemo(() => {
    const list = getSearchCategories(t);
    return Array.isArray(list) && list.length > 0 ? list : [{ key: 'all', labelKey: 'search.categoryAll', searchable: true, label: t('search.categoryAll') }];
  }, [t]);
  const categoryKeys = React.useMemo(() => new Set(categories.map((c) => c.key)), [categories]);
  useEffect(() => {
    if (!categoryKeys.has(scope)) setScope('all');
  }, [scope, categoryKeys]);
  const kw = keyword.trim();
  const isNonSearchableScope = scope === 'attendance' || scope === 'cloud';
  const showQuickEntry = !kw && isNonSearchableScope;
  const cat = categories?.find((c) => c.key === scope);
  const quickRoute = cat?.route;

  return (
    <View style={styles.page}>
      {/* Header：蓝色背景，搜索栏 + 取消 */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.searchBar}>
          <IconFA name="search" size={18} color={Theme.textPlaceholder} style={styles.searchIcon} />
          <SafeTextInput
            style={styles.searchInput}
            placeholder={t('search.placeholder')}
            placeholderTextColor={Theme.textPlaceholder}
            value={keyword}
            onChangeText={setKeyword}
            returnKeyType="search"
            onSubmitEditing={search}
            autoFocus={resolveAutoFocus(true)}
          />
        </View>
        <Pressable onPress={handleCancel} style={styles.cancelBtn} hitSlop={8}>
          <Text style={styles.cancelText}>{t('search.cancel')}</Text>
        </Pressable>
      </View>

      {/* 顶部 Tab：白色背景，动态分类，点击收起键盘 */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabScroll}
        contentContainerStyle={styles.tabContent}
        keyboardShouldPersistTaps="handled"
      >
        {categories.map((tab) => (
          <Pressable
            key={tab.key}
            style={[styles.tabItem, scope === tab.key && styles.tabItemActive]}
            onPress={() => setScope(tab.key)}
          >
            <Text style={[styles.tabText, scope === tab.key && styles.tabTextActive]}>{tab.label}</Text>
            {scope === tab.key && <View style={styles.tabUnderline} />}
          </Pressable>
        ))}
      </ScrollView>

      {/* 内容区 */}
      <View style={styles.body}>
        {showQuickEntry && quickRoute ? (
          <View style={styles.quickEntry}>
            <Pressable style={styles.quickBtn} onPress={() => handleQuickEntry(quickRoute)}>
              <Text style={styles.quickBtnText}>{t('search.enterCategory', { label: cat?.label ?? t('search.all') })}</Text>
            </Pressable>
            {cat?.quickEntryHint ? (
              <Text style={styles.quickEntryHint}>{cat.quickEntryHint}</Text>
            ) : null}
          </View>
        ) : loading ? (
          <View style={styles.centered}>
            <ActivityIndicator size="large" color={Theme.primaryBlue} />
          </View>
        ) : error ? (
          <View style={styles.centered}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : !kw ? (
          <View style={styles.centered}>
            <Text style={styles.emptyText}>{t('search.inputHint')}</Text>
          </View>
        ) : items.length === 0 ? (
          <View style={styles.centered}>
            <Text style={styles.emptyText}>
              {isNonSearchableScope && cat?.quickEntryHint
                ? t('search.moduleNoSearch', { hint: cat.quickEntryHint })
                : scope === 'report'
                  ? t('search.reportEmpty')
                  : scope === 'meeting'
                    ? t('search.meetingEmpty')
                    : t('search.noResult')}
            </Text>
          </View>
        ) : (
          <FlatList
            data={items}
            keyExtractor={(item) => `${item.type}-${item.id}`}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => (
              <SearchResultRow item={item} onPress={() => handleItemPress(item)} />
            )}
          />
        )}
      </View>
    </View>
  );
}

function SearchResultRow({ item, onPress }: { item: SearchResultItem; onPress: () => void }) {
  const avatar = item.type === 'contact' && (item.raw as any)?.avatar;
  const iconName = item.iconName ?? 'list-alt';
  const iconColor = item.iconColor ?? Theme.primary;

  return (
    <Pressable style={styles.row} onPress={onPress}>
      {avatar ? (
        <Image source={{ uri: avatar }} style={styles.avatar} />
      ) : (
        <View style={[styles.avatar, styles.avatarPlaceholder, { backgroundColor: iconColor + '18' }]}>
          <IconFA name={iconName as any} size={rpx(32)} color={iconColor} />
        </View>
      )}
      <View style={styles.rowContent}>
        <Text style={styles.rowTitle} numberOfLines={1}>{item.title}</Text>
        {item.subtitle ? (
          <Text style={styles.rowSubtitle} numberOfLines={1}>{item.subtitle}</Text>
        ) : null}
      </View>
      <IconFA name="angle-right" size={14} color={Theme.textPlaceholder} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Theme.bgWhite },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: rpx(20),
    paddingTop: rpx(20),
    paddingBottom: rpx(24),
    backgroundColor: HEADER_BG,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    borderRadius: rpx(8),
    paddingHorizontal: rpx(14),
    paddingVertical: rpx(8),
    minHeight: rpx(64),
    marginRight: rpx(12),
  },
  searchIcon: { marginRight: rpx(8) },
  searchInput: {
    flex: 1,
    fontSize: rpx(28),
    color: Theme.textPrimary,
    paddingVertical: rpx(4),
    minHeight: rpx(36),
  },
  cancelBtn: { paddingVertical: rpx(8) },
  cancelText: { fontSize: rpx(28), color: '#409EFF' },
  tabScroll: { maxHeight: 44, backgroundColor: Theme.bgWhite },
  tabContent: {
    flexDirection: 'row',
    paddingHorizontal: rpx(20),
    paddingTop: rpx(16),
    paddingBottom: rpx(12),
    gap: rpx(24),
  },
  tabItem: {
    paddingVertical: rpx(8),
    paddingHorizontal: rpx(4),
  },
  tabItemActive: {},
  tabText: { fontSize: rpx(28), color: Theme.textSecondary },
  tabTextActive: { color: Theme.primaryBlue, fontWeight: '600' },
  tabUnderline: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: Theme.primaryBlue,
    borderRadius: 1,
  },
  body: { flex: 1, backgroundColor: Theme.bgWhite },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: rpx(40),
  },
  emptyText: { fontSize: rpx(28), color: Theme.textPlaceholder },
  errorText: { fontSize: rpx(28), color: Theme.textSecondary },
  quickEntry: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: rpx(40),
  },
  quickBtn: {
    paddingVertical: rpx(16),
    paddingHorizontal: rpx(48),
    backgroundColor: Theme.primaryBlue,
    borderRadius: rpx(12),
  },
  quickBtnText: { fontSize: rpx(28), color: '#fff', fontWeight: '500' },
  quickEntryHint: {
    marginTop: rpx(24),
    fontSize: rpx(26),
    color: Theme.textPlaceholder,
    textAlign: 'center',
    paddingHorizontal: rpx(40),
  },
  listContent: { paddingBottom: rpx(40) },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rpx(20),
    paddingHorizontal: rpx(24),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  avatar: {
    width: rpx(72),
    height: rpx(72),
    borderRadius: rpx(36),
    marginRight: rpx(16),
  },
  avatarPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowContent: { flex: 1 },
  rowTitle: {
    fontSize: rpx(28),
    color: Theme.textPrimary,
    fontWeight: '500',
    marginBottom: rpx(4),
  },
  rowSubtitle: {
    fontSize: rpx(24),
    color: Theme.textSecondary,
  },
});
