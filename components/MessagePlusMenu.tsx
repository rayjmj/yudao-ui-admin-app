/**
 * 消息页右上角加号下拉菜单：扫一扫、发起群聊
 * 样式：圆角白底弹窗 + 顶部小三角指向加号，菜单项为蓝色图标与文字
 * 位置：基于安全区域 + 头部高度，兼容不同尺寸屏幕
 */
import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet, Modal } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Theme, rpx } from '@/constants/theme';

const ICON_COLOR = '#000';
/** 弹窗内图标与文字颜色（与图二一致：鲜艳蓝） */
const MENU_ACTIVE_COLOR = '#409eff';

/** 头部标题行高度（与 TabHeaderWithSearch 一致） */
const HEADER_ROW_HEIGHT = 44;
/** 加号与弹窗之间的垂直间距，0 使弹窗紧贴加号 */
const POPUP_GAP = 0;

export default function MessagePlusMenu() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [visible, setVisible] = useState(false);

  const popupTop = insets.top + HEADER_ROW_HEIGHT + POPUP_GAP;

  const onScan = () => {
    setVisible(false);
    router.push('/scan');
  };

  const onGroupChat = () => {
    setVisible(false);
    router.push('/group/create');
  };

  return (
    <>
      <Pressable hitSlop={12} style={styles.trigger} onPress={() => setVisible(true)}>
        <View style={styles.circlePlus}>
          <View style={styles.plusH} />
          <View style={styles.plusV} />
        </View>
      </Pressable>
      <Modal visible={visible} transparent animationType="fade">
        <Pressable
          style={[styles.overlay, { paddingTop: popupTop }]}
          onPress={() => setVisible(false)}
        >
          <View style={styles.menuWrap} onStartShouldSetResponder={() => true}>
            {/* 顶部小三角，对准加号（弹窗在加号下方略偏左，三角在右上指向加号） */}
            <View style={styles.menuArrow} />
            <View style={styles.menu}>
              <Pressable style={styles.menuItem} onPress={onScan}>
                <FontAwesome name="qrcode" size={20} color={MENU_ACTIVE_COLOR} style={styles.menuIcon} />
                <Text style={[styles.menuText, { color: MENU_ACTIVE_COLOR }]}>扫一扫</Text>
              </Pressable>
              <View style={styles.menuDivider} />
              <Pressable style={styles.menuItem} onPress={onGroupChat}>
                <FontAwesome name="users" size={20} color={MENU_ACTIVE_COLOR} style={styles.menuIcon} />
                <Text style={[styles.menuText, { color: MENU_ACTIVE_COLOR }]}>发起群聊</Text>
              </Pressable>
            </View>
          </View>
        </Pressable>
      </Modal>
    </>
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
  overlay: {
    flex: 1,
    backgroundColor: 'transparent',
    alignItems: 'flex-end',
    paddingRight: rpx(8),
  },
  menuWrap: {
    alignSelf: 'flex-end',
    marginRight: rpx(4),
    alignItems: 'flex-end',
    overflow: 'visible',
  },
  menuArrow: {
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderBottomWidth: 10,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: Theme.bgWhite,
    backgroundColor: 'transparent',
    marginBottom: -1,
    marginRight: rpx(28),
    zIndex: 1,
  },
  menu: {
    backgroundColor: Theme.bgWhite,
    borderRadius: rpx(12),
    paddingVertical: rpx(8),
    minWidth: rpx(240),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 8,
    zIndex: 0,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rpx(20),
    paddingHorizontal: rpx(24),
  },
  menuDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Theme.border,
    marginHorizontal: rpx(16),
  },
  menuIcon: {
    marginRight: rpx(16),
  },
  menuText: {
    fontSize: rpx(28),
  },
});
