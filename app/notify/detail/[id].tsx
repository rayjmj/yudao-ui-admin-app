/**
 * 通知详情 — 展示「其他」类或无法跳转具体业务页的通知内容
 */
import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { Theme, rpx } from '@/constants/theme';

function formatTime(s?: string): string {
  if (!s) return '';
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  const pad = (n: number) => n < 10 ? '0' + n : String(n);
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

export default function NotifyDetailScreen() {
  const { t } = useTranslation();
  const { id, title, content, time } = useAppLocalSearchParams<{
    id: string;
    title?: string;
    content?: string;
    time?: string;
  }>();

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        {(title || time) ? (
          <>
            {title ? (
              <Text style={styles.title}>{title}</Text>
            ) : null}
            {time ? (
              <Text style={styles.time}>{formatTime(time)}</Text>
            ) : null}
            <View style={styles.divider} />
          </>
        ) : null}
        {content ? (
          <Text style={styles.body}>{content}</Text>
        ) : (
          <Text style={styles.empty}>{t('notify.noDetail')}</Text>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Theme.bgPage },
  content: { padding: 12, paddingBottom: rpx(48) },
  card: {
    backgroundColor: Theme.bgWhite,
    borderRadius: 12,
    padding: rpx(24),
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: Theme.textPrimary,
    marginBottom: 8,
    letterSpacing: 0.2,
  },
  time: {
    fontSize: 13,
    color: Theme.textSecondary,
    marginBottom: 16,
  },
  divider: {
    height: 1,
    backgroundColor: Theme.border,
    marginBottom: 16,
  },
  body: {
    fontSize: 15,
    color: Theme.textPrimary,
    lineHeight: 24,
    letterSpacing: 0.3,
  },
  empty: {
    fontSize: 15,
    color: Theme.textSecondary,
    lineHeight: 24,
  },
});
