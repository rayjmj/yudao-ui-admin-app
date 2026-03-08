/**
 * 公告一览 — 分页列表，商业化风格
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Platform,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme, rpx } from '@/constants/theme';
import { IconFA } from '@/src/platform/IconFA';
import { getAnnouncementPageOpen, type AnnouncementVO } from '@/src/services/hr/announcement';

const ACCENT = '#07c160';
const CARD_BG = '#fff';
const TEXT_MAIN = '#1d2129';
const TEXT_META = '#86909c';

function parseDate(s?: string | number): Date | null {
  if (s == null || s === '') return null;
  if (typeof s === 'number') return new Date(s);
  const str = String(s).trim();
  if (!str) return null;
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(str) && !/Z$|[+-]\d{2}:?\d{2}$/.test(str)) {
    return new Date(str.replace(' ', 'T') + 'Z');
  }
  return new Date(str);
}

function formatDateDisplay(s?: string | number, t?: (k: string, opts?: { n?: number }) => string): string {
  const date = parseDate(s);
  if (!date || Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const diff = (now.getTime() - date.getTime()) / 86400000;
  if (t) {
    if (diff < 1) return t('announcement.today');
    if (diff < 2) return t('announcement.yesterday');
    if (diff < 7) return t('announcement.daysAgo', { n: Math.floor(diff) });
  } else {
    if (diff < 1) return '今天';
    if (diff < 2) return '昨天';
    if (diff < 7) return `${Math.floor(diff)}天前`;
  }
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  return `${y}-${m < 10 ? '0' + m : m}-${d < 10 ? '0' + d : d}`;
}

function isRecent(s?: string | number, days = 3): boolean {
  const date = parseDate(s);
  if (!date || Number.isNaN(date.getTime())) return false;
  return (Date.now() - date.getTime()) / 86400000 < days;
}

export default function AnnouncementListScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const [list, setList] = useState<AnnouncementVO[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pageNo, setPageNo] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const pageSize = 20;

  const loadData = useCallback(async (page: number, reset: boolean) => {
    try {
      const res = await getAnnouncementPageOpen({ pageNo: page, pageSize });
      const newList = res?.list ?? [];
      if (reset) {
        setList(newList);
      } else {
        setList((prev) => [...prev, ...newList]);
      }
      setHasMore(newList.length >= pageSize);
    } catch {
      setHasMore(false);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData(1, true);
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    setPageNo(1);
    loadData(1, true);
  };

  const onEndReached = () => {
    if (!hasMore || loading) return;
    const next = pageNo + 1;
    setPageNo(next);
    setLoading(true);
    loadData(next, false);
  };

  const renderItem = ({ item }: { item: AnnouncementVO }) => {
    const recent = isRecent(item.createTime);
    return (
      <Pressable
        style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
        onPress={() => router.push(`/announcement/${item.id}` as any)}
      >
        <View style={styles.cardAccent} />
        <View style={styles.cardIconWrap}>
          <IconFA name="bullhorn" size={rpx(32)} color={ACCENT} />
        </View>
        <View style={styles.cardBody}>
          <View style={styles.cardTitleRow}>
            <Text style={styles.cardTitle} numberOfLines={2}>{item.title}</Text>
            <IconFA name="angle-right" size={rpx(28)} color="#c9cdd4" />
          </View>
          <View style={styles.cardMeta}>
            <Text style={styles.cardDate}>{formatDateDisplay(item.createTime, t)}</Text>
            {recent && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{t('announcement.newBadge')}</Text>
              </View>
            )}
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={styles.page}>
      <View style={[styles.safeTop, { height: insets.top }]} />
      <View style={styles.header}>
        <Pressable style={styles.headerBack} onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.headerBackIcon}>{'‹'}</Text>
        </Pressable>
        <Text style={styles.headerTitle}>{t('announcement.title')}</Text>
        <View style={styles.headerRight} />
      </View>
      <FlatList
        data={list}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.3}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>{t('announcement.empty')}</Text>
            </View>
          ) : null
        }
        ListFooterComponent={
          loading && list.length > 0 ? (
            <View style={styles.footer}>
              <ActivityIndicator size="small" color={Theme.primary} />
            </View>
          ) : null
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f2f3f5' },
  safeTop: { backgroundColor: '#fff' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e5e6eb',
  },
  headerBack: { width: 36, justifyContent: 'center' },
  headerBackIcon: { fontSize: 30, color: '#1d2129', marginTop: -2 },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '600', color: '#1d2129' },
  headerRight: { width: 36 },
  listContent: { padding: rpx(20), paddingBottom: rpx(40) },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: CARD_BG,
    borderRadius: rpx(12),
    marginBottom: rpx(16),
    overflow: 'hidden',
    minHeight: rpx(96),
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8 },
      android: { elevation: 3 },
      default: {},
    }),
  },
  cardPressed: { opacity: 0.92 },
  cardAccent: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    backgroundColor: ACCENT,
  },
  cardIconWrap: {
    width: rpx(72),
    height: rpx(72),
    borderRadius: rpx(36),
    backgroundColor: 'rgba(7,193,96,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: rpx(20),
  },
  cardBody: { flex: 1, paddingVertical: rpx(20), paddingRight: rpx(20), marginLeft: rpx(16) },
  cardTitleRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: rpx(8) },
  cardTitle: { flex: 1, fontSize: rpx(30), fontWeight: '500', color: TEXT_MAIN, lineHeight: rpx(42) },
  cardMeta: { flexDirection: 'row', alignItems: 'center' },
  cardDate: { fontSize: rpx(24), color: TEXT_META },
  badge: {
    marginLeft: rpx(12),
    backgroundColor: 'rgba(245,63,63,0.1)',
    paddingHorizontal: rpx(12),
    paddingVertical: rpx(4),
    borderRadius: rpx(8),
  },
  badgeText: { fontSize: rpx(20), color: '#f53f3f', fontWeight: '500' },
  empty: { paddingVertical: rpx(80), alignItems: 'center' },
  emptyText: { fontSize: rpx(28), color: TEXT_META },
  footer: { paddingVertical: rpx(24), alignItems: 'center' },
});
