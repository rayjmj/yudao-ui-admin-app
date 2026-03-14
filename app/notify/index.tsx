import React from 'react';
import { View, FlatList, ActivityIndicator, RefreshControl } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNotifyList } from '@/src/hooks/notify';
import { NotifyTabBar, NotifyListItem, NotifyEmptyState } from '@/src/components/notify';
import { notifyStyles } from '@/src/features/notify';
import { TABS } from '@/src/features/notify/notifyConstants';

export default function NotifyListScreen() {
  const { t } = useTranslation();
  const {
    loading,
    refreshing,
    activeTab,
    setActiveTab,
    counts,
    filteredList,
    onRefresh,
    onItemPress,
  } = useNotifyList();

  if (loading && filteredList.length === 0) {
    return (
      <View style={notifyStyles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const showEmpty = filteredList.length === 0;
  const tabLabel = TABS[activeTab] ? t(TABS[activeTab].i18nKey as any) : '';
  const emptyLabel =
    activeTab === 0 ? t('notify.noMessage') : t('notify.noCategoryMessage', { label: tabLabel });

  return (
    <View style={notifyStyles.container}>
      <NotifyTabBar activeTab={activeTab} counts={counts} onTabChange={setActiveTab} />
      {showEmpty ? (
        <NotifyEmptyState label={emptyLabel} />
      ) : (
        <FlatList
          data={filteredList}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={notifyStyles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          renderItem={({ item }) => (
            <NotifyListItem
              item={item}
              showTag={activeTab === 0}
              onPress={() => onItemPress(item)}
            />
          )}
        />
      )}
    </View>
  );
}
