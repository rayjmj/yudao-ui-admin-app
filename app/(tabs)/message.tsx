/**
 * 消息 Tab — IM 会话列表（Rocket.Chat）+ 顶部「通知」入口（站内信）
 * 筛选：全部 / 未读 / @我 / 单聊 / 群聊
 */
import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  FlatList,
  Pressable,
  ActivityIndicator,
  RefreshControl,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { IconFA } from '@/src/platform/IconFA';
import { rpx } from '@/constants/theme';
import { markRoomRead } from '@/src/services/im/rocketChat';
import { removeManualUnread } from '@/src/utils/imManualUnread';
import { prefetchRoomHistoryLazy } from '@/src/services/im/prefetchRoomHistories';
import { getDropdownWidth, formatTimeWeChat } from '@/src/features/message/messageUtils';
import { getRoomMessagesMemory } from '@/src/services/im/imCache';
import { TRIGGER_TEXT_COLOR, SELECTED_COLOR } from '@/src/features/message/messageConstants';
import {
  useMessageList,
  useMessageFilter,
  useMessageSwipeActions,
  useMessageDisplayList,
} from '@/src/hooks/message';
import { SwipeableRow } from '@/src/components/message/SwipeableRow';
import { MessageListItem } from '@/src/components/message/MessageListItem';
import { FilterDropdown } from '@/src/components/message/FilterDropdown';
import { NotifyRow } from '@/src/components/message/NotifyRow';
import { messageStyles } from '@/src/components/message/MessageStyles';
import { getAllDeletedMsgMap } from '@/src/utils/imDeletedMessages';

export default function MessageScreen() {
  const navigation = useNavigation();
  const { t, i18n } = useTranslation();
  const router = useAppRouter();
  const { width: screenWidth } = useWindowDimensions();

  const listData = useMessageList(t);
  const {
    list,
    setList,
    loading,
    refreshing,
    syncing,
    setRefreshing,
    load,
    rcUnavailable,
    groupDisplayNames,
    hiddenRids,
    setHiddenRids,
    lastMessageMap,
    groupAvatarListMap,
    roomSettingsMap,
    notifyLatestTime,
    notifyUnreadCount,
    clearNotifyUnread,
    hasUnreadNotify,
    draftMap,
    setDraftMap,
    recentSentMap,
    userMapRef,
    onViewableItemsChanged,
    viewabilityConfig,
  } = listData;

  // 尽早把「本地已删消息 id」读入内存快照，进会话页时首屏即可同步过滤，避免已删消息闪一下
  useEffect(() => {
    void getAllDeletedMsgMap();
  }, []);

  useEffect(() => {
    navigation.setOptions({
      title: t('tabs.message'),
      tabBarLabel: t('tabs.message'),
    });
  }, [navigation, t, i18n.language]);

  const dropdownWidth = useMemo(() => getDropdownWidth(screenWidth), [screenWidth]);
  const filterBarPaddingH = useMemo(
    () => Math.min(rpx(24), screenWidth * 0.065),
    [screenWidth]
  );

  const filterData = useMessageFilter(t);
  const {
    filterKey,
    setFilterKey,
    dropdownVisible,
    setDropdownVisible,
    filterOptions,
    currentLabel,
  } = filterData;

  const swipeData = useMessageSwipeActions(
    setList,
    hiddenRids,
    setHiddenRids,
    setDraftMap,
    t
  );
  const {
    openRowRid,
    setOpenRowRid,
    onMarkUnread,
    onMarkRead,
    onHide,
    onDelete,
  } = swipeData;

  const displayData = useMessageDisplayList(
    list,
    filterKey,
    hiddenRids,
    roomSettingsMap,
    draftMap,
    lastMessageMap,
    recentSentMap,
    groupDisplayNames,
    hasUnreadNotify,
    userMapRef,
    t
  );
  const {
    displayList,
    showNotifyRow,
    getItemPreview,
    resolveDisplayName,
    getItemAvatarUri,
    getEffectiveUnread,
  } = displayData;

  const unreadCount = list.reduce((sum, x) => sum + getEffectiveUnread(x), 0);

  // 消息 Tab 角标：IM 未读 + 工作通知未读
  const totalBadge = unreadCount + notifyUnreadCount;
  useEffect(() => {
    navigation.setOptions({
      tabBarBadge: totalBadge > 0 ? (totalBadge > 99 ? '99+' : totalBadge) : undefined,
    });
  }, [navigation, totalBadge]);

  const flatListConfig = useMemo(() => {
    const isHarmony = (Platform.OS as string) === 'harmony';
    if (Platform.OS === 'ios') {
      return { initialNumToRender: 15, maxToRenderPerBatch: 12, windowSize: 11 };
    }
    if (Platform.OS === 'android' || isHarmony) {
      return { initialNumToRender: 12, maxToRenderPerBatch: 10, windowSize: 9 };
    }
    return { initialNumToRender: 15, maxToRenderPerBatch: 12, windowSize: 11 };
  }, []);

  // -- refs: 让 renderItem 通过 ref 读取最新值而非闭包捕获，保持 renderItem 引用稳定 --
  const getItemPreviewRef = useRef(getItemPreview);
  getItemPreviewRef.current = getItemPreview;
  const resolveDisplayNameRef = useRef(resolveDisplayName);
  resolveDisplayNameRef.current = resolveDisplayName;
  const getItemAvatarUriRef = useRef(getItemAvatarUri);
  getItemAvatarUriRef.current = getItemAvatarUri;
  const getEffectiveUnreadRef = useRef(getEffectiveUnread);
  getEffectiveUnreadRef.current = getEffectiveUnread;
  const lastMessageMapRef = useRef(lastMessageMap);
  lastMessageMapRef.current = lastMessageMap;
  const recentSentMapRef = useRef(recentSentMap);
  recentSentMapRef.current = recentSentMap;
  const groupAvatarListMapRef = useRef(groupAvatarListMap);
  groupAvatarListMapRef.current = groupAvatarListMap;
  const roomSettingsMapRef = useRef(roomSettingsMap);
  roomSettingsMapRef.current = roomSettingsMap;

  const onItemPress = useCallback(
    (item: (typeof displayList)[0]) => {
      if (item.rid.startsWith('new:')) {
        const userId = item.rid.slice(4);
        router.push({
          pathname: '/im/room/new',
          params: {
            roomType: 'd',
            name: item.fname || item.name || t('message.session'),
            otherUserId: userId,
          },
        });
        return;
      }
      if (getEffectiveUnreadRef.current(item) > 0) {
        markRoomRead(item.rid);
        removeManualUnread(item.rid).catch(() => {});
        setList((prev) =>
          prev.map((s) => (s.rid === item.rid ? { ...s, unread: 0 } : s))
        );
      }
      prefetchRoomHistoryLazy(item);
      const displayName = resolveDisplayNameRef.current(item);
      const rcName = item.name || item.fname || '';
      const targetUserId = rcName.startsWith('yu_') ? parseInt(rcName.slice(3), 10) : undefined;
      const params: Record<string, string> = {
        roomId: item.rid,
        roomType: item.t,
        name: displayName,
      };
      if (item.t === 'd' && !Number.isNaN(targetUserId)) {
        params.otherUserId = String(targetUserId);
      }
      router.push({ pathname: '/im/room/[roomId]', params });
    },
    [router, t, setList]
  );
  const onItemPressRef = useRef(onItemPress);
  onItemPressRef.current = onItemPress;

  const openDropdown = useCallback(() => {
    if (openRowRid != null) setOpenRowRid(null);
    else setDropdownVisible((v) => !v);
  }, [openRowRid, setOpenRowRid, setDropdownVisible]);

  const handleFilterSelect = useCallback(
    (key: string) => {
      setFilterKey(key);
      setDropdownVisible(false);
    },
    [setFilterKey, setDropdownVisible]
  );

  const keyExtractor = useCallback((item: (typeof displayList)[0]) => item.rid, []);

  const onMarkUnreadRef = useRef(onMarkUnread);
  onMarkUnreadRef.current = onMarkUnread;
  const onMarkReadRef = useRef(onMarkRead);
  onMarkReadRef.current = onMarkRead;
  const onHideRef = useRef(onHide);
  onHideRef.current = onHide;
  const onDeleteRef = useRef(onDelete);
  onDeleteRef.current = onDelete;

  // extraData 控制 FlatList 何时需要重新调用 renderItem
  const flatListExtraData = useMemo(
    () => [openRowRid, lastMessageMap, recentSentMap, groupAvatarListMap, roomSettingsMap, draftMap],
    [openRowRid, lastMessageMap, recentSentMap, groupAvatarListMap, roomSettingsMap, draftMap]
  );

  const renderItem = useCallback(
    ({ item }: { item: (typeof displayList)[0] }) => {
      const preview = getItemPreviewRef.current(item);
      const roomType = item.t || 'd';
      const cached = getRoomMessagesMemory(item.rid, roomType);
      const cachedTs = cached && cached.length > 0
        ? (cached[0] as unknown as Record<string, unknown>).ts as string | undefined
        : undefined;
      const timeStr = formatTimeWeChat(
        recentSentMapRef.current[item.rid]?.ts ??
          lastMessageMapRef.current[item.rid]?.ts ??
          cachedTs ??
          (item.lastMessage as { ts?: string })?.ts ??
          item.ts,
        t
      );
      return (
        <SwipeableRow
          rowId={item.rid}
          openRowRid={openRowRid}
          onOpenChange={setOpenRowRid}
          hasUnread={getEffectiveUnreadRef.current(item) > 0}
          onMarkUnread={() => onMarkUnreadRef.current(item)}
          onMarkRead={() => onMarkReadRef.current(item)}
          onHide={() => onHideRef.current(item.rid)}
          onDelete={() => onDeleteRef.current(item)}
        >
          <MessageListItem
            item={item}
            preview={preview}
            displayName={resolveDisplayNameRef.current(item)}
            avatarUri={getItemAvatarUriRef.current(item)}
            groupAvatarSlots={
              (item.t === 'p' || item.t === 'c') && groupAvatarListMapRef.current[item.rid]?.length
                ? groupAvatarListMapRef.current[item.rid]
                : undefined
            }
            timeStr={timeStr}
            isPinned={roomSettingsMapRef.current[item.rid]?.pin}
            isMuted={roomSettingsMapRef.current[item.rid]?.mute}
            unreadCount={getEffectiveUnreadRef.current(item)}
            openRowRid={openRowRid}
            onPress={() => {
              if (openRowRid != null) setOpenRowRid(null);
              else onItemPressRef.current(item);
            }}
          />
        </SwipeableRow>
      );
    },
    [openRowRid, setOpenRowRid, t]
  );

  if (loading && list.length === 0) {
    return (
      <View style={messageStyles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={messageStyles.page}>
      <View style={[messageStyles.filterBar, { paddingHorizontal: filterBarPaddingH }]}>
        <FilterDropdown
          visible={dropdownVisible}
          onRequestClose={() => setDropdownVisible(false)}
          filterKey={filterKey}
          filterOptions={filterOptions}
          currentLabel={currentLabel}
          unreadCount={unreadCount}
          onSelect={handleFilterSelect}
          dropdownWidth={dropdownWidth}
          trigger={
            <Pressable style={messageStyles.filterCapsule} onPress={openDropdown}>
              <IconFA
                name="comments-o"
                size={15}
                color={filterKey === 'all' ? TRIGGER_TEXT_COLOR : SELECTED_COLOR}
                style={messageStyles.capsuleIcon}
              />
              <Text
                style={[
                  messageStyles.filterTextTrigger,
                  filterKey !== 'all' && messageStyles.filterTextTriggerActive,
                ]}
              >
                {currentLabel}
              </Text>
              <IconFA
                name="angle-down"
                size={12}
                color={filterKey === 'all' ? TRIGGER_TEXT_COLOR : SELECTED_COLOR}
                style={messageStyles.filterArrow}
              />
            </Pressable>
          }
        />
      </View>

      {rcUnavailable ? (
        <View style={messageStyles.centered}>
          <Text style={messageStyles.emptyText}>{t('message.imNotReady')}</Text>
          <Text style={messageStyles.emptyHint}>{t('message.imNotReadyHint')}</Text>
        </View>
      ) : (
        <View style={messageStyles.listWrap}>
          <FlatList
            data={displayList}
            keyExtractor={keyExtractor}
            contentContainerStyle={{ flexGrow: 1, paddingBottom: 0 }}
            removeClippedSubviews={Platform.OS !== 'ios'}
            {...flatListConfig}
            updateCellsBatchingPeriod={50}
            extraData={flatListExtraData}
            onViewableItemsChanged={onViewableItemsChanged}
            viewabilityConfig={viewabilityConfig}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  load(true);
                }}
              />
            }
            onScrollBeginDrag={() => setOpenRowRid(null)}
            ListHeaderComponent={
              <>
                {showNotifyRow && (
                  <NotifyRow
                    latestTime={notifyLatestTime}
                    unreadCount={notifyUnreadCount}
                    onPress={() => {
                      if (openRowRid != null) setOpenRowRid(null);
                      else {
                        clearNotifyUnread();
                        router.push('/notify');
                      }
                    }}
                  />
                )}
                {displayList.length === 0 ? (
                  <Pressable
                    style={messageStyles.listEmptyWrap}
                    onPress={() => {
                      if (openRowRid != null) setOpenRowRid(null);
                    }}
                  >
                    <Text style={messageStyles.emptyText}>{t('message.noConversation')}</Text>
                  </Pressable>
                ) : null}
              </>
            }
            ListFooterComponent={
              <Pressable
                style={[
                  messageStyles.swipeCloseArea,
                  { opacity: openRowRid != null ? 1 : 0 },
                  openRowRid != null && messageStyles.swipeCloseAreaExpand,
                ]}
                onPress={() => setOpenRowRid(null)}
                pointerEvents={openRowRid != null ? 'auto' : 'none'}
              />
            }
            renderItem={renderItem}
          />
        </View>
      )}
    </View>
  );
}
