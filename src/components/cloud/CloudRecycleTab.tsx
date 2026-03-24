/**
 * 云盘回收站 Tab：回收列表、恢复、永久删除
 */
import React, { useRef, useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator, RefreshControl } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconFA } from '@/src/platform/IconFA';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { resolveAutoFocus } from '@/src/platform/useAutoFocus';
import { Theme, rpx } from '@/constants/theme';
import { formatFileSize } from '@/src/services/cloud/constants';
import { SPACE_TAB_KEYS } from '@/src/features/cloud/cloudConstants';
import { fmtDate, getFileIcon } from '@/src/features/cloud/cloudUtils';
import { cloudStyles } from './CloudStyles';
import type { CloudRecycleItemVO } from '@/src/services/cloud/recycle';

type CloudRecycleTabProps = {
  spaceType: number;
  setSpaceType: (s: number) => void;
  recycleItems: CloudRecycleItemVO[];
  recycleLoading: boolean;
  recycleRefreshing: boolean;
  onRefresh: () => void;
  handleRestoreRecycle: (item: CloudRecycleItemVO) => void;
  handlePermanentDelete: (item: CloudRecycleItemVO) => void;
};

export function CloudRecycleTab({
  spaceType,
  setSpaceType,
  recycleItems,
  recycleLoading,
  recycleRefreshing,
  onRefresh,
  handleRestoreRecycle,
  handlePermanentDelete,
}: CloudRecycleTabProps) {
  const { t } = useTranslation();
  const [searchVisible, setSearchVisible] = useState(false);
  const [searchKeyword, setSearchKeyword] = useState('');
  const skipCloseOnBlurRef = useRef(false);

  const openSearch = () => setSearchVisible(true);
  const closeSearch = () => { setSearchVisible(false); setSearchKeyword(''); };
  const handleSearchBlur = () => {
    if (skipCloseOnBlurRef.current) { skipCloseOnBlurRef.current = false; return; }
    if (!searchKeyword.trim()) closeSearch();
  };

  const kw = searchKeyword.trim().toLowerCase();
  const filteredItems = kw ? recycleItems.filter((item) => item.resourceName.toLowerCase().includes(kw)) : recycleItems;
  const empty = !recycleLoading && filteredItems.length === 0;

  return (
    <>
      <View style={cloudStyles.spaceTabs}>
        <View style={cloudStyles.spaceTabsLeft}>
          {SPACE_TAB_KEYS.map((tab) => (
            <Pressable
              key={tab.key}
              style={[cloudStyles.spaceTab, spaceType === tab.key && cloudStyles.spaceTabActive]}
              onPress={() => setSpaceType(tab.key)}
            >
              <Text style={[cloudStyles.spaceTabText, spaceType === tab.key && cloudStyles.spaceTabTextActive]}>
                {t(tab.labelKey)}
              </Text>
            </Pressable>
          ))}
        </View>
        <Pressable
          style={({ pressed }) => [cloudStyles.searchBtn, pressed && cloudStyles.searchBtnPressed]}
          onPress={() => (searchVisible ? closeSearch() : openSearch())}
          hitSlop={16}
          accessibilityLabel={t('cloud.searchFile')}
        >
          <IconFA name="search" size={rpx(30)} color={searchVisible ? '#1890ff' : Theme.textSecondary} />
        </Pressable>
      </View>

      {searchVisible && (
        <View style={cloudStyles.searchBar}>
          <View style={cloudStyles.searchInputWrap}>
            <SafeTextInput
              style={cloudStyles.searchInput}
              placeholder={t('cloud.searchPlaceholder')}
              placeholderTextColor={Theme.textPlaceholder}
              value={searchKeyword}
              onChangeText={setSearchKeyword}
              autoFocus={resolveAutoFocus(true)}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="done"
              onSubmitEditing={closeSearch}
              onBlur={handleSearchBlur}
            />
            {searchKeyword.length > 0 && (
              <Pressable
                onPressIn={() => { skipCloseOnBlurRef.current = true; }}
                onPress={() => setSearchKeyword('')}
                style={cloudStyles.searchClearIcon}
                hitSlop={8}
              >
                <IconFA name="times-circle" size={rpx(28)} color={Theme.textPlaceholder} />
              </Pressable>
            )}
          </View>
          <Pressable onPress={closeSearch} style={cloudStyles.searchClose} hitSlop={8}>
            <Text style={cloudStyles.searchClearText}>{t('common.close')}</Text>
          </Pressable>
        </View>
      )}

      <ScrollView
        style={cloudStyles.list}
        contentContainerStyle={empty ? cloudStyles.listEmpty : undefined}
        refreshControl={<RefreshControl refreshing={recycleRefreshing} onRefresh={onRefresh} />}
        keyboardShouldPersistTaps="always"
      >
        {recycleLoading ? (
          <View style={cloudStyles.loadingWrap}>
            <ActivityIndicator size="large" color={Theme.primary} />
          </View>
        ) : empty ? (
        <View style={cloudStyles.emptyState}>
          <IconFA name="trash-o" size={rpx(80)} color={Theme.textPlaceholder} style={cloudStyles.emptyIcon} />
          <Text style={cloudStyles.emptyText}>{kw ? t('cloud.noMatchFileFolder') : t('cloud.recycleEmpty')}</Text>
        </View>
        ) : (
          filteredItems.map((item) => (
            <View key={`${item.resourceType}-${item.resourceId}`} style={cloudStyles.recycleRow}>
              <View style={cloudStyles.recycleInfo}>
                <View style={[cloudStyles.rowIconWrap, { backgroundColor: item.resourceType === 2 ? '#fff3e6' : (getFileIcon(item.resourceName).color + '1A') }]}>
                  <IconFA
                    name={item.resourceType === 2 ? 'folder' : getFileIcon(item.resourceName).icon}
                    size={rpx(40)}
                    color={item.resourceType === 2 ? '#fa8c16' : getFileIcon(item.resourceName).color}
                  />
                </View>
                <View style={cloudStyles.recycleTexts}>
                  <Text style={cloudStyles.rowName} numberOfLines={1}>{item.resourceName}</Text>
                  <Text style={cloudStyles.recycleMeta}>
                    {item.size > 0 ? formatFileSize(item.size) + ' · ' : ''}
                    {item.deletedTime ? fmtDate(item.deletedTime) : ''} {t('cloud.deleted')}
                    {item.deletedByName ? ` · ${item.deletedByName}` : ''}
                  </Text>
                </View>
              </View>
              <View style={cloudStyles.recycleActions}>
                <Pressable style={cloudStyles.recycleBtn} onPress={() => handleRestoreRecycle(item)}>
                  <Text style={cloudStyles.recycleBtnRestore}>{t('cloud.restore')}</Text>
                </Pressable>
                <Pressable style={cloudStyles.recycleBtn} onPress={() => handlePermanentDelete(item)}>
                  <Text style={cloudStyles.recycleBtnDelete}>{t('cloud.delete')}</Text>
                </Pressable>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </>
  );
}
