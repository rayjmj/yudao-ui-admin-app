/**
 * 云盘文件 Tab：空间切换、面包屑、文件列表、搜索
 */
import React from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator, RefreshControl } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconFA } from '@/src/platform/IconFA';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { resolveAutoFocus } from '@/src/platform/useAutoFocus';
import { Theme, rpx } from '@/constants/theme';
import { formatFileSize } from '@/src/services/cloud/constants';
import { SPACE_TAB_KEYS } from '@/src/features/cloud/cloudConstants';
import { getFileIcon, fmtDate } from '@/src/features/cloud/cloudUtils';
import { cloudStyles } from './CloudStyles';
import type { CloudFolderVO, CloudFileVO } from '@/src/services/cloud/types';

type CloudFilesTabProps = {
  spaceType: number;
  setSpaceType: (s: number) => void;
  folderId: number | null;
  breadcrumb: CloudFolderVO[];
  folders: CloudFolderVO[];
  files: CloudFileVO[];
  loading: boolean;
  refreshing: boolean;
  searchVisible: boolean;
  searchKeyword: string;
  onSearchChange: (v: string) => void;
  openSearch: () => void;
  closeSearch: () => void;
  handleSearchBlur: () => void;
  skipCloseOnBlurRef: React.MutableRefObject<boolean>;
  onRefresh: () => void;
  handleFolderPress: (f: CloudFolderVO) => void;
  handleBreadcrumbPress: (index: number) => void;
  showFolderActions: (f: CloudFolderVO) => void;
  showFileActions: (f: CloudFileVO) => void;
  handleFilePress: (f: CloudFileVO) => void;
};

export function CloudFilesTab({
  spaceType,
  setSpaceType,
  folderId,
  breadcrumb,
  folders,
  files,
  loading,
  refreshing,
  searchVisible,
  searchKeyword,
  onSearchChange,
  openSearch,
  closeSearch,
  handleSearchBlur,
  skipCloseOnBlurRef,
  onRefresh,
  handleFolderPress,
  handleBreadcrumbPress,
  showFolderActions,
  showFileActions,
  handleFilePress,
}: CloudFilesTabProps) {
  const { t } = useTranslation();
  const kw = searchKeyword.trim().toLowerCase();
  const filteredFolders = kw ? folders.filter((f) => f.name.toLowerCase().includes(kw)) : folders;
  const filteredFiles = kw ? files.filter((f) => f.name.toLowerCase().includes(kw)) : files;
  const empty = !loading && filteredFolders.length === 0 && filteredFiles.length === 0;

  return (
    <ScrollView
      style={cloudStyles.list}
      contentContainerStyle={empty ? cloudStyles.listEmpty : undefined}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      keyboardShouldPersistTaps="always"
    >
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
              onChangeText={onSearchChange}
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
                onPress={() => onSearchChange('')}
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

      {breadcrumb.length > 0 && (
        <View style={cloudStyles.breadcrumb}>
          <Pressable onPress={() => handleBreadcrumbPress(-1)}>
            <Text style={cloudStyles.breadcrumbItem}>
              {t(SPACE_TAB_KEYS.find((tab) => tab.key === spaceType)?.labelKey ?? 'cloud.spacePersonal')}
            </Text>
          </Pressable>
          {breadcrumb.map((item, index) => (
            <React.Fragment key={item.id}>
              <Text style={cloudStyles.breadcrumbSep}> / </Text>
              <Pressable onPress={() => handleBreadcrumbPress(index)}>
                <Text style={cloudStyles.breadcrumbItem}>{item.name}</Text>
              </Pressable>
            </React.Fragment>
          ))}
        </View>
      )}

      {loading ? (
        <View style={cloudStyles.loadingWrap}>
          <ActivityIndicator size="large" color={Theme.primary} />
        </View>
      ) : empty ? (
        <View style={cloudStyles.emptyState}>
          <IconFA name="folder" size={rpx(80)} color={Theme.textPlaceholder} style={cloudStyles.emptyIcon} />
          <Text style={cloudStyles.emptyText}>{kw ? t('cloud.noMatchFileFolder') : t('cloud.noFiles')}</Text>
        </View>
      ) : (
        <>
          {filteredFolders.map((f) => (
            <View key={'f-' + f.id} style={cloudStyles.row}>
              <Pressable style={cloudStyles.rowMain} onPress={() => handleFolderPress(f)}>
                <View style={[cloudStyles.rowIconWrap, { backgroundColor: '#fff3e6' }]}>
                  <IconFA name="folder" size={rpx(40)} color="#fa8c16" />
                </View>
                <View style={cloudStyles.rowTexts}>
                  <Text style={cloudStyles.rowName} numberOfLines={1}>{f.name}</Text>
                </View>
              </Pressable>
              <Pressable style={cloudStyles.rowAction} onPress={() => showFolderActions(f)} hitSlop={12}>
                <Text style={cloudStyles.rowActionMore}>⋯</Text>
              </Pressable>
            </View>
          ))}
          {filteredFiles.map((f) => {
            const fi = getFileIcon(f.name);
            return (
              <View key={'file-' + f.id} style={cloudStyles.row}>
                <Pressable style={cloudStyles.rowMain} onPress={() => handleFilePress(f)}>
                  <View style={[cloudStyles.rowIconWrap, { backgroundColor: fi.color + '1A' }]}>
                    <IconFA name={fi.icon} size={rpx(40)} color={fi.color} />
                  </View>
                  <View style={cloudStyles.rowTexts}>
                    <Text style={cloudStyles.rowName} numberOfLines={1}>{f.name}</Text>
                    <Text style={cloudStyles.rowSub}>{fmtDate(f.createTime)}  {formatFileSize(f.size)}</Text>
                  </View>
                </Pressable>
                <Pressable style={cloudStyles.rowAction} onPress={() => showFileActions(f)} hitSlop={12}>
                  <Text style={cloudStyles.rowActionMore}>⋯</Text>
                </Pressable>
              </View>
            );
          })}
        </>
      )}
    </ScrollView>
  );
}
