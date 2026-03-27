/**
 * IM 聊天室消息列表：FlatList + 选择到这里浮动按钮 + 面板遮罩
 */
import React, { useCallback, useRef } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Pressable,
  type ListRenderItemInfo,
} from 'react-native';
import { IconIon } from '@/src/platform/IconIon';
import { imRoomStyles as s } from '@/src/components/im/ImRoomStyles';
import { ImRoomListEmpty } from '@/src/components/im/ImRoomListEmpty';
import type { RcMessage } from '@/src/services/im/rocketChat';

export interface ImRoomMessageListProps<T = RcMessage> {
  messages: T[];
  renderMessage: (info: ListRenderItemInfo<T>) => React.ReactElement;
  loadMoreHistory: () => void;
  loadingMore: boolean;
  loadFailed: boolean;
  loadHistory: () => void;
  multiSelectMode: boolean;
  selectedMsgIds: Set<string>;
  handleSelectToHere: () => void;
  flatListRef: React.RefObject<FlatList<T> | null>;
  onEndReachedCalledRef: React.MutableRefObject<boolean>;
  viewabilityConfigRef: React.MutableRefObject<object>;
  onViewableItemsChanged: (info: { viewableItems: Array<{ index: number | null }> }) => void;
  trimSelectionToVisibleRange: () => void;
  showPanel: boolean;
  showEmojiPanel: boolean;
  dismissPanels: () => void;
  onScrollBeginDrag: () => void;
  t: (key: string, opts?: Record<string, string | number>) => string;
}

export function ImRoomMessageList<T extends RcMessage>({
  messages,
  renderMessage,
  loadMoreHistory,
  loadingMore,
  loadFailed,
  loadHistory,
  multiSelectMode,
  selectedMsgIds,
  handleSelectToHere,
  flatListRef,
  onEndReachedCalledRef,
  viewabilityConfigRef,
  onViewableItemsChanged,
  trimSelectionToVisibleRange,
  showPanel,
  showEmojiPanel,
  dismissPanels,
  onScrollBeginDrag,
  t,
}: ImRoomMessageListProps<T>) {
  const onViewableItemsChangedRef = useRef(onViewableItemsChanged);
  onViewableItemsChangedRef.current = onViewableItemsChanged;
  const stableOnViewableItemsChanged = useCallback((info: { viewableItems: Array<{ index?: number | null }> }) => {
    onViewableItemsChangedRef.current({
      viewableItems: info.viewableItems.map((v) => ({ index: v.index ?? null })),
    });
  }, []);

  return (
    <View style={s.flatListWrap}>
      {multiSelectMode && (
        <TouchableOpacity
          style={[
            s.selectToHereFloating,
            { bottom: 16, left: 12 },
            selectedMsgIds.size === 0 && s.multiSelectBtnDisabled,
          ]}
          onPress={handleSelectToHere}
          disabled={selectedMsgIds.size === 0}
        >
          <IconIon name="arrow-up" size={16} color="#fff" style={{ marginRight: 4 }} />
          <Text style={[s.multiSelectBtnText, { color: '#fff' }]}>
            {t('im.selectToHere')}
          </Text>
        </TouchableOpacity>
      )}
      <FlatList
        ref={flatListRef as React.RefObject<FlatList>}
        style={s.flatList}
        inverted
        data={messages}
        keyExtractor={(m, index) => `${m._id}_${index}`}
        contentContainerStyle={s.listContent}
        renderItem={renderMessage}
        windowSize={7}
        maxToRenderPerBatch={10}
        removeClippedSubviews
        onMomentumScrollBegin={() => {
          onEndReachedCalledRef.current = false;
        }}
        onEndReached={() => {
          if (onEndReachedCalledRef.current) return;
          onEndReachedCalledRef.current = true;
          loadMoreHistory();
        }}
        onEndReachedThreshold={0.2}
        viewabilityConfig={viewabilityConfigRef.current as object}
        onViewableItemsChanged={stableOnViewableItemsChanged}
        onMomentumScrollEnd={trimSelectionToVisibleRange}
        onScrollEndDrag={trimSelectionToVisibleRange}
        ListFooterComponent={
          loadingMore ? (
            <View style={s.loadMoreWrap}>
              <ActivityIndicator size="small" color="#999" />
              <Text style={s.loadMoreText}>{t('im.loadMore')}</Text>
            </View>
          ) : null
        }
        ListEmptyComponent={
          <ImRoomListEmpty
            loadFailed={loadFailed}
            loadHistory={loadHistory}
            t={t}
          />
        }
        keyboardShouldPersistTaps="handled"
        onScrollBeginDrag={onScrollBeginDrag}
      />
      {(showPanel || showEmojiPanel) && (
        <Pressable style={s.panelOverlay} onPress={dismissPanels} />
      )}
    </View>
  );
}
