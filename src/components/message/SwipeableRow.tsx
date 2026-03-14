/**
 * 消息列表项滑动手势行：左滑显示标记已读/未读、不显示、删除
 */
import React, { useCallback, useMemo, useRef } from 'react';
import { View, Text, StyleSheet, Pressable, Animated, PanResponder, Easing } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  SWIPE_ACTION_WIDTH,
  SWIPE_BTN_WIDTHS,
  SWIPE_ACTION_COLORS,
  SWIPE_ANIM_DURATION,
  SWIPE_EASING,
  SWIPE_OPEN_THRESHOLD,
} from '@/src/features/message/messageConstants';
import { messageStyles } from './MessageStyles';

export interface SwipeableRowProps {
  rowId: string;
  openRowRid: string | null;
  onOpenChange: (rid: string | null) => void;
  children: React.ReactNode;
  hasUnread: boolean;
  onMarkUnread: () => void;
  onMarkRead: () => void;
  onHide: () => void;
  onDelete: () => void;
}

export function SwipeableRow({
  rowId,
  openRowRid,
  onOpenChange,
  children,
  hasUnread,
  onMarkUnread,
  onMarkRead,
  onHide,
  onDelete,
}: SwipeableRowProps) {
  const { t } = useTranslation();
  const translateX = useRef(new Animated.Value(0)).current;
  const lastOffset = useRef(0);
  const currentXRef = useRef(0);

  React.useEffect(() => {
    const id = translateX.addListener(({ value }) => {
      currentXRef.current = value;
    });
    return () => translateX.removeListener(id);
  }, [translateX]);

  const runTo = useCallback(
    (toValue: number, onDone?: () => void) => {
      lastOffset.current = toValue;
      currentXRef.current = toValue;
      const isClosing = toValue === 0;
      if (isClosing) {
        Animated.timing(translateX, {
          toValue: 0,
          duration: 200,
          easing: Easing.bezier(0.33, 0.01, 0.2, 1),
          useNativeDriver: true,
        }).start(({ finished }) => {
          if (finished) onDone?.();
        });
      } else {
        translateX.stopAnimation(() => {
          Animated.timing(translateX, {
            toValue,
            duration: SWIPE_ANIM_DURATION,
            easing: SWIPE_EASING,
            useNativeDriver: true,
          }).start(onDone ?? undefined);
        });
      }
    },
    [translateX]
  );

  const snapToEnd = useCallback(
    (gestureDx: number, vx: number) => {
      const threshold = SWIPE_ACTION_WIDTH * SWIPE_OPEN_THRESHOLD;
      const isClosingGesture = gestureDx > 12 || vx > 0.12;
      if (isClosingGesture) {
        runTo(0);
        return;
      }
      const isOpeningGesture = gestureDx < -12 || vx < -0.12;
      if (isOpeningGesture) {
        onOpenChange(rowId);
        runTo(-SWIPE_ACTION_WIDTH);
        return;
      }
      const fromGesture = lastOffset.current + gestureDx;
      const fromValue = currentXRef.current;
      const open =
        fromGesture < -threshold || fromValue < -threshold || vx < -0.25;
      if (open) onOpenChange(rowId);
      runTo(open ? -SWIPE_ACTION_WIDTH : 0);
    },
    [runTo, rowId, onOpenChange]
  );

  React.useEffect(() => {
    if (openRowRid !== rowId) {
      lastOffset.current = 0;
      currentXRef.current = 0;
      translateX.setValue(0);
    }
  }, [openRowRid, rowId, translateX]);

  const prevRowIdRef = React.useRef(rowId);
  React.useEffect(() => {
    if (prevRowIdRef.current !== rowId) {
      prevRowIdRef.current = rowId;
      lastOffset.current = 0;
      currentXRef.current = 0;
      translateX.setValue(0);
    }
  }, [rowId, translateX]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6,
        onPanResponderGrant: () => {
          if (openRowRid !== rowId) onOpenChange(null);
        },
        onPanResponderMove: (_, g) => {
          const next = lastOffset.current + g.dx;
          const clamped = Math.min(0, Math.max(-SWIPE_ACTION_WIDTH, next));
          translateX.setValue(clamped);
        },
        onPanResponderRelease: (_, g) => {
          snapToEnd(g.dx, g.vx);
        },
        onPanResponderTerminate: (_, g) => {
          snapToEnd(g.dx, g.vx);
        },
      }),
    [translateX, rowId, openRowRid, onOpenChange, snapToEnd]
  );

  const firstLabel = hasUnread ? t('message.markRead') : t('message.markUnread');
  const firstHandler = hasUnread ? onMarkRead : onMarkUnread;
  const actionLabels = [firstLabel, t('message.hide'), t('message.delete')] as const;
  const handlers = [firstHandler, onHide, onDelete];

  return (
    <View style={messageStyles.swipeRowWrap}>
      <View style={messageStyles.swipeActions}>
        {actionLabels.map((label, i) => (
          <Pressable
            key={label + i}
            style={[
              messageStyles.swipeBtn,
              {
                width: SWIPE_BTN_WIDTHS[i],
                backgroundColor: SWIPE_ACTION_COLORS[i],
                borderRightWidth: i < actionLabels.length - 1 ? StyleSheet.hairlineWidth : 0,
                borderRightColor: 'rgba(255,255,255,0.45)',
              },
            ]}
            onPress={() => {
              runTo(0, () => onOpenChange(null));
              handlers[i]();
            }}
          >
            <Text style={messageStyles.swipeBtnText}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <Animated.View
        style={[messageStyles.swipeContent, { transform: [{ translateX }] }]}
        {...panResponder.panHandlers}
      >
        {children}
      </Animated.View>
    </View>
  );
}
