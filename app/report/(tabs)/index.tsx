/**
 * 写汇报 Tab — 模板选择网格（与申请页一致的彩色圆角图标）
 */
import React, { useEffect, useState } from 'react';
import { getErrorMessage } from '@/src/utils/logger';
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
import { useTranslation } from 'react-i18next';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { IconFA } from '@/src/platform/IconFA';
import { Theme, ReportTheme, rpx } from '@/constants/theme';
import { getTemplateSimpleList, ReportTemplateVO } from '@/src/services/report/template';

/** 按模板 type 的彩色图标配置（商业蓝为主） */
const REPORT_TYPE_ICONS: Record<number, { iconName: string; color: string }> = {
  1: { iconName: 'file-text-o', color: '#4096ff' },
  2: { iconName: 'calendar-o', color: '#4096ff' },
  3: { iconName: 'bar-chart-o', color: '#597ef7' },
  4: { iconName: 'pencil-square-o', color: '#2f54eb' },
  5: { iconName: 'briefcase', color: '#1890ff' },
  6: { iconName: 'money', color: '#096dd9' },
};
const DEFAULT_ICON = { iconName: 'file-text-o', color: ReportTheme.primary };

export default function WriteReportTab() {
  const { t, i18n } = useTranslation();
  const router = useAppRouter();
  const [templates, setTemplates] = useState<ReportTemplateVO[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const lang = i18n.language?.startsWith('zh') ? 'zh' : i18n.language?.startsWith('ja') ? 'ja' : i18n.language?.startsWith('en') ? 'en' : undefined;

  const loadTemplates = async () => {
    try {
      const list = await getTemplateSimpleList(lang ? { lang } : undefined);
      setTemplates(list || []);
    } catch (e: unknown) {
      Alert.alert(t('report.loadFailed'), getErrorMessage(e) || t('report.getTemplateListFailed'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadTemplates();
  }, [lang]);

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
        <ActivityIndicator size="large" color={ReportTheme.primary} />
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
                <IconFA name={iconName} size={rpx(40)} color={color} />
              </View>
              <Text style={styles.gridName}>{template.name}</Text>
            </Pressable>
          );
        })}
      </View>
      {templates.length === 0 && (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>{t('report.noTemplates')}</Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: ReportTheme.bgPage },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  bodyContent: { paddingTop: rpx(20), paddingHorizontal: rpx(20) },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: Theme.bgWhite,
    borderRadius: rpx(16),
    paddingVertical: rpx(24),
    paddingHorizontal: rpx(12),
    shadowColor: ReportTheme.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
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
