/**
 * IM 聊天室页 — 企业微信风格
 */
import React from 'react';
import { View, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useMeetingContextOptional } from '@/src/contexts/MeetingContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { imRoomStyles as s } from '@/src/components/im/ImRoomStyles';
import { ImRoomMainContent } from '@/src/components/im/ImRoomMainContent';
import { useImRoomContentProps } from '@/src/hooks/im/useImRoomContentProps';

export default function ImRoomScreen() {
  const { roomId, roomType } = useAppLocalSearchParams<{ roomId: string; roomType?: string }>();
  const type = roomType || 'd';
  return <ImRoomContent key={`${roomId}-${type}`} />;
}

function ImRoomContent() {
  const { t } = useTranslation();
  const { roomId, roomType, name, otherUserId } = useAppLocalSearchParams<{
    roomId: string;
    roomType: string;
    name: string;
    otherUserId?: string;
  }>();
  const router = useAppRouter();
  const meetingCtx = useMeetingContextOptional();
  const insets = useSafeAreaInsets();
  const type = roomType || 'd';

  const result = useImRoomContentProps({
    roomId,
    type,
    name,
    otherUserId,
    router,
    meetingCtx,
    insets,
    t,
  });

  if (result.invalid) {
    return (
      <View style={s.centered}>
        <Text style={s.emptyText}>{t('im.invalidRoom')}</Text>
      </View>
    );
  }

  const { invalid: _, ...props } = result;
  return <ImRoomMainContent {...props} />;
}
