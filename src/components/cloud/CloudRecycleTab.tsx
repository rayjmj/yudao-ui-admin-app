/**
 * 云盘回收站 Tab：回收列表、恢复、永久删除
 */
import React from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator, RefreshControl } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconFA } from '@/src/platform/IconFA';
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
  const empty = !recycleLoading && recycleItems.length === 0;

  return (
    <>
      <View style={cloudStyles.spaceTabs}>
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

      <ScrollView
        style={cloudStyles.list}
        contentContainerStyle={empty ? cloudStyles.listEmpty : undefined}
        refreshControl={<RefreshControl refreshing={recycleRefreshing} onRefresh={onRefresh} />}
      >
        {recycleLoading ? (
          <View style={cloudStyles.loadingWrap}>
            <ActivityIndicator size="large" color={Theme.primary} />
          </View>
        ) : empty ? (
          <View style={cloudStyles.emptyState}>
            <IconFA name="trash-o" size={rpx(80)} color={Theme.textPlaceholder} style={cloudStyles.emptyIcon} />
            <Text style={cloudStyles.emptyText}>{t('cloud.recycleEmpty')}</Text>
          </View>
        ) : (
          recycleItems.map((item) => (
            <View key={`${item.resourceType}-${item.resourceId}`} style={cloudStyles.recycleRow}>
              <View style={cloudStyles.recycleInfo}>
                <IconFA
                  name={item.resourceType === 2 ? 'folder' : getFileIcon(item.resourceName).icon}
                  size={rpx(40)}
                  color={item.resourceType === 2 ? '#8B7355' : getFileIcon(item.resourceName).color}
                  style={cloudStyles.rowIcon}
                />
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
