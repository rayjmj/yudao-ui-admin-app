/**
 * 我的汇报 Tab — 我提交的 / 我收到的 入口
 */
import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Theme, rpx } from '@/constants/theme';

export default function MineReportTab() {
  const router = useRouter();

  return (
    <View style={styles.page}>
      <View style={styles.card}>
        <Pressable
          style={styles.menuItem}
          onPress={() => router.push('/report/my' as any)}
        >
          <View style={[styles.iconWrap, { backgroundColor: '#e6f7ff' }]}>
            <FontAwesome name="arrow-circle-up" size={20} color="#1677ff" />
          </View>
          <Text style={styles.menuText}>我提交的</Text>
          <FontAwesome name="angle-right" size={18} color={Theme.textSecondary} />
        </Pressable>
        <View style={styles.menuDivider} />
        <Pressable
          style={styles.menuItem}
          onPress={() => router.push('/report/received' as any)}
        >
          <View style={[styles.iconWrap, { backgroundColor: '#fff7e6' }]}>
            <FontAwesome name="arrow-circle-down" size={20} color="#fa8c16" />
          </View>
          <Text style={styles.menuText}>我收到的</Text>
          <FontAwesome name="angle-right" size={18} color={Theme.textSecondary} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Theme.bgPage, paddingTop: rpx(20) },
  card: {
    backgroundColor: Theme.bgWhite,
    marginHorizontal: rpx(20),
    borderRadius: rpx(16),
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rpx(32),
    paddingHorizontal: rpx(28),
  },
  iconWrap: {
    width: rpx(68),
    height: rpx(68),
    borderRadius: rpx(12),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: rpx(20),
  },
  menuText: { flex: 1, fontSize: rpx(30), color: Theme.textPrimary },
  menuDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Theme.border,
    marginLeft: rpx(116),
  },
});
