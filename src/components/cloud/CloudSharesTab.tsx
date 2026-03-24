/**
 * 云盘分享 Tab：分享列表、状态、复制/编辑/取消
 */
import React, { useRef, useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator, RefreshControl } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconFA } from '@/src/platform/IconFA';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { resolveAutoFocus } from '@/src/platform/useAutoFocus';
import { Theme, rpx } from '@/constants/theme';
import { SHARE_STATUS_KEYS, SHARE_STATUS_COLORS, RESOURCE_TYPE_KEYS, SPACE_TAB_KEYS } from '@/src/features/cloud/cloudConstants';
import { fmtDate, getFileIcon } from '@/src/features/cloud/cloudUtils';
import { cloudStyles } from './CloudStyles';
import type { CloudShareVO } from '@/src/services/cloud/share';

type CloudSharesTabProps = {
  spaceType: number;
  setSpaceType: (s: number) => void;
  shares: CloudShareVO[];
  sharesLoading: boolean;
  sharesRefreshing: boolean;
  shareListCopyId: number | null;
  onRefresh: () => void;
  handleCopyShareLinkFromList: (share: CloudShareVO) => void;
  openShareEdit: (share: CloudShareVO) => void;
  handleCancelShare: (share: CloudShareVO) => void;
};

export function CloudSharesTab({
  spaceType,
  setSpaceType,
  shares,
  sharesLoading,
  sharesRefreshing,
  shareListCopyId,
  onRefresh,
  handleCopyShareLinkFromList,
  openShareEdit,
  handleCancelShare,
}: CloudSharesTabProps) {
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
  const filteredShares = kw ? shares.filter((s) => s.resourceName.toLowerCase().includes(kw)) : shares;
  const empty = !sharesLoading && filteredShares.length === 0;

  return (
    <>
      {/* 空间切换 + 搜索按钮 */}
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

      {/* 搜索栏 */}
      {searchVisible && (
        <View style={cloudStyles.searchBar}>
          <View style={cloudStyles.searchInputWrap}>
            <SafeTextInput
              style={cloudStyles.searchInput}
              placeholder={t('cloud.searchFileName')}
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
        contentContainerStyle={empty ? cloudStyles.listEmpty : cloudStyles.shareListContent}
        refreshControl={<RefreshControl refreshing={sharesRefreshing} onRefresh={onRefresh} />}
        keyboardShouldPersistTaps="always"
      >
        {sharesLoading ? (
        <View style={cloudStyles.loadingWrap}>
          <ActivityIndicator size="large" color={Theme.primary} />
        </View>
      ) : empty ? (
        <View style={cloudStyles.emptyState}>
          <IconFA name="link" size={rpx(80)} color={Theme.textPlaceholder} style={cloudStyles.emptyIcon} />
          <Text style={cloudStyles.emptyText}>{kw ? t('cloud.noMatchFileFolder') : t('cloud.noShares')}</Text>
        </View>
      ) : (
        <View style={cloudStyles.shareListWrap}>
          {filteredShares.map((s) => (
            <View key={s.id}>
              <View style={cloudStyles.shareCard}>
                <View style={cloudStyles.shareCardLeft}>
                  <View style={cloudStyles.shareCardTop}>
                    <View style={[cloudStyles.shareCardIconWrap, { backgroundColor: s.resourceType === 2 ? '#fff3e6' : (getFileIcon(s.resourceName).color + '1A') }]}>
                      <IconFA
                        name={s.resourceType === 2 ? 'folder' : getFileIcon(s.resourceName).icon}
                        size={rpx(36)}
                        color={s.resourceType === 2 ? '#fa8c16' : getFileIcon(s.resourceName).color}
                      />
                    </View>
                    <Text style={cloudStyles.shareCardName} numberOfLines={1}>{s.resourceName}</Text>
                  </View>
                  <View style={cloudStyles.shareCardMeta}>
                    <Text style={cloudStyles.shareCardMetaLine} numberOfLines={1}>
                      {t(RESOURCE_TYPE_KEYS[s.resourceType] || 'common.unknown')}
                      {' · '}
                      {t('cloud.viewCount', { n: s.viewCount })}
                      {' '}
                      {t('cloud.downloadCount', { n: s.downloadCount })}
                    </Text>
                    <Text style={cloudStyles.shareCardMetaLine} numberOfLines={1}>
                      {s.createTime ? fmtDate(s.createTime) : '—'}
                      {s.expireTime ? ` · ${t('cloud.expireAt', { date: fmtDate(s.expireTime) })}` : ` · ${t('cloud.validForever')}`}
                    </Text>
                  </View>
                </View>
                <View style={cloudStyles.shareCardRight}>
                  <View style={[cloudStyles.shareCardBadge, { backgroundColor: SHARE_STATUS_COLORS[s.status] || '#999' }]}>
                    <Text style={cloudStyles.shareCardBadgeText}>
                      {s.status in SHARE_STATUS_KEYS ? t(SHARE_STATUS_KEYS[s.status]) : t('common.unknown')}
                    </Text>
                  </View>
                  {s.status !== 3 && (
                    <View style={cloudStyles.shareCardActions}>
                      <Pressable
                        style={cloudStyles.shareCardActionBtn}
                        onPress={() => handleCopyShareLinkFromList(s)}
                        accessibilityLabel={shareListCopyId === s.id ? t('cloud.copied') : shareListCopyId === -s.id ? t('cloud.copyFailed') : t('cloud.copyLink')}
                        accessibilityRole="button"
                      >
                        <IconFA
                          name={shareListCopyId === s.id ? 'check' : 'copy'}
                          size={rpx(36)}
                          color={shareListCopyId === s.id ? Theme.primary : '#1890ff'}
                        />
                      </Pressable>
                      {s.status === 1 && (
                        <>
                          <Pressable
                            style={cloudStyles.shareCardActionBtn}
                            onPress={() => openShareEdit(s)}
                            accessibilityLabel={t('cloud.edit')}
                            accessibilityRole="button"
                          >
                            <IconFA name="pencil" size={rpx(36)} color="#1890ff" />
                          </Pressable>
                          <Pressable
                            style={cloudStyles.shareCardActionBtn}
                            onPress={() => handleCancelShare(s)}
                            accessibilityLabel={t('cloud.cancelShare')}
                            accessibilityRole="button"
                          >
                            <IconFA name="trash-o" size={rpx(36)} color="#ff4d4f" />
                          </Pressable>
                        </>
                      )}
                    </View>
                  )}
                </View>
              </View>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
    </>
  );
}
