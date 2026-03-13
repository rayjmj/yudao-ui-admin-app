/**
 * 来电接听页 — 商业级 UI
 *
 * 展示来电者头像（真实头像或首字母）、脉冲动画、来电类型，
 * 底部拒绝/接听两个大按钮。
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  Image,
  Animated,
  Vibration,
  StatusBar,
  Platform,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconIon } from '@/src/platform/IconIon';
import { acceptCall, rejectCall } from '@/src/services/im/imCall';
import { getSimpleUserList } from '@/src/services/systemUser';
import { config } from '@/src/config';
import { useMeetingContextOptional } from '@/src/contexts/MeetingContext';
import { useIncomingCallContext } from '@/src/contexts/IncomingCallContext';

function avatarColor(name: string): string {
  const colors = ['#4A90D9', '#50C878', '#E67E22', '#9B59B6', '#E74C3C', '#1ABC9C', '#F39C12', '#3498DB'];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return colors[Math.abs(hash) % colors.length];
}

function PulseRings() {
  const r1 = useRef(new Animated.Value(0)).current;
  const r2 = useRef(new Animated.Value(0)).current;
  const r3 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const pulse = (v: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(v, { toValue: 1, duration: 2000, useNativeDriver: true }),
          Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
        ])
      );
    const a1 = pulse(r1, 0);
    const a2 = pulse(r2, 500);
    const a3 = pulse(r3, 1000);
    a1.start(); a2.start(); a3.start();
    return () => { a1.stop(); a2.stop(); a3.stop(); };
  }, [r1, r2, r3]);

  const ring = (v: Animated.Value) => ({
    ...StyleSheet.absoluteFillObject,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }),
    transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 2.8] }) }],
  });

  return (
    <>
      <Animated.View style={ring(r1)} pointerEvents="none" />
      <Animated.View style={ring(r2)} pointerEvents="none" />
      <Animated.View style={ring(r3)} pointerEvents="none" />
    </>
  );
}

export default function IncomingCallScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const meetingCtx = useMeetingContextOptional();
  const incomingCtx = useIncomingCallContext();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    callId: string;
    callerName?: string;
    callerId?: string;
    mode?: string;
    conversationId?: string;
  }>();

  const current = incomingCtx?.current ?? null;
  const callId = current ? current.callId : (params.callId ? Number(params.callId) : 0);
  const callerName = current ? current.callerName : (params.callerName || t('im.callee'));
  const callerId = current ? current.callerId : (params.callerId ? Number(params.callerId) : 0);
  const mode = (current ? current.mode : (params.mode === 'video' ? 'video' : 'audio')) as 'audio' | 'video';
  const conversationId = current ? current.conversationId : (params.conversationId ?? '');
  const dismissCurrent = incomingCtx?.dismissCurrent ?? (() => router.back());

  const [accepting, setAccepting] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const vibrationRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (callId <= 0) {
      if (incomingCtx) dismissCurrent();
      else router.back();
    }
  }, [callId, incomingCtx, dismissCurrent, router]);

  useEffect(() => {
    Vibration.vibrate(500);
    vibrationRef.current = setInterval(() => Vibration.vibrate(500), 2000);
    return () => {
      if (vibrationRef.current) clearInterval(vibrationRef.current);
      Vibration.cancel();
    };
  }, []);

  useEffect(() => {
    if (!callerId || callerId <= 0) return;
    getSimpleUserList()
      .then((users) => {
        const u = users.find((x) => x.id === callerId);
        if (u?.avatar) {
          const uri = u.avatar.startsWith('http') ? u.avatar : `${config.API_BASE_URL}${u.avatar}`;
          setAvatarUri(uri);
        }
      })
      .catch(() => {});
  }, [callerId]);

  const stopVibration = useCallback(() => {
    if (vibrationRef.current) { clearInterval(vibrationRef.current); vibrationRef.current = null; }
    Vibration.cancel();
  }, []);

  const handleReject = useCallback(async () => {
    if (rejecting || accepting || callId <= 0) return;
    setRejecting(true);
    try {
      await rejectCall(callId);
      // 后端统一发送 call_rejected 到 RC，前端不再发送 call_missed
    } catch {
      setRejecting(false);
    }
    stopVibration();
    dismissCurrent();
  }, [rejecting, accepting, callId, router, stopVibration, dismissCurrent]);

  const handleAccept = useCallback(async () => {
    if (accepting || rejecting || callId <= 0) return;
    const hasActiveMeeting = meetingCtx?.state?.active ?? false;
    if (hasActiveMeeting) {
      Alert.alert(
        t('im.incomingCallConflictTitle'),
        t('im.incomingCallConflictMessage'),
        [
          { text: t('im.rejectNewCall'), style: 'cancel', onPress: () => handleReject() },
          {
            text: t('im.endCurrentAndAccept'),
            onPress: async () => {
              meetingCtx?.endMeeting();
              setAccepting(true);
              try {
                const resp = await acceptCall(callId);
                stopVibration();
                const params = {
                  type: 'call' as const,
                  callId: String(resp.callId),
                  roomName: resp.roomName,
                  token: resp.token,
                  serverUrl: resp.serverUrl,
                  mode: (resp.mode === 'video' ? 'video' : 'audio') as 'audio' | 'video',
                  otherName: callerName,
                  conversationId,
                };
                meetingCtx?.startMeeting(params);
                dismissCurrent();
              } catch {
                setAccepting(false);
              }
            },
          },
        ]
      );
      return;
    }
    setAccepting(true);
    try {
      const resp = await acceptCall(callId);
      stopVibration();
      const params = {
        type: 'call' as const,
        callId: String(resp.callId),
        roomName: resp.roomName,
        token: resp.token,
        serverUrl: resp.serverUrl,
        mode: (resp.mode === 'video' ? 'video' : 'audio') as 'audio' | 'video',
        otherName: callerName,
        conversationId,
      };
      meetingCtx?.startMeeting(params);
      dismissCurrent();
    } catch {
      setAccepting(false);
    }
  }, [accepting, rejecting, callId, callerName, meetingCtx, stopVibration, t, handleReject, dismissCurrent]);

  // 返回键/手势视为隐式拒绝
  const navigation = useNavigation();
  useEffect(() => {
    if (typeof (navigation as any)?.addListener !== 'function') return;
    const unsub = (navigation as any).addListener('beforeRemove', (e: { preventDefault: () => void }) => {
      if (callId <= 0 || accepting || rejecting) return;
      e.preventDefault();
      handleReject();
    });
    return unsub;
  }, [navigation, callId, accepting, rejecting, handleReject]);

  const initial = callerName.charAt(0).toUpperCase();
  const bgColor = avatarColor(callerName);

  return (
    <View style={[s.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <StatusBar barStyle="light-content" />

      {/* ── Caller info ── */}
      <View style={s.callerSection}>
        <View style={s.avatarWrap}>
          <PulseRings />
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

      {/* ── Action buttons ── */}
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

const s = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#111827',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  // ── Caller section ──
  callerSection: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarWrap: {
    width: 140,
    height: 140,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 28,
  },
  avatarCircle: {
    width: 110,
    height: 110,
    borderRadius: 55,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: {
    width: 110,
    height: 110,
    borderRadius: 55,
  },
  avatarInitial: {
    fontSize: 48,
    fontWeight: '700',
    color: '#fff',
  },
  callerName: {
    fontSize: 28,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 8,
  },
  callTypeText: {
    fontSize: 15,
    color: 'rgba(255,255,255,0.6)',
    textAlign: 'center',
    paddingHorizontal: 40,
  },

  // ── Actions ──
  actions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 80,
    paddingBottom: 50,
  },
  actionWrap: {
    alignItems: 'center',
  },
  actionBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rejectBtn: {
    backgroundColor: '#e74c3c',
  },
  acceptBtn: {
    backgroundColor: '#22c55e',
  },
  actionLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 13,
    marginTop: 10,
    fontWeight: '500',
  },
});
