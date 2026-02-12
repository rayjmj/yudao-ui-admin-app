import React from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Theme, rpx } from '@/constants/theme';
import { isLoggedIn } from '@/src/store/auth';

const INTERNAL_ITEMS = [
  { icon: '📍', name: '打卡' },
  { icon: '✓', name: '审批' },
  { icon: '📋', name: '汇报' },
  { icon: '🚪', name: '会议室' },
  { icon: '📢', name: '公告' },
  { icon: '💰', name: '工资条' },
  { icon: '👤', name: '人事助手' },
  { icon: '⋯', name: '其他' },
];

const TOOL_ITEMS = [
  { icon: '📅', name: '日程' },
  { icon: '👥', name: '会议' },
  { icon: '📦', name: '微盘' },
  { icon: '📝', name: '收集表' },
  { icon: '📞', name: '公费电话' },
];

function GridSection({
  title,
  items,
  onItemPress,
}: {
  title: string;
  items: { icon: string; name: string }[];
  onItemPress?: (item: { icon: string; name: string }) => void;
}) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.grid}>
        {items.map((item) => (
          <Pressable key={item.name} style={styles.gridItem} onPress={() => onItemPress?.(item)}>
            <View style={[styles.gridIcon, styles.gridIconYellow]}>
              <Text style={styles.gridIconText}>{item.icon}</Text>
            </View>
            <Text style={styles.gridName}>{item.name}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export default function WorkbenchScreen() {
  const router = useRouter();

  const onInternalItemPress = (item: { icon: string; name: string }) => {
    if (!isLoggedIn()) {
      router.push('/login');
      return;
    }
    if (item.name === '审批') {
      router.push('/approval');
    } else if (item.name === '打卡') {
      router.push('/attendance' as any);
    } else if (item.name === '汇报') {
      router.push('/report' as any);
    } else if (item.name === '会议室') {
      router.push('/meeting' as any);
    }
    // 其它入口后续接对应模块
  };

  return (
    <View style={styles.page}>
      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        <GridSection title="内部管理" items={INTERNAL_ITEMS} onItemPress={onInternalItemPress} />
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>效率工具</Text>
          <View style={styles.grid}>
            {TOOL_ITEMS.map((item) => (
              <Pressable key={item.name} style={styles.gridItem}>
                <View style={[styles.gridIcon, styles.gridIconBlue]}>
                  <Text style={styles.gridIconText}>{item.icon}</Text>
                </View>
                <Text style={styles.gridName}>{item.name}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Theme.bgPage },
  body: { flex: 1 },
  bodyContent: { paddingBottom: rpx(40) },
  section: { backgroundColor: Theme.bgWhite, marginTop: rpx(16), paddingVertical: rpx(24), paddingHorizontal: rpx(32) },
  sectionTitle: { fontSize: rpx(28), color: Theme.textSecondary, marginBottom: rpx(24), textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -rpx(16) },
  gridItem: { width: '25%', alignItems: 'center', marginBottom: rpx(32), paddingHorizontal: rpx(16) },
  gridIcon: { width: rpx(96), height: rpx(96), borderRadius: rpx(12), alignItems: 'center', justifyContent: 'center', marginBottom: rpx(12) },
  gridIconYellow: { backgroundColor: '#fff7e6' },
  gridIconBlue: { backgroundColor: '#e6f4ff' },
  gridIconText: { fontSize: rpx(48) },
  gridName: { fontSize: rpx(24), color: Theme.textPrimary },
});
