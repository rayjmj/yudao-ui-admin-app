/**
 * 消息列表项：头像、标题、时间、预览、未读角标
 * 通过 areEqual 按展示字段差分，仅当本行数据或 openRowRid 变化时重渲染，避免整表抖动。
 */
import React from 'react';
import { View, Text, Pressable, Image } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconIon } from '@/src/platform/IconIon';
import { Theme } from '@/constants/theme';
import type { RcSubscription } from '@/src/services/im/rocketChat';
import { GroupAvatarGrid } from './GroupAvatarGrid';
import { messageStyles } from './MessageStyles';

export interface MessageListItemProps {
  item: RcSubscription;
  preview: { text: string; isDraft: boolean };
  displayName: string;
  avatarUri?: string;
  groupAvatarSlots?: Array<{ uri?: string; letter: string }>;
  timeStr: string;
  isPinned?: boolean;
  isMuted?: boolean;
  unreadCount: number;
  /** 当前打开的滑动行 rid，用于在打开/关闭滑动时更新 onPress，需参与比较以触发必要重渲染 */
  openRowRid?: string | null;
  onPress: () => void;
}

function slotsEqual(
  a: Array<{ uri?: string; letter: string }> | undefined,
  b: Array<{ uri?: string; letter: string }> | undefined
): boolean {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  return a.every((s, i) => s?.uri === b[i]?.uri && s?.letter === b[i]?.letter);
}

function areEqual(prev: MessageListItemProps, next: MessageListItemProps): boolean {
  return (
    prev.item.rid === next.item.rid &&
    prev.preview.text === next.preview.text &&
    prev.preview.isDraft === next.preview.isDraft &&
    prev.displayName === next.displayName &&
    prev.timeStr === next.timeStr &&
    prev.unreadCount === next.unreadCount &&
    prev.isPinned === next.isPinned &&
    prev.isMuted === next.isMuted &&
    prev.avatarUri === next.avatarUri &&
    slotsEqual(prev.groupAvatarSlots, next.groupAvatarSlots) &&
    prev.openRowRid === next.openRowRid
  );
}

export const MessageListItem = React.memo(function MessageListItem({
  item,
  preview,
  displayName,
  avatarUri,
  groupAvatarSlots,
  timeStr,
  isPinned,
  isMuted,
  unreadCount,
  openRowRid,
  onPress,
}: MessageListItemProps) {
  const { t } = useTranslation();

  return (
    <Pressable
      style={[messageStyles.item, isPinned && messageStyles.itemPinned]}
      onPress={onPress}
    >
      <View style={messageStyles.itemInner}>
        <View style={messageStyles.itemAvatar}>
          {groupAvatarSlots && groupAvatarSlots.length > 0 ? (
            <GroupAvatarGrid slots={groupAvatarSlots} />
          ) : avatarUri ? (
            <Image source={{ uri: avatarUri }} style={messageStyles.itemAvatarImg} />
          ) : (
            <Text style={messageStyles.itemAvatarText}>
              {(displayName || '?').charAt(0)}
            </Text>
          )}
        </View>
        <View style={messageStyles.itemBody}>
          <View style={messageStyles.itemHead}>
            <Text style={messageStyles.itemTitle} numberOfLines={1} ellipsizeMode="tail">
              {displayName}
            </Text>
            <View style={messageStyles.itemRight}>
              <View style={messageStyles.itemRightTop}>
                <Text style={messageStyles.itemTime}>{timeStr}</Text>
                {unreadCount > 0 && (
                  <View style={messageStyles.unreadBadge}>
                    <Text style={messageStyles.unreadText}>
                      {unreadCount > 99 ? '99+' : String(unreadCount)}
                    </Text>
                  </View>
                )}
              </View>
              {isMuted && (
                <View style={messageStyles.muteIconWrap}>
                  <IconIon
                    name="notifications-off-outline"
                    size={16}
                    color={Theme.textSecondary}
                    style={messageStyles.muteIcon}
                  />
                </View>
              )}
            </View>
          </View>
          {preview.isDraft ? (
            <Text style={messageStyles.itemPreview} numberOfLines={1} ellipsizeMode="tail">
              <Text style={messageStyles.itemPreviewDraftTag}>{t('message.draftTag')}</Text>
              <Text style={messageStyles.itemPreviewDraftContent}>{preview.text}</Text>
            </Text>
          ) : (
            <Text
              style={messageStyles.itemPreview}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {preview.text}
            </Text>
          )}
        </View>
      </View>
    </Pressable>
  );
}, areEqual);
