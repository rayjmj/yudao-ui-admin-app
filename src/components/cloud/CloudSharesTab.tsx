/**
 * 云盘分享 Tab：分享列表、状态、复制/编辑/取消
 */
import React from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator, RefreshControl } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconFA } from '@/src/platform/IconFA';
import { Theme, rpx } from '@/constants/theme';
import { SHARE_STATUS_KEYS, SHARE_STATUS_COLORS, RESOURCE_TYPE_KEYS } from '@/src/features/cloud/cloudConstants';
import { fmtDate, getFileIcon } from '@/src/features/cloud/cloudUtils';
import { cloudStyles } from './CloudStyles';
import type { CloudShareVO } from '@/src/services/cloud/share';

type CloudSharesTabProps = {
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
  const empty = !sharesLoading && shares.length === 0;

  return (
    <ScrollView
      style={cloudStyles.list}
      contentContainerStyle={empty ? cloudStyles.listEmpty : cloudStyles.shareListContent}
      refreshControl={<RefreshControl refreshing={sharesRefreshing} onRefresh={onRefresh} />}
    >
      {sharesLoading ? (
        <View style={cloudStyles.loadingWrap}>
          <ActivityIndicator size="large" color={Theme.primary} />
        </View>
      ) : empty ? (
        <View style={cloudStyles.emptyState}>
          <IconFA name="link" size={rpx(80)} color={Theme.textPlaceholder} style={cloudStyles.emptyIcon} />
          <Text style={cloudStyles.emptyText}>{t('cloud.noShares')}</Text>
        </View>
      ) : (
        <View style={cloudStyles.shareListWrap}>
          {shares.map((s) => (
            <View key={s.id}>
              <View style={cloudStyles.shareCard}>
                <View style={cloudStyles.shareCardLeft}>
                  <View style={cloudStyles.shareCardTop}>
                    <IconFA
                      name={s.resourceType === 2 ? 'folder' : getFileIcon(s.resourceName).icon}
                      size={rpx(40)}
                      color={s.resourceType === 2 ? '#8B7355' : getFileIcon(s.resourceName).color}
                      style={cloudStyles.shareCardIcon}
                    />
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
  );
}
