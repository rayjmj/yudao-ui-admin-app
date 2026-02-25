/**
 * 通知详情 — 展示「其他」类或无法跳转具体业务页的通知内容
 */
import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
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
  const { id, title, content, time } = useAppLocalSearchParams<{
    id: string;
    title?: string;
    content?: string;
    time?: string;
  }>();

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {title ? (
        <Text style={styles.title}>{title}</Text>
      ) : null}
      {time ? (
        <Text style={styles.time}>{formatTime(time)}</Text>
      ) : null}
      {content ? (
        <Text style={styles.body}>{content}</Text>
      ) : (
        <Text style={styles.empty}>暂无详细内容</Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Theme.bgPage },
  content: { padding: rpx(24), paddingBottom: rpx(48) },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: Theme.textPrimary,
    marginBottom: 8,
  },
  time: {
    fontSize: 13,
    color: Theme.textSecondary,
    marginBottom: 16,
  },
  body: {
    fontSize: 15,
    color: Theme.textPrimary,
    lineHeight: 24,
  },
  empty: {
    fontSize: 15,
    color: Theme.textSecondary,
  },
});
