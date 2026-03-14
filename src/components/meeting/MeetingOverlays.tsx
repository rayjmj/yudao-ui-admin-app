import React, { useRef, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, ActivityIndicator, Animated, Platform } from 'react-native';
import { IconIon } from '@/src/platform/IconIon';

function PulseRings() {
  const a1 = useRef(new Animated.Value(0)).current;
  const a2 = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const mk = (v: any, d: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(d),
          Animated.timing(v, { toValue: 1, duration: 1800, useNativeDriver: true }),
          Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
        ])
      );
    const x = mk(a1, 0);
    const y = mk(a2, 600);
    x.start();
    y.start();
    return () => {
      x.stop();
      y.stop();
    };
  }, [a1, a2]);
  const ring = (v: any) => ({
    ...StyleSheet.absoluteFillObject,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.3)',
    opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
    transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 2.2] }) }],
  });
  return (
    <>
      <Animated.View style={ring(a1)} pointerEvents="none" />
      <Animated.View style={ring(a2)} pointerEvents="none" />
    </>
  );
}

export function HangUp({ onPress, label }: { onPress: () => void; label: string }) {
  return (
    <View style={styles.hangUpRow}>
      <Pressable style={styles.hangUpBtn} onPress={onPress}>
        <IconIon name="call" size={30} color="#fff" style={{ transform: [{ rotate: '135deg' }] }} />
      </Pressable>
      <Text style={styles.hangUpLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hangUpRow: { alignItems: 'center' },
  hangUpBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#e74c3c',
    justifyContent: 'center',
    alignItems: 'center',
  },
  hangUpLabel: { fontSize: 11, color: 'rgba(255,255,255,0.8)', marginTop: 6 },
  overlay: { backgroundColor: '#111', justifyContent: 'space-between' },
  overlayContent: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  centerArea: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  statusText: {
    fontSize: 15,
    color: 'rgba(255,255,255,0.7)',
    textAlign: 'center',
    paddingHorizontal: 32,
    marginTop: 12,
  },
  controlBar: { paddingTop: 16, alignItems: 'center' },
  ringWrap: {
    width: 120,
    height: 120,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  avatarLg: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  meetingTitle: { fontSize: 22, fontWeight: '600', color: '#fff', marginBottom: 6 },
  subStatus: { fontSize: 14, color: 'rgba(255,255,255,0.5)', marginTop: 8 },
  retryBtn: {
    marginTop: 24,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  retryText: { color: '#fff', fontSize: 15, fontWeight: '600' },
});

interface OverlayLayoutProps {
  insets: { bottom: number };
  onEndMeeting: () => void;
  t: (key: string) => string;
}

export function ConnectingOverlay({ insets, onEndMeeting, t, title }: OverlayLayoutProps & { title: string }) {
  return (
    <View style={[styles.overlay, StyleSheet.absoluteFill]}>
      <View style={styles.overlayContent}>
        <View style={styles.ringWrap}>
          <PulseRings />
          <View style={styles.avatarLg}>
            <IconIon name="videocam" size={44} color="#fff" />
          </View>
        </View>
        <Text style={styles.meetingTitle}>{title}</Text>
        <Text style={styles.subStatus}>{t('im.connecting')}</Text>
      </View>
      <View style={[styles.controlBar, { paddingBottom: insets.bottom + 20 }]}>
        <HangUp onPress={onEndMeeting} label={t('im.endCall')} />
      </View>
    </View>
  );
}

export function ReconnectingOverlay({ insets, onEndMeeting, t, title }: OverlayLayoutProps & { title: string }) {
  return (
    <View style={[styles.overlay, StyleSheet.absoluteFill]}>
      <View style={styles.overlayContent}>
        <ActivityIndicator size="large" color="#fff" />
        <Text style={[styles.meetingTitle, { marginTop: 16 }]}>{title}</Text>
        <Text style={styles.subStatus}>{t('im.reconnecting')}</Text>
      </View>
      <View style={[styles.controlBar, { paddingBottom: insets.bottom + 20 }]}>
        <HangUp onPress={onEndMeeting} label={t('im.endCall')} />
      </View>
    </View>
  );
}

const isPcConnectionError = (msg: string) =>
  /pc connection|could not establish/i.test(msg);

export function ErrorOverlay({
  insets,
  onEndMeeting,
  onRetry,
  err,
  t,
}: OverlayLayoutProps & { err: string; onRetry: () => void }) {
  const showSimulatorHint = Platform.OS === 'ios' && isPcConnectionError(err);
  return (
    <View style={[styles.overlay, StyleSheet.absoluteFill]}>
      <View style={styles.overlayContent}>
        <IconIon name="alert-circle-outline" size={48} color="#e74c3c" />
        <Text style={[styles.statusText, { marginTop: 16 }]}>{err}</Text>
        {showSimulatorHint && (
          <Text style={[styles.statusText, { marginTop: 12, opacity: 0.8, fontSize: 13 }]}>
            {t('im.simulatorPcHint')}
          </Text>
        )}
        <Pressable style={({ pressed }) => [styles.retryBtn, pressed && { opacity: 0.8 }]} onPress={onRetry}>
          <Text style={styles.retryText}>{t('im.retry')}</Text>
        </Pressable>
      </View>
      <View style={[styles.controlBar, { paddingBottom: insets.bottom + 20 }]}>
        <HangUp onPress={onEndMeeting} label={t('im.endCall')} />
      </View>
    </View>
  );
}
