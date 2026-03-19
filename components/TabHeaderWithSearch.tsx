/**
 * Tab 页通用 Header：标题行 + 下方搜索栏
 * 搜索栏紧贴 Header 下方，点击跳转全局搜索页
 */
import React from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconFA } from '@/src/platform/IconFA';
import { Theme, rpx } from '@/constants/theme';
import { useSidebar } from '@/src/contexts/SidebarContext';
import { useCloseSwipeMenu } from '@/src/contexts/SwipeMenuContext';
import { OfflineBanner } from '@/src/components/OfflineBanner';

const HEADER_BG = '#c2d6ed';

type TabHeaderWithSearchProps = {
  title: string;
  headerRight?: React.ReactNode;
};

export default function TabHeaderWithSearch({ title, headerRight }: TabHeaderWithSearchProps) {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const { openSidebar } = useSidebar();
  const closeSwipeMenu = useCloseSwipeMenu();

  const onMenuPress = () => {
    closeSwipeMenu?.();
    openSidebar();
  };

  const onSearchPress = () => {
    closeSwipeMenu?.();
    router.push('/search');
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header 行：菜单 | 标题（绝对居中）| 右侧 */}
      <View style={styles.headerRow}>
        <Pressable hitSlop={12} onPress={onMenuPress} style={styles.headerLeft}>
          <Text style={styles.menuIcon}>☰</Text>
        </Pressable>
        <Pressable style={styles.titleCenter} onPress={() => closeSwipeMenu?.()} pointerEvents="box-only">
          <Text style={styles.title} numberOfLines={1}>{title}</Text>
        </Pressable>
        <View style={styles.headerRight}>
          {headerRight ?? null}
        </View>
      </View>
      {/* 无网络提示：占位式，放在 Header 与搜索栏之间（类似微信） */}
      <OfflineBanner mode="inline" />
      {/* 搜索栏：紧贴 Header 下方 */}
      <View style={styles.searchWrap}>
        <Pressable
          style={styles.searchBar}
          onPress={onSearchPress}
          hitSlop={8}
        >
          <View style={styles.searchPlaceholderWrap}>
            <IconFA name="search" size={16} color={Theme.textPlaceholder} style={styles.searchIcon} />
            <Text style={styles.placeholder}>{t('search.placeholder')}</Text>
          </View>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: HEADER_BG,
    paddingBottom: rpx(12),
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 44,
    paddingHorizontal: 16,
  },
  headerLeft: { minWidth: 44, justifyContent: 'center' },
  menuIcon: { fontSize: 22, color: Theme.textPrimary },
  titleCenter: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    left: 60,
    right: 60,
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    color: Theme.textPrimary,
    textAlign: 'center',
  },
  headerRight: { minWidth: 44, alignItems: 'flex-end', justifyContent: 'center' },
  searchWrap: {
    paddingHorizontal: rpx(20),
    paddingTop: rpx(16),
    paddingBottom: rpx(20),
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'stretch',
    backgroundColor: '#fff',
    borderRadius: rpx(8),
    paddingHorizontal: rpx(16),
    paddingVertical: rpx(18),
    minHeight: rpx(78),
  },
  searchPlaceholderWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchIcon: { marginRight: rpx(8) },
  placeholder: {
    fontSize: rpx(30),
    color: Theme.textPlaceholder,
  },
});
