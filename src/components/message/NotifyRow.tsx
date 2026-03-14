/**
 * 工作通知行：置顶于消息列表
 */
import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconFA } from '@/src/platform/IconFA';
import { rpx } from '@/constants/theme';
import { messageStyles } from './MessageStyles';

export interface NotifyRowProps {
  latestTime?: string;
  unreadCount: number;
  onPress: () => void;
}

export function NotifyRow({ latestTime, unreadCount, onPress }: NotifyRowProps) {
  const { t } = useTranslation();

  return (
    <Pressable style={messageStyles.item} onPress={onPress}>
      <View style={messageStyles.itemInner}>
        <View style={[messageStyles.itemAvatar, messageStyles.notifyAvatarColored]}>
          <IconFA name="bell-o" size={rpx(36)} color="#FF9800" />
        </View>
        <View style={messageStyles.itemBody}>
          <View style={messageStyles.itemHead}>
            <Text style={messageStyles.itemTitle} numberOfLines={1}>
              {t('message.workNotify')}
            </Text>
            <View style={messageStyles.itemRight}>
              <View style={messageStyles.itemRightTop}>
                {latestTime ? (
                  <Text style={messageStyles.itemTime}>{latestTime}</Text>
                ) : null}
              </View>
              {unreadCount > 0 && (
                <View style={messageStyles.notifyBadgeWrap}>
                  <View style={messageStyles.unreadBadge}>
                    <Text style={messageStyles.unreadText}>
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          </View>
          <Text style={messageStyles.itemPreview} numberOfLines={1}>
            {t('message.workNotifySub')}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}
