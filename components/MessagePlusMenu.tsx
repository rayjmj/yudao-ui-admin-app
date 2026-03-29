/**
 * 消息页右上角加号按钮：点击直接发起群聊
 */
import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useCloseSwipeMenu } from '@/src/contexts/SwipeMenuContext';

const ICON_COLOR = '#000';

export default function MessagePlusMenu() {
  const router = useAppRouter();
  const closeSwipeMenu = useCloseSwipeMenu();

  const onPress = () => {
    closeSwipeMenu?.();
    router.push('/group/create');
  };

  return (
    <Pressable hitSlop={12} style={styles.trigger} onPress={onPress}>
      <View style={styles.circlePlus}>
        <View style={styles.plusH} />
        <View style={styles.plusV} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  trigger: {
    padding: 8,
    marginRight: -6,
  },
  circlePlus: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: ICON_COLOR,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
  },
  plusH: {
    position: 'absolute',
    width: 8,
    height: 1.2,
    backgroundColor: ICON_COLOR,
    borderRadius: 1,
  },
  plusV: {
    position: 'absolute',
    width: 1.2,
    height: 8,
    backgroundColor: ICON_COLOR,
    borderRadius: 1,
  },
});
