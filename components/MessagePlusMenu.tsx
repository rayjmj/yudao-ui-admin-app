/**
 * 消息页右上角加号下拉菜单：扫一扫、发起群聊
 * 样式：圆角白底弹窗 + 顶部小三角指向加号，菜单项为蓝色图标与文字
 * 位置：基于安全区域 + 头部高度，兼容不同尺寸屏幕
 */
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Pressable, StyleSheet, Platform } from 'react-native';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { IconIon } from '@/src/platform/IconIon';
import { PopoverOrModal } from '@/src/platform/PopoverOrModal';
import { Theme, rpx } from '@/constants/theme';
import { useCloseSwipeMenu } from '@/src/contexts/SwipeMenuContext';

const ICON_COLOR = '#000';
/** 弹窗内图标与文字颜色（与图二一致：鲜艳蓝） */
const MENU_ACTIVE_COLOR = '#409eff';

export default function MessagePlusMenu() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const [visible, setVisible] = useState(false);
  const closeSwipeMenu = useCloseSwipeMenu();

  const onScan = () => {
    setVisible(false);
    router.push('/scan');
  };

  const onGroupChat = () => {
    setVisible(false);
    router.push('/group/create');
  };

  const trigger = (
    <Pressable
      hitSlop={12}
      style={styles.trigger}
      onPress={() => {
        closeSwipeMenu?.();
        setVisible((v) => !v);
      }}
    >
      <View style={styles.circlePlus}>
        <View style={styles.plusH} />
        <View style={styles.plusV} />
      </View>
    </Pressable>
  );

  return (
    <PopoverOrModal
      visible={visible}
      onRequestClose={() => setVisible(false)}
      trigger={trigger}
      placement="bottom"
      arrowSize={{ width: 0, height: 0 }}
      offset={(Platform.OS as string) === 'harmony' ? -4 : -2}
      animationConfig={{ duration: 0 }}
    >
      <View style={styles.menuWrap}>
        <View style={[styles.menuArrow, (Platform.OS as string) === 'harmony' && styles.menuArrowHarmony]} />
        <View style={styles.menu}>
          <Pressable style={styles.menuItem} onPress={onScan}>
            <IconIon name="qr-code-outline" size={20} color={MENU_ACTIVE_COLOR} style={styles.menuIcon} />
            <Text style={[styles.menuText, { color: MENU_ACTIVE_COLOR }]}>{t('scan.title')}</Text>
          </Pressable>
          <View style={styles.menuDivider} />
          <Pressable style={styles.menuItem} onPress={onGroupChat}>
            <IconIon name="people-outline" size={20} color={MENU_ACTIVE_COLOR} style={styles.menuIcon} />
            <Text style={[styles.menuText, { color: MENU_ACTIVE_COLOR }]}>{t('group.startGroupChat')}</Text>
          </Pressable>
        </View>
      </View>
    </PopoverOrModal>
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
  menuWrap: {
    alignSelf: 'flex-end',
    // 整个下拉整体向右贴近加号一点
    marginRight: -rpx(4),
    alignItems: 'flex-end',
    overflow: 'visible',
  },
  menuArrow: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderBottomWidth: 6,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: Theme.bgWhite,
    backgroundColor: 'transparent',
    marginBottom: -1,
    marginRight: rpx(24),
    zIndex: 1,
  },
  menuArrowHarmony: {
    marginRight: rpx(30),
  },
  menu: {
    backgroundColor: Theme.bgWhite,
    borderRadius: rpx(12),
    paddingVertical: rpx(4),
    minWidth: rpx(240),
    zIndex: 0,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rpx(12),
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
