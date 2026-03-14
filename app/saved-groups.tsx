/**
 * 已保存的群聊 — 仅展示用户勾选「保存到通讯录」的群，从通讯录快速进群
 * 展示群名称（后端 group-display-names），群头像与消息列表一致（成员头像九宫格）
 */
import React, { useCallback } from 'react';
import { View, FlatList, ActivityIndicator, RefreshControl } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { rpx } from '@/constants/theme';
import type { RcSubscription } from '@/src/services/im/rocketChat';
import { ensureRoomUnhidden } from '@/src/features/savedGroups/savedGroupsUtils';
import { ACCENT } from '@/src/features/savedGroups/savedGroupsConstants';
import { savedGroupsStyles } from '@/src/features/savedGroups/savedGroupsStyles';
import { useSavedGroupsList } from '@/src/hooks/savedGroups';
import {
  SavedGroupsHeader,
  SavedGroupsSearchBar,
  SavedGroupsRow,
  SavedGroupsEmpty,
} from '@/src/components/savedGroups';

export default function SavedGroupsScreen() {
  const insets = useSafeAreaInsets();
  const router = useAppRouter();
  const {
    list,
    displayList,
    groupAvatarListMap,
    loading,
    refreshing,
    keyword,
    setKeyword,
    onRefresh,
    resolveGroupName,
    onViewableItemsChanged,
    viewabilityConfig,
  } = useSavedGroupsList();

  const openRoom = useCallback(
    (item: RcSubscription) => {
      ensureRoomUnhidden(item.rid);
      router.push({
        pathname: '/im/room/[roomId]',
        params: {
          roomId: item.rid,
          roomType: item.t || 'p',
          name: resolveGroupName(item),
        },
      } as any);
    },
    [router, resolveGroupName]
  );

  if (loading && list.length === 0) {
    return (
      <View style={savedGroupsStyles.page}>
        <SavedGroupsHeader paddingTop={insets.top} />
        <View style={savedGroupsStyles.loadingWrap}>
          <ActivityIndicator size="large" color={ACCENT} />
        </View>
      </View>
    );
  }

  return (
    <View style={savedGroupsStyles.page}>
      <SavedGroupsHeader paddingTop={insets.top} />
      <SavedGroupsSearchBar value={keyword} onChangeText={setKeyword} />
      <FlatList
        data={displayList}
        keyExtractor={(item) => item.rid}
        ItemSeparatorComponent={() => <View style={savedGroupsStyles.rowSeparator} />}
        contentContainerStyle={[
          savedGroupsStyles.listContent,
          { paddingBottom: insets.bottom + rpx(24) },
        ]}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={ACCENT} />
        }
        ListEmptyComponent={
          <SavedGroupsEmpty hasKeyword={keyword.trim().length > 0} />
        }
        renderItem={({ item }) => (
          <SavedGroupsRow
            displayName={resolveGroupName(item)}
            avatarList={groupAvatarListMap[item.rid]}
            onPress={() => openRoom(item)}
          />
        )}
      />
    </View>
  );
}
