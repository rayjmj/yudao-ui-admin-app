/**
 * MeetingFloatingOverlay — App 内小窗
 * 挂载在根布局，会议/通话时显示全屏或可拖拽小窗
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Dimensions,
  PanResponder,
  Animated,
  Platform,
  DeviceEventEmitter,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { IconIon } from '@/src/platform/IconIon';
import { useMeetingContextOptional } from '@/src/contexts/MeetingContext';
import { useIncomingCallContext } from '@/src/contexts/IncomingCallContext';
import { MeetingParamsOverrideProvider } from '@/src/contexts/MeetingParamsOverrideContext';
import { endCall } from '@/src/services/im/imCall';
import { leaveGroupCall } from '@/src/services/meeting/online';
import { sendCustomMessage, type RcMessage } from '@/src/services/im/rocketChat';
import { saveRecentSent } from '@/src/utils/imRecentSent';

import { HarmonyMeetingOverlayScreen } from '@/src/components/HarmonyMeetingOverlayScreen';

const isHarmony = (Platform.OS as string) === 'harmony';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

/** 小窗尺寸：按屏幕比例，限制在 80–160 宽，高度足够容纳图标+标题+结束按钮 */
function getFloatingSize() {
  const w = Math.max(80, Math.min(160, SCREEN_WIDTH * 0.15));
  const h = Math.max(w * 1.35, 120); // 增高，蓝色背景更好包裹电话图标
  return { width: w, height: h };
}

function fmtDur(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m >= 60) {
    const h = Math.floor(m / 60);
    const mm = m % 60;
    return `${h}:${mm < 10 ? '0' : ''}${mm}:${s < 10 ? '0' : ''}${s}`;
  }
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

/** 全屏会议/通话内容 — 懒加载避免循环依赖 */
let OnlineMeetingRoomScreen: React.ComponentType<any> | null = null;
let CallScreen: React.ComponentType<any> | null = null;

function loadMeetingScreen() {
  if (!OnlineMeetingRoomScreen) {
    try {
      OnlineMeetingRoomScreen = require('@/app/meeting/online-room').default;
    } catch { /* */ }
  }
  return OnlineMeetingRoomScreen;
}

function loadCallScreen() {
  if (!CallScreen) {
    try {
      CallScreen = require('@/app/im/call').default;
    } catch { /* */ }
  }
  return CallScreen;
}

const ANIM_DURATION = 250;

export function MeetingFloatingOverlay() {
  const meeting = useMeetingContextOptional();
  const incomingCall = useIncomingCallContext();
  const insets = useSafeAreaInsets();
  const hasIncomingCall = !!incomingCall?.current;
  const { t } = useTranslation();
  const incomingCallOpacity = useRef(new Animated.Value(1)).current;
  const [position, setPosition] = useState({ x: SCREEN_WIDTH - getFloatingSize().width - 16, y: insets.top + 8 });
  const pan = useRef(new Animated.ValueXY(position)).current;
  const fullScreenOpacity = useRef(new Animated.Value(1)).current;
  const floatingOpacity = useRef(new Animated.Value(0)).current;
  const floatingScale = useRef(new Animated.Value(0.9)).current;
  const floatingSize = getFloatingSize();
  const padding = 8;

  const state = meeting?.state;
  const active = state?.active ?? false;
  const minimized = state?.minimized ?? false;
  const minimizeMode = state?.minimizeMode ?? 'overlay';
  const params = state?.params;
  const meetingStartTimeMs = state?.meetingStartTimeMs ?? 0;

  const [durationDisplay, setDurationDisplay] = useState('0:00');

  // 仅在没有开始时间或会议结束时重置为 0:00；展开时保留当前值，避免点击进全屏瞬间小窗仍可见时闪成 0:00
  useEffect(() => {
    if (meetingStartTimeMs <= 0) {
      setDurationDisplay('0:00');
      return;
    }
    if (!minimized) {
      // 展开态不重置也不跑定时器，保留上次显示值；小窗淡出期间仍显示正确计时
      return;
    }
    const update = () => {
      const elapsed = Math.floor((Date.now() - meetingStartTimeMs) / 1000);
      setDurationDisplay(fmtDur(elapsed));
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [minimized, meetingStartTimeMs]);

  const handleEnd = useCallback(async (userInitiated?: boolean) => {
    const paramsForEnd = meeting?.state?.params;
    if (paramsForEnd?.type === 'call') {
      const callId = Number(paramsForEnd.callId ?? 0);
      const conversationId = paramsForEnd.conversationId ? String(paramsForEnd.conversationId) : '';
      const isGroup = paramsForEnd.isGroupCall === 'true';
      const mode = paramsForEnd.mode === 'video' ? 'video' : 'audio';
      const durationSec =
        meetingStartTimeMs > 0 ? Math.max(0, Math.floor((Date.now() - meetingStartTimeMs) / 1000)) : 0;

      if (callId > 0) {
        if (isGroup) {
          leaveGroupCall(callId).catch(() => {});
        } else {
          endCall(callId).catch(() => {});
        }
      }

      if (userInitiated === true && conversationId) {
        const msgType = isGroup ? 'group_call_ended' : 'call_ended';
        const optimisticId = `opt-call-ended-${callId}-${Date.now()}`;
        const optimisticMsg: RcMessage = {
          _id: optimisticId,
          msg: msgType === 'group_call_ended' ? t('im.groupCallEnded') : t('im.callEnded'),
          ts: new Date().toISOString(),
          t: msgType,
          extra: { callId, mode, duration: durationSec },
        };
        try {
          DeviceEventEmitter.emit('ImRoomOptimisticCallEnded', {
            conversationId,
            message: optimisticMsg,
          });
        } catch {
          // ignore
        }
        try {
          await sendCustomMessage(conversationId, msgType, '', {
            callId,
            mode,
            duration: durationSec,
          });
        } catch {
          // 发送失败也继续结束，避免卡住
        }
        // 乐观更新消息列表预览：立即显示"通話終了"，并标记 type='call' 以抑制自己发起的通话未读
        saveRecentSent(
          conversationId,
          optimisticMsg.msg,
          optimisticMsg.ts,
          'call'
        ).then(() => {
          DeviceEventEmitter.emit('ImRecentSentChanged', { rid: conversationId });
        }).catch(() => {});
      }
      meeting?.addLocallyEndedCallId?.(callId);
    }

    meeting?.endMeeting();
  }, [meeting, meetingStartTimeMs]);

  const handleMinimize = useCallback(() => {
    meeting?.minimizeMeeting();
  }, [meeting]);

  const handleExpand = useCallback(() => {
    meeting?.expandMeeting();
  }, [meeting]);

  const overrideValue = useMemo(
    () =>
      params
        ? {
            params,
            onEnd: handleEnd,
            onMinimize: handleMinimize,
            isOverlay: true as const,
          }
        : null,
    [params, handleEnd, handleMinimize]
  );

  const handleExpandRef = useRef(handleExpand);
  handleExpandRef.current = handleExpand;

  const positionRef = useRef(position);
  positionRef.current = position;
  const minX = padding;
  const boundsRef = useRef({
    minX,
    minY: insets.top + padding,
    maxX: SCREEN_WIDTH - floatingSize.width - padding,
    maxY: SCREEN_HEIGHT - floatingSize.height - insets.bottom - padding,
  });
  boundsRef.current = {
    minX,
    minY: insets.top + padding,
    maxX: SCREEN_WIDTH - floatingSize.width - padding,
    maxY: SCREEN_HEIGHT - floatingSize.height - insets.bottom - padding,
  };

  const dragStart = useRef({ x: 0, y: 0 });
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        const pos = positionRef.current;
        dragStart.current = { x: pos.x, y: pos.y };
        pan.setOffset({ x: pos.x, y: pos.y });
        pan.setValue({ x: 0, y: 0 });
      },
      // 此处须用 useNativeDriver: false，否则 Animated.event 返回对象而非函数，PanResponder 调用会报错
      onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
      onPanResponderRelease: (_, g) => {
        const moved = Math.abs(g.dx) > 8 || Math.abs(g.dy) > 8;
        if (!moved) {
          handleExpandRef.current();
          return;
        }
        pan.flattenOffset();
        const { minX, minY, maxX, maxY } = boundsRef.current;
        const releaseX = dragStart.current.x + g.dx;
        const releaseY = dragStart.current.y + g.dy;
        // 松手后贴边：吸附到最近的一条边（左/右/上/下），沿该边另一轴可自由停留，中间不停留
        const distLeft = releaseX - minX;
        const distRight = maxX - releaseX;
        const distTop = releaseY - minY;
        const distBottom = maxY - releaseY;
        const minDist = Math.min(distLeft, distRight, distTop, distBottom);
        let newX: number;
        let newY: number;
        if (minDist === distLeft) {
          newX = minX;
          newY = Math.max(minY, Math.min(maxY, releaseY));
        } else if (minDist === distRight) {
          newX = maxX;
          newY = Math.max(minY, Math.min(maxY, releaseY));
        } else if (minDist === distTop) {
          newX = Math.max(minX, Math.min(maxX, releaseX));
          newY = minY;
        } else {
          newX = Math.max(minX, Math.min(maxX, releaseX));
          newY = maxY;
        }
        // 须与 transform 中 scale 的 useNativeDriver: true 一致，否则会报 "run JS driven animation on animated node that has been moved to native"
        Animated.timing(pan, {
          toValue: { x: newX, y: newY },
          duration: ANIM_DURATION,
          useNativeDriver: true,
        }).start(() => {
          setPosition({ x: newX, y: newY });
          pan.setOffset({ x: newX, y: newY });
          pan.setValue({ x: 0, y: 0 });
        });
      },
    })
  ).current;

  useEffect(() => {
    pan.setOffset({ x: position.x, y: position.y });
    pan.setValue({ x: 0, y: 0 });
  }, [position.x, position.y]);

  useEffect(() => {
    Animated.timing(incomingCallOpacity, {
      toValue: hasIncomingCall ? 0 : 1,
      duration: ANIM_DURATION,
      useNativeDriver: true,
    }).start();
  }, [hasIncomingCall, incomingCallOpacity]);

  useEffect(() => {
    if (minimized) {
      Animated.parallel([
        Animated.timing(fullScreenOpacity, { toValue: 0, duration: ANIM_DURATION, useNativeDriver: true }),
        Animated.timing(floatingOpacity, { toValue: 1, duration: ANIM_DURATION, useNativeDriver: true }),
        Animated.spring(floatingScale, { toValue: 1, useNativeDriver: true, friction: 8 }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(fullScreenOpacity, { toValue: 1, duration: ANIM_DURATION, useNativeDriver: true }),
        Animated.timing(floatingOpacity, { toValue: 0, duration: ANIM_DURATION, useNativeDriver: true }),
        Animated.timing(floatingScale, { toValue: 0.9, duration: ANIM_DURATION, useNativeDriver: true }),
      ]).start();
    }
  }, [minimized]);

  if (!meeting) return null;
  if (!active || !params || !overrideValue) return null;

  const type = params.type;

  const MeetingScreen = isHarmony
    ? HarmonyMeetingOverlayScreen
    : (type === 'meeting' ? loadMeetingScreen() : loadCallScreen());

  return (
    <Animated.View
      collapsable={false}
      style={[
        StyleSheet.absoluteFill,
        hasIncomingCall ? { zIndex: -1 } : { zIndex: 99999, elevation: 999 },
        { opacity: incomingCallOpacity },
      ]}
      pointerEvents={hasIncomingCall ? 'none' : 'box-none'}
    >
      {/* 全屏内容：最小化时淡出并收缩为 0 尺寸，避免阻挡底层列表滚动（鸿蒙等平台 pointerEvents 穿透不可靠）；保持挂载以维持 Room 连接 */}
      <Animated.View
        style={[
          minimized
            ? { position: 'absolute', left: 0, top: 0, width: 0, height: 0, overflow: 'hidden' as const }
            : StyleSheet.absoluteFill,
          { opacity: fullScreenOpacity, pointerEvents: minimized ? 'none' : 'auto' },
        ]}
      >
        <MeetingParamsOverrideProvider value={overrideValue} key={`overlay-${params.callId ?? params.meetingId ?? ''}-${params.conversationId ?? params.roomName ?? ''}`}>
          {MeetingScreen ? <MeetingScreen /> : <View style={styles.placeholder}><Text style={styles.placeholderText}>{t('im.connecting')}</Text></View>}
        </MeetingParamsOverrideProvider>
      </Animated.View>

      {/* 小窗：可拖拽，点击展开；系统 PiP 模式下不显示（由系统窗口展示） */}
      {minimizeMode === 'overlay' && (
        <Animated.View
          pointerEvents={minimized ? 'auto' : 'none'}
          style={[
            styles.floatingWindow,
            {
              width: floatingSize.width,
              height: floatingSize.height,
              opacity: floatingOpacity,
              transform: [
                { translateX: pan.x },
                { translateY: pan.y },
                { scale: floatingScale },
              ],
            },
          ]}
        >
          <View style={styles.floatingDragArea} {...panResponder.panHandlers}>
            <Pressable style={StyleSheet.absoluteFill} onPress={handleExpand}>
              <View style={styles.floatingInner}>
                <IconIon
                  name={type === 'meeting' ? 'videocam-outline' : 'call-outline'}
                  size={28}
                  color="#fff"
                />
                <Text style={styles.floatingTitle} numberOfLines={1}>
                  {params.title || params.otherName || (type === 'meeting' ? t('im.meetingRoom') : t('im.groupCall'))}
                </Text>
                {meetingStartTimeMs > 0 && (
                  <Text style={styles.floatingDuration}>{durationDisplay}</Text>
                )}
              </View>
            </Pressable>
          </View>
          <View style={styles.floatingEndArea}>
            <Pressable style={styles.floatingEndBtn} onPress={() => handleEnd(true)}>
              <Text style={styles.floatingEndBtnText}>{t('im.endCall')}</Text>
            </Pressable>
          </View>
        </Animated.View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#111',
  },
  placeholderText: {
    color: '#fff',
    fontSize: 14,
  },
  floatingWindow: {
    position: 'absolute',
    left: 0,
    top: 0,
    backgroundColor: '#16213e',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 12,
    zIndex: 99999,
  },
  floatingDragArea: {
    flex: 1,
    minHeight: 0, // 允许在空间不足时收缩，避免挤压下方
  },
  floatingInner: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 12,
    paddingTop: 18,
  },
  floatingTitle: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 8,
    textAlign: 'center',
  },
  floatingDuration: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 13,
    marginTop: 4,
    textAlign: 'center',
  },
  floatingEndArea: {
    flexShrink: 0, // 结束按钮区域不收缩，避免与标题/展开重叠
    paddingHorizontal: 10,
    paddingBottom: 10,
    paddingTop: 4,
  },
  floatingEndBtn: {
    backgroundColor: '#e74c3c',
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingEndBtnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
});
