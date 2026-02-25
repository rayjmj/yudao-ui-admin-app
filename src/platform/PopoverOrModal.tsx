/**
 * 弹层抽象：iOS/Android 用 react-native-popover-view，鸿蒙用 Modal + 测量定位。
 */
import React, { useRef, useEffect, useState } from 'react';
import { Platform, Modal, Pressable, View, StyleSheet, LayoutChangeEvent } from 'react-native';

type AnimationConfig = { duration: number; easing: (t: number) => number };

type PopoverOrModalProps = {
  visible: boolean;
  onRequestClose: () => void;
  trigger: React.ReactNode;
  children: React.ReactNode;
  popoverShift?: { x: number; y: number };
  animationConfig?: AnimationConfig;
};

function PopoverOrModalExpo(props: PopoverOrModalProps) {
  const Popover = require('react-native-popover-view').default;
  const { visible, onRequestClose, trigger, children, popoverShift, animationConfig } = props;
  return (
    <Popover
      isVisible={visible}
      onRequestClose={onRequestClose}
      backgroundStyle={{ backgroundColor: 'transparent' }}
      popoverStyle={{ backgroundColor: 'transparent', shadowOpacity: 0, elevation: 0 }}
      popoverShift={popoverShift}
      animationConfig={animationConfig}
      from={trigger}
    >
      {children}
    </Popover>
  );
}

function PopoverOrModalHarmony(props: PopoverOrModalProps) {
  const { visible, onRequestClose, trigger, children } = props;
  const triggerWrapRef = useRef<View>(null);
  const [triggerPos, setTriggerPos] = useState({ x: 0, y: 0, w: 0, h: 0, ok: false });
  const [modalWidth, setModalWidth] = useState(0);

  const measureTrigger = () => {
    requestAnimationFrame(() => {
      triggerWrapRef.current?.measureInWindow((x, y, w, h) => {
        if (h > 0) setTriggerPos({ x, y, w, h, ok: true });
      });
    });
  };

  useEffect(() => {
    if (visible) measureTrigger();
  }, [visible]);

  const onOverlayLayout = (e: LayoutChangeEvent) => {
    const { width } = e.nativeEvent.layout;
    if (width > 0) setModalWidth(width);
  };

  const isRightSide = triggerPos.ok && modalWidth > 0 && (triggerPos.x + triggerPos.w / 2) > modalWidth / 2;
  const rightOffset = modalWidth > 0 ? modalWidth - triggerPos.x - triggerPos.w : 0;

  return (
    <>
      <View ref={triggerWrapRef} onLayout={measureTrigger} collapsable={false}>
        {trigger}
      </View>
      {visible && (
        <Modal visible transparent animationType="none" onRequestClose={onRequestClose}>
          <Pressable style={styles.harmonyOverlay} onPress={onRequestClose} onLayout={onOverlayLayout}>
            {triggerPos.ok && modalWidth > 0 && (
              <View
                style={[
                  {
                    position: 'absolute',
                    top: triggerPos.y + triggerPos.h + 4,
                    left: 0,
                    right: 0,
                  },
                  isRightSide
                    ? { alignItems: 'flex-end', paddingRight: Math.max(0, rightOffset - 8) }
                    : { alignItems: 'flex-start', paddingLeft: triggerPos.x },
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
});

export function PopoverOrModal(props: PopoverOrModalProps) {
  if ((Platform as any).OS === 'harmony') return <PopoverOrModalHarmony {...props} />;
  return <PopoverOrModalExpo {...props} />;
}
