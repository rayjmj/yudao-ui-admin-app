import React from 'react';
import { View, Text, Pressable, ActivityIndicator, StyleSheet, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconIon } from '@/src/platform/IconIon';
import { ImCallPulseRings } from './ImCallPulseRings';
import { ImCallHangUp } from './ImCallCtrl';
import { imCallStyles } from './ImCallStyles';

interface ImCallHarmonyPlaceholderProps {
  insets: { top: number; bottom: number };
  onEndCall: () => void;
}

export function ImCallHarmonyPlaceholder({
  insets,
  onEndCall,
}: ImCallHarmonyPlaceholderProps) {
  const { t } = useTranslation();
  return (
    <View
      style={[
        imCallStyles.root,
        { paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
      <View style={imCallStyles.centerArea}>
        <IconIon name="videocam-outline" size={64} color="#555" />
        <Text style={imCallStyles.statusText}>{t('im.callHarmonyPlaceholder')}</Text>
      </View>
      <View style={[imCallStyles.controlBar, { paddingBottom: insets.bottom + 20 }]}>
        <ImCallHangUp onPress={onEndCall} label={t('im.endCall')} />
      </View>
    </View>
  );
}

interface ImCallErrorViewProps {
  insets: { top: number; bottom: number };
  err: string;
  onRetry: () => void;
  onEndCall: () => void;
}

const isPcConnectionError = (msg: string) => /pc connection|could not establish/i.test(msg);

export function ImCallErrorView({
  insets,
  err,
  onRetry,
  onEndCall,
}: ImCallErrorViewProps) {
  const { t } = useTranslation();
  const showSimulatorHint = Platform.OS === 'ios' && isPcConnectionError(err);
  return (
    <View
      style={[
        imCallStyles.root,
        { paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
      <View style={imCallStyles.centerArea}>
        <IconIon name="alert-circle-outline" size={48} color="#e74c3c" />
        <Text style={[imCallStyles.statusText, { marginTop: 16 }]}>{err}</Text>
        {showSimulatorHint && (
          <Text style={[imCallStyles.statusText, { marginTop: 12, opacity: 0.8, fontSize: 13 }]}>
            {t('im.simulatorPcHint')}
          </Text>
        )}
        <Pressable
          style={({ pressed }) => [
            {
              marginTop: 24,
              paddingVertical: 12,
              paddingHorizontal: 24,
              borderRadius: 24,
              backgroundColor: 'rgba(255,255,255,0.2)',
            },
            pressed && { opacity: 0.8 },
          ]}
          onPress={onRetry}
        >
          <Text style={{ color: '#fff', fontSize: 15, fontWeight: '600' }}>
            {t('im.retry')}
          </Text>
        </Pressable>
      </View>
      <View style={[imCallStyles.controlBar, { paddingBottom: insets.bottom + 20 }]}>
        <ImCallHangUp onPress={onEndCall} label={t('im.endCall')} />
      </View>
    </View>
  );
}

interface ImCallConnectingViewProps {
  insets: { top: number; bottom: number };
}

export function ImCallConnectingView({ insets }: ImCallConnectingViewProps) {
  const { t } = useTranslation();
  return (
    <View
      style={[
        imCallStyles.root,
        { paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
      <View style={imCallStyles.centerArea}>
        <ActivityIndicator size="large" color="#fff" />
        <Text style={imCallStyles.statusText}>{t('im.connecting')}</Text>
      </View>
    </View>
  );
}

interface ImCallConnectingOverlayProps {
  insets: { top: number; bottom: number };
  otherName: string;
  rejectReasonText: string | null;
  onEndCall: () => void;
  ini: string;
  bg: string;
}

export function ImCallConnectingOverlay({
  insets,
  otherName,
  rejectReasonText,
  onEndCall,
  ini,
  bg,
}: ImCallConnectingOverlayProps) {
  const { t } = useTranslation();
  return (
    <View style={[StyleSheet.absoluteFill, imCallStyles.overlay]}>
      <View style={imCallStyles.overlayContent}>
        <View style={imCallStyles.ringWrap}>
          {!rejectReasonText && <ImCallPulseRings />}
          <View style={[imCallStyles.avatarLg, { backgroundColor: bg }]}>
            <Text style={imCallStyles.avatarLgText}>{ini}</Text>
          </View>
        </View>
        <Text style={imCallStyles.calleeName}>{otherName}</Text>
        <Text style={imCallStyles.subStatus}>
          {rejectReasonText ?? t('im.connecting')}
        </Text>
      </View>
      <View style={[imCallStyles.controlBar, { paddingBottom: insets.bottom + 20 }]}>
        <ImCallHangUp onPress={onEndCall} label={t('im.endCall')} />
      </View>
    </View>
  );
}

interface ImCallReconnectingOverlayProps {
  insets: { top: number; bottom: number };
  otherName: string;
  onEndCall: () => void;
}

export function ImCallReconnectingOverlay({
  insets,
  otherName,
  onEndCall,
}: ImCallReconnectingOverlayProps) {
  const { t } = useTranslation();
  return (
    <View style={[StyleSheet.absoluteFill, imCallStyles.overlay]}>
      <View style={imCallStyles.overlayContent}>
        <ActivityIndicator size="large" color="#fff" />
        <Text style={[imCallStyles.calleeName, { marginTop: 16 }]}>{otherName}</Text>
        <Text style={imCallStyles.subStatus}>{t('im.reconnecting')}</Text>
      </View>
      <View style={[imCallStyles.controlBar, { paddingBottom: insets.bottom + 20 }]}>
        <ImCallHangUp onPress={onEndCall} label={t('im.endCall')} />
      </View>
    </View>
  );
}
