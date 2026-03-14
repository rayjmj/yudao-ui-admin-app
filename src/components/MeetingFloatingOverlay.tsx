/**
 * MeetingFloatingOverlay — App 内小窗
 * 挂载在根布局，会议/通话时显示全屏或可拖拽小窗
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Dimensions,
  PanResponder,
  Animated,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { IconIon } from '@/src/platform/IconIon';
import { useMeetingContextOptional } from '@/src/contexts/MeetingContext';
import { useIncomingCallContext } from '@/src/contexts/IncomingCallContext';
import { MeetingParamsOverrideProvider } from '@/src/contexts/MeetingParamsOverrideContext';

const isHarmony = (Platform.OS as string) === 'harmony';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

/** 小窗尺寸：按屏幕比例，限制在 80–160 宽 */
function getFloatingSize() {
  const w = Math.max(80, Math.min(160, SCREEN_WIDTH * 0.15));
  const h = w * (9 / 12);
  return { width: w, height: h };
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

  const handleEnd = useCallback(() => {
    meeting?.endMeeting();
  }, [meeting]);

  const handleMinimize = useCallback(() => {
    meeting?.minimizeMeeting();
  }, [meeting]);

  const handleExpand = useCallback(() => {
    meeting?.expandMeeting();
  }, [meeting]);

  const positionRef = useRef(position);
  positionRef.current = position;
  const boundsRef = useRef({
    minX: padding,
    minY: insets.top + padding,
    maxX: SCREEN_WIDTH - floatingSize.width - padding,
    maxY: SCREEN_HEIGHT - floatingSize.height - insets.bottom - padding,
  });
  boundsRef.current = {
    minX: padding,
    minY: insets.top + padding,
    maxX: SCREEN_WIDTH - floatingSize.width - padding,
    maxY: SCREEN_HEIGHT - floatingSize.height - insets.bottom - padding,
  };

  const dragStart = useRef({ x: 0, y: 0 });
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        const pos = positionRef.current;
        dragStart.current = { x: pos.x, y: pos.y };
        pan.setOffset({ x: pos.x, y: pos.y });
        pan.setValue({ x: 0, y: 0 });
      },
      onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
      onPanResponderRelease: (_, g) => {
        pan.flattenOffset();
        const { minX, minY, maxX, maxY } = boundsRef.current;
        const newX = Math.max(minX, Math.min(maxX, dragStart.current.x + g.dx));
        const newY = Math.max(minY, Math.min(maxY, dragStart.current.y + g.dy));
        setPosition({ x: newX, y: newY });
        pan.setOffset({ x: newX, y: newY });
        pan.setValue({ x: 0, y: 0 });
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

  if (isHarmony || !meeting) return null;
  if (!active || !params) return null;

  const type = params.type;
  const overrideValue = {
    params,
    onEnd: handleEnd,
    onMinimize: handleMinimize,
    isOverlay: true as const,
  };

  const MeetingScreen = type === 'meeting' ? loadMeetingScreen() : loadCallScreen();

  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        hasIncomingCall && { zIndex: -1 },
        { opacity: incomingCallOpacity },
      ]}
      pointerEvents={hasIncomingCall ? 'none' : 'box-none'}
    >
      {/* 全屏内容：最小化时淡出，保持挂载以维持 Room 连接 */}
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { opacity: fullScreenOpacity, pointerEvents: minimized ? 'none' : 'auto' },
        ]}
      >
        <MeetingParamsOverrideProvider value={overrideValue}>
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
          {...panResponder.panHandlers}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={handleExpand}>
            <View style={styles.floatingInner}>
              <IconIon name="videocam" size={24} color="#fff" />
              <Text style={styles.floatingTitle} numberOfLines={1}>
                {params.title || params.otherName || (type === 'meeting' ? t('im.meetingRoom') : t('im.groupCall'))}
              </Text>
              <Text style={styles.floatingHint}>{t('im.tapToExpand')}</Text>
            </View>
          </Pressable>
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
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    zIndex: 99999,
  },
  floatingInner: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 8,
  },
  floatingTitle: {
    color: '#fff',
    fontSize: 12,
    marginTop: 4,
    textAlign: 'center',
  },
  floatingHint: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 10,
    marginTop: 2,
  },
});
