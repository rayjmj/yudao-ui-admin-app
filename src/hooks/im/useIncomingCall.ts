import { useCallback, useEffect, useRef, useState } from 'react';
import { Vibration } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { acceptCall, rejectCall } from '@/src/services/im/imCall';
import { getSimpleUserList } from '@/src/services/systemUser';
import { config } from '@/src/config';
import { useMeetingContextOptional } from '@/src/contexts/MeetingContext';
import { useIncomingCallContext } from '@/src/contexts/IncomingCallContext';
import { endCallKitCall, reportCallConnected } from '@/src/services/callKit';
import { dismissIncomingCallNotification } from '@/src/services/harmonyJPush';
import { dismissAndroidIncomingCallNotification } from '@/src/services/androidIncomingCall';

export function useIncomingCall(routerBack: () => void) {
  const { t } = useTranslation();
  const meetingCtx = useMeetingContextOptional();
  const incomingCtx = useIncomingCallContext();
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
  const dismissCurrent = incomingCtx?.dismissCurrent ?? routerBack;

  const [accepting, setAccepting] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const vibrationRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const navigation = useNavigation();

  const stopVibration = useCallback(() => {
    if (vibrationRef.current) {
      clearInterval(vibrationRef.current);
      vibrationRef.current = null;
    }
    Vibration.cancel();
  }, []);

  const handleReject = useCallback(async () => {
    if (rejecting || accepting || callId <= 0) return;
    setRejecting(true);
    try {
      await rejectCall(callId);
    } catch {
      setRejecting(false);
    }
    stopVibration();
    endCallKitCall(callId);
    dismissIncomingCallNotification(callId);
    dismissAndroidIncomingCallNotification(callId);
    dismissCurrent();
  }, [rejecting, accepting, callId, stopVibration, dismissCurrent]);

  const handleAccept = useCallback(async () => {
    if (accepting || rejecting || callId <= 0) return;
    const hasActiveMeeting = meetingCtx?.state?.active ?? false;
    if (hasActiveMeeting) {
      const { Alert } = await import('react-native');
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
                  reportCallConnected(callId);
                  dismissIncomingCallNotification(callId);
                  meetingCtx?.startMeeting({
                    type: 'call' as const,
                    callId: String(resp.callId),
                    roomName: resp.roomName,
                    token: resp.token,
                    serverUrl: resp.serverUrl,
                    mode: (resp.mode === 'video' ? 'video' : 'audio') as 'audio' | 'video',
                    otherName: callerName,
                    conversationId,
                  });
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
      reportCallConnected(callId);
      dismissIncomingCallNotification(callId);
      meetingCtx?.startMeeting({
        type: 'call' as const,
        callId: String(resp.callId),
        roomName: resp.roomName,
        token: resp.token,
        serverUrl: resp.serverUrl,
        mode: (resp.mode === 'video' ? 'video' : 'audio') as 'audio' | 'video',
        otherName: callerName,
        conversationId,
      });
      dismissCurrent();
    } catch {
      setAccepting(false);
    }
  }, [accepting, rejecting, callId, callerName, meetingCtx, stopVibration, t, handleReject, dismissCurrent]);

  useEffect(() => {
    if (callId <= 0) dismissCurrent();
  }, [callId, dismissCurrent]);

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

  useEffect(() => {
    if (typeof (navigation as any)?.addListener !== 'function') return;
    const unsub = (navigation as any).addListener('beforeRemove', (e: { preventDefault: () => void }) => {
      if (callId <= 0 || accepting || rejecting) return;
      e.preventDefault();
      handleReject();
    });
    return unsub;
  }, [navigation, callId, accepting, rejecting, handleReject]);

  return {
    callId,
    callerName,
    mode,
    accepting,
    rejecting,
    avatarUri,
    handleReject,
    handleAccept,
    dismissCurrent,
  };
}
