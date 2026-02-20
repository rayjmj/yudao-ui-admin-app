/**
 * 写汇报 Tab — 模板选择网格（与申请页一致的彩色圆角图标）
 */
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Theme, rpx } from '@/constants/theme';
import { getTemplateSimpleList, ReportTemplateVO } from '@/src/services/report/template';

/** 按模板 type 的彩色图标配置（与申请页风格一致） */
const REPORT_TYPE_ICONS: Record<number, { iconName: React.ComponentProps<typeof FontAwesome>['name']; color: string }> = {
  1: { iconName: 'file-text-o', color: '#4A90D9' },
  2: { iconName: 'calendar-o', color: '#4ECDC4' },
  3: { iconName: 'bar-chart-o', color: '#7B68EE' },
  4: { iconName: 'pencil-square-o', color: '#F5A623' },
  5: { iconName: 'briefcase', color: '#6C5CE7' },
  6: { iconName: 'money', color: '#26A69A' },
};
const DEFAULT_ICON = { iconName: 'file-text-o' as const, color: '#4A90D9' };

export default function WriteReportTab() {
  const router = useRouter();
  const [templates, setTemplates] = useState<ReportTemplateVO[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadTemplates = async () => {
    try {
      const list = await getTemplateSimpleList();
      setTemplates(list || []);
    } catch (e: any) {
      Alert.alert('加载失败', e?.message || '无法获取模板列表');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadTemplates();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    loadTemplates();
  };

  const getIconConfig = (template: ReportTemplateVO) => {
    return REPORT_TYPE_ICONS[template.type] ?? DEFAULT_ICON;
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Theme.primary} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.bodyContent}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View style={styles.grid}>
        {templates.map((template) => {
          const { iconName, color } = getIconConfig(template);
          return (
            <Pressable
              key={template.id}
              style={styles.gridItem}
              onPress={() => router.push(`/report/create/${template.id}` as any)}
            >
              <View style={[styles.gridIcon, { backgroundColor: color + '18' }]}>
                <FontAwesome name={iconName} size={rpx(40)} color={color} />
              </View>
              <Text style={styles.gridName}>{template.name}</Text>
            </Pressable>
          );
        })}
      </View>
      {templates.length === 0 && (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>暂无可用的汇报模板</Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Theme.bgPage },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  bodyContent: { paddingTop: rpx(20), paddingHorizontal: rpx(20) },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: Theme.bgWhite,
    borderRadius: rpx(16),
    paddingVertical: rpx(24),
    paddingHorizontal: rpx(12),
  },
  gridItem: {
    width: '33.33%',
    alignItems: 'center',
    paddingVertical: rpx(20),
  },
  gridIcon: {
    width: rpx(96),
    height: rpx(96),
    borderRadius: rpx(12),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: rpx(12),
  },
  gridName: { fontSize: rpx(26), color: Theme.textPrimary },
  empty: { padding: rpx(80), alignItems: 'center' },
  emptyText: { fontSize: rpx(28), color: Theme.textSecondary },
});
