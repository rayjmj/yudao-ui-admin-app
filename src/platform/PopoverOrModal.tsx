/**
 * 弹层抽象：iOS/Android 用 react-native-popover-view，鸿蒙用 Modal + 测量定位。
 * 鸿蒙需在打开前测量（onOpenRequest），且用 left/top 直接定位以对齐 iOS 行为。
 */
import React, { useRef, useEffect, useState } from 'react';
import { Platform, Modal, Pressable, View, StyleSheet, Dimensions } from 'react-native';

type AnimationConfig = { duration: number; easing?: (t: number) => number };

export type PopoverPlacement = 'top' | 'bottom' | 'left' | 'right' | 'auto';

type PopoverOrModalProps = {
  visible: boolean;
  onRequestClose: () => void;
  trigger: React.ReactNode;
  children: React.ReactNode;
  popoverShift?: { x: number; y: number };
  animationConfig?: AnimationConfig;
  /** 弹层与触发的间距，负值减小间隙（仅对 anchored 有效） */
  offset?: number;
  /** 箭头尺寸，{width:0,height:0} 可隐藏箭头以减小间隙 */
  arrowSize?: { width: number; height: number };
  /** 弹层方向：bottom 使菜单紧贴触发下方 */
  placement?: PopoverPlacement;
  /** 鸿蒙专用：点击触发时先测量再打开，保证定位准确 */
  onOpenRequest?: () => void;
};

function PopoverOrModalExpo(props: PopoverOrModalProps) {
  const Popover = require('react-native-popover-view').default;
  const { PopoverPlacement } = require('react-native-popover-view');
  const { visible, onRequestClose, trigger, children, popoverShift, animationConfig, offset, arrowSize, placement } = props;
  const placementEnum = placement === 'bottom' ? PopoverPlacement.BOTTOM : placement === 'top' ? PopoverPlacement.TOP : undefined;
  const triggerRef = useRef<View>(null);
  const [triggerReady, setTriggerReady] = useState(false);

  return (
    <>
      <View
        ref={triggerRef}
        collapsable={false}
        onLayout={() => {
          if (!triggerReady) setTriggerReady(true);
        }}
      >
        {trigger}
      </View>
      {triggerReady && (
        <Popover
          isVisible={visible}
          onRequestClose={onRequestClose}
          backgroundStyle={{ backgroundColor: 'transparent' }}
          popoverStyle={{ backgroundColor: 'transparent', shadowOpacity: 0, elevation: 0 }}
          popoverShift={popoverShift}
          animationConfig={animationConfig}
          from={triggerRef}
          placement={placementEnum}
          offset={offset}
          arrowSize={arrowSize}
        >
          {children}
        </Popover>
      )}
    </>
  );
}

function PopoverOrModalHarmony(props: PopoverOrModalProps) {
  const { visible, onRequestClose, trigger, children, offset, onOpenRequest } = props;
  const triggerWrapRef = useRef<View>(null);
  const overlayRef = useRef<View>(null);
  const [triggerPos, setTriggerPos] = useState({ x: 0, y: 0, w: 0, h: 0, ok: false });
  const [overlayScreenPos, setOverlayScreenPos] = useState<{ x: number; y: number } | null>(null);

  const measureTrigger = (cb?: () => void) => {
    requestAnimationFrame(() => {
      triggerWrapRef.current?.measureInWindow((x, y, w, h) => {
        if (h > 0) {
          setTriggerPos({ x, y, w, h, ok: true });
          cb?.();
        }
      });
    });
  };

  const measureOverlay = () => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        overlayRef.current?.measureInWindow((x, y) => {
          setOverlayScreenPos({ x, y });
        });
      });
    });
  };
  const overlayPos = overlayScreenPos ?? { x: 0, y: 0 };

  // 鸿蒙：使用 onOpenRequest 时，在点击时先测量再打开，避免 Modal 打开后 measureInWindow 返回错误坐标
  const handleTriggerPress = () => {
    measureTrigger(() => onOpenRequest?.());
  };

  useEffect(() => {
    if (visible && !onOpenRequest) measureTrigger();
  }, [visible, onOpenRequest]);

  useEffect(() => {
    if (visible) {
      setOverlayScreenPos(null);
      measureOverlay();
    }
  }, [visible]);

  const onOverlayLayout = () => {
    if (visible) measureOverlay();
  };

  // 参考 iOS：下拉左边缘对齐触发左边缘，紧贴触发下方
  // 用 overlay 的 measureInWindow 获取其屏幕坐标，将 trigger 的屏幕坐标转为 overlay 内相对坐标
  const { width: winWidth } = Dimensions.get('window');
  const isRightSide = triggerPos.ok && winWidth > 0 && (triggerPos.x + triggerPos.w / 2) > winWidth / 2;
  const gap = 4 + (offset ?? 0);
  const popoverTop = triggerPos.y + triggerPos.h + gap - overlayPos.y;
  const popoverLeft = triggerPos.x - overlayPos.x;
  const popoverRight = overlayPos.x + winWidth - (triggerPos.x + triggerPos.w);

  const triggerNode = onOpenRequest ? (
    <Pressable onPress={handleTriggerPress} style={{ alignSelf: 'flex-start' }}>
      {trigger}
    </Pressable>
  ) : (
    trigger
  );

  return (
    <>
      <View ref={triggerWrapRef} onLayout={() => measureTrigger()} collapsable={false}>
        {triggerNode}
      </View>
      {visible && (
        <Modal visible transparent animationType="none" onRequestClose={onRequestClose}>
          <Pressable style={styles.harmonyOverlay} onPress={onRequestClose}>
            <View ref={overlayRef} style={StyleSheet.absoluteFill} onLayout={onOverlayLayout} collapsable={false} pointerEvents="box-none" />
            {triggerPos.ok && (
              <View
                style={[
                  styles.popoverWrap,
                  {
                    top: popoverTop,
                    ...(isRightSide
                      ? { right: popoverRight, left: undefined, alignItems: 'flex-end' as const }
                      : { left: popoverLeft, right: undefined, alignItems: 'flex-start' as const }),
                  },
                ]}
                onStartShouldSetResponder={() => true}
              >
                {children}
              </View>
            )}
          </Pressable>
        </Modal>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  harmonyOverlay: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  popoverWrap: {
    position: 'absolute',
  },
});

export function PopoverOrModal(props: PopoverOrModalProps) {
  if ((Platform as any).OS === 'harmony') return <PopoverOrModalHarmony {...props} />;
  return <PopoverOrModalExpo {...props} />;
}
