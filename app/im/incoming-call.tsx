/**
 * 来电接听页 — 商业级 UI
 *
 * 展示来电者头像（真实头像或首字母）、脉冲动画、来电类型，
 * 底部拒绝/接听两个大按钮。
 */
import React from 'react';
import { View, Text, Pressable, ActivityIndicator, Image, StatusBar } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconIon } from '@/src/platform/IconIon';
import { IncomingCallPulseRings } from '@/src/components/im/IncomingCallPulseRings';
import { hashColor } from '@/src/features/im/callUtils';
import { incomingCallStyles as s } from '@/src/features/im/incomingCallStyles';
import { useIncomingCall } from '@/src/hooks/im/useIncomingCall';

export default function IncomingCallScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    callId,
    callerName,
    mode,
    accepting,
    rejecting,
    avatarUri,
    handleReject,
    handleAccept,
    dismissCurrent,
  } = useIncomingCall(() => router.back());

  const initial = callerName.charAt(0).toUpperCase();
  const bgColor = hashColor(callerName);

  return (
    <View style={[s.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <StatusBar barStyle="light-content" />

      <View style={s.callerSection}>
        <View style={s.avatarWrap}>
          <IncomingCallPulseRings />
          {avatarUri ? (
            <Image source={{ uri: avatarUri }} style={s.avatarImage} />
          ) : (
            <View style={[s.avatarCircle, { backgroundColor: bgColor }]}>
              <Text style={s.avatarInitial}>{initial}</Text>
            </View>
          )}
        </View>
        <Text style={s.callerName}>{callerName}</Text>
        <Text style={s.callTypeText}>
          {t('im.invitingYouToCall', {
            mode: mode === 'video' ? t('im.videoCall') : t('im.voiceCall'),
          })}
        </Text>
      </View>

      <View style={s.actions}>
        <View style={s.actionWrap}>
          <Pressable
            style={[s.actionBtn, s.rejectBtn]}
            onPress={handleReject}
            disabled={rejecting || accepting}
          >
            {rejecting ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <IconIon name="call" size={30} color="#fff" style={{ transform: [{ rotate: '135deg' }] }} />
            )}
          </Pressable>
          <Text style={s.actionLabel}>{t('im.rejectCall')}</Text>
        </View>

        <View style={s.actionWrap}>
          <Pressable
            style={[s.actionBtn, s.acceptBtn]}
            onPress={handleAccept}
            disabled={accepting || rejecting}
          >
            {accepting ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <IconIon name="call" size={30} color="#fff" />
            )}
          </Pressable>
          <Text style={s.actionLabel}>{t('im.acceptCall')}</Text>
        </View>
      </View>
    </View>
  );
}
