/**
 * 写汇报 Tab — 模板选择网格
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
import { Theme, rpx } from '@/constants/theme';
import { getTemplateSimpleList, ReportTemplateVO } from '@/src/services/report/template';

const ICON_MAP: Record<string, string> = {
  daily: '📋',
  weekly: '📅',
  monthly: '📊',
  free: '📝',
  business: '💼',
  sales: '💰',
};

const TYPE_ICON_MAP: Record<number, string> = {
  1: '📋',
  2: '📅',
  3: '📊',
  4: '📝',
  5: '💼',
  6: '💰',
};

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

  const getIcon = (template: ReportTemplateVO) => {
    if (template.icon && ICON_MAP[template.icon]) return ICON_MAP[template.icon];
    return TYPE_ICON_MAP[template.type] || '📋';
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
        {templates.map((template) => (
          <Pressable
            key={template.id}
            style={styles.gridItem}
            onPress={() => router.push(`/report/create/${template.id}` as any)}
          >
            <View style={styles.gridIcon}>
              <Text style={styles.gridIconText}>{getIcon(template)}</Text>
            </View>
            <Text style={styles.gridName}>{template.name}</Text>
          </Pressable>
        ))}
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
    borderRadius: rpx(16),
    backgroundColor: '#f0f5ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: rpx(12),
  },
  gridIconText: { fontSize: rpx(48) },
  gridName: { fontSize: rpx(26), color: Theme.textPrimary },
  empty: { padding: rpx(80), alignItems: 'center' },
  emptyText: { fontSize: rpx(28), color: Theme.textSecondary },
});
