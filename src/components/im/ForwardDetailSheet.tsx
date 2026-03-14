/**
 * 转发页：消息预览弹窗 — 详情列表
 */
import React from 'react';
import { View, Text, ScrollView, Image, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconIon } from '@/src/platform/IconIon';
import { useWindowDimensions } from 'react-native';
import { forwardStyles as s } from './ForwardStyles';
import { DETAIL_AVATAR_COLORS } from '@/src/features/im/forwardConstants';
import type { ForwardPayload } from '@/src/utils/imForwardPayload';

export interface ForwardDetailSheetProps {
  payload: ForwardPayload | null;
  onBack: () => void;
}

export function ForwardDetailSheet({ payload, onBack }: ForwardDetailSheetProps) {
  const { t } = useTranslation();
  const { width: windowWidth } = useWindowDimensions();
  const bubbleMaxW = windowWidth * 0.6;
  const messages = payload?.messages ?? [];

  return (
    <>
      <View style={s.detailSheetHeader}>
        <Pressable
          onPress={onBack}
          style={s.detailBackBtn}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <IconIon name="chevron-back" size={24} color="#333" />
        </Pressable>
        <Text style={s.detailSheetTitle}>{t('im.forwardDetail')}</Text>
        <View style={s.detailBackPlaceholder} />
      </View>
      <View style={s.detailSheetDivider} />
      <ScrollView
        style={[s.detailSheetList, { backgroundColor: '#EDEDED' }]}
        contentContainerStyle={[s.detailSheetListContent, { paddingHorizontal: 12 }]}
        showsVerticalScrollIndicator={true}
      >
        {messages.map((m, i) => {
          const senderName = m.u?.name || m.u?.username || '?';
          const initial = senderName.charAt(0);
          const bgColor =
            DETAIL_AVATAR_COLORS[
              Math.abs(senderName.split('').reduce((a, c) => a + c.charCodeAt(0), 0)) % DETAIL_AVATAR_COLORS.length
            ];
          return (
            <View key={i} style={s.detailSheetMsgCard}>
              <View style={s.detailSheetMsgRow}>
                <View style={s.detailSheetAvatarCol}>
                  <Text style={s.detailSheetSenderName} numberOfLines={1}>
                    {senderName}
                  </Text>
                  {m.avatar ? (
                    <Image source={{ uri: m.avatar }} style={s.detailSheetAvatarImg} />
                  ) : (
                    <View style={[s.detailSheetAvatar, { backgroundColor: bgColor }]}>
                      <Text style={s.detailSheetAvatarText}>{initial}</Text>
                    </View>
                  )}
                </View>
                <View style={[s.detailSheetMsgContent, { maxWidth: bubbleMaxW }]}>
                  <View style={s.detailSheetBubble}>
                    <Text style={s.detailSheetBubbleText}>{m.msg?.trim() || t('im.imageLabel')}</Text>
                  </View>
                </View>
              </View>
            </View>
          );
        })}
        {messages.length === 0 && (
          <Text style={s.detailSheetEmpty}>{t('im.noContent')}</Text>
        )}
      </ScrollView>
    </>
  );
}
