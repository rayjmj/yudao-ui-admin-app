/**
 * 弹层抽象：iOS/Android 用 react-native-popover-view，鸿蒙用 Modal 避免依赖未适配的 Popover。
 */
import React from 'react';
import { Platform, Modal, Pressable, View, StyleSheet } from 'react-native';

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
  const Easing = require('react-native').Easing;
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
  return (
    <>
      {trigger}
      <Modal visible={visible} transparent animationType="fade" onRequestClose={onRequestClose}>
        <Pressable style={styles.harmonyOverlay} onPress={onRequestClose}>
          <View style={styles.harmonyContent} onStartShouldSetResponder={() => true}>
            {children}
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  harmonyOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    paddingTop: 56,
    paddingRight: 12,
  },
  harmonyContent: {
    minWidth: 200,
  },
});

export function PopoverOrModal(props: PopoverOrModalProps) {
  if (Platform.OS === 'harmony') return <PopoverOrModalHarmony {...props} />;
  return <PopoverOrModalExpo {...props} />;
}
