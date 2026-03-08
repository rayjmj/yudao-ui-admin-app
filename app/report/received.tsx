/**
 * 我收到的汇报列表
 */
import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { ReportStackHeader } from '@/components/ReportStackHeader';
import { Theme, ReportTheme, rpx } from '@/constants/theme';
import { getReceivedReportPage, ReportVO } from '@/src/services/report/report';

export default function ReceivedReportsScreen() {
  const navigation = useNavigation<any>();
  const { t, i18n } = useTranslation();
  const router = useAppRouter();
  useEffect(() => {
    navigation.setOptions({ header: () => <ReportStackHeader title={t('report.received')} /> });
  }, [navigation, t, i18n.language]);
  const [list, setList] = useState<ReportVO[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pageNo, setPageNo] = useState(1);
  const [hasMore, setHasMore] = useState(true);

  const loadData = useCallback(async (page: number, reset = false) => {
    try {
      const data = await getReceivedReportPage({ pageNo: page, pageSize: 20 });
      const newList = data?.list || [];
      if (reset) {
        setList(newList);
      } else {
        setList((prev) => [...prev, ...newList]);
      }
      setHasMore(newList.length >= 20);
    } catch (e) {
      // ignore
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
    loadData(next);
  };

  const renderItem = ({ item }: { item: ReportVO }) => (
    <Pressable
      style={styles.card}
      onPress={() => router.push(`/report/detail/${item.id}` as any)}
    >
      <View style={styles.cardHeader}>
        <View style={styles.userInfo}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {(item.userNickname || '?').charAt(0)}
            </Text>
          </View>
          <View style={styles.userMeta}>
            <Text style={styles.userName}>{item.userNickname || t('report.unknown')}</Text>
            {item.deptName ? (
              <Text style={styles.deptName}>{item.deptName}</Text>
            ) : null}
          </View>
        </View>
        <Text style={styles.dateText}>{item.reportDate}</Text>
      </View>
      <Text style={styles.cardTitle} numberOfLines={1}>
        {item.title || `${item.reportDate} ${t('report.title')}`}
      </Text>
      <View style={styles.cardFooter}>
        <Text style={styles.cardMeta}>
          👁 {item.readCount || 0}  💬 {item.commentCount || 0}
        </Text>
      </View>
    </Pressable>
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={ReportTheme.primary} />
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <FlatList
        data={list}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.3}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>{t('report.noReceived')}</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: ReportTheme.bgPage },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { padding: rpx(20) },
  card: {
    backgroundColor: Theme.bgWhite,
    borderRadius: rpx(12),
    padding: rpx(28),
    marginBottom: rpx(16),
    borderLeftWidth: 4,
    borderLeftColor: ReportTheme.primary,
    shadowColor: ReportTheme.primary,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: rpx(16),
  },
  userInfo: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  avatar: {
    width: rpx(64),
    height: rpx(64),
    borderRadius: rpx(32),
    backgroundColor: ReportTheme.avatarBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: rpx(16),
  },
  avatarText: { fontSize: rpx(28), color: ReportTheme.avatarText, fontWeight: '600' },
  userMeta: { flex: 1 },
  userName: { fontSize: rpx(28), color: Theme.textPrimary, fontWeight: '500' },
  deptName: { fontSize: rpx(22), color: Theme.textSecondary, marginTop: rpx(4) },
  dateText: { fontSize: rpx(24), color: Theme.textSecondary },
  cardTitle: { fontSize: rpx(30), color: Theme.textPrimary, marginBottom: rpx(12) },
  cardFooter: { flexDirection: 'row' },
  cardMeta: { fontSize: rpx(24), color: Theme.textSecondary },
  empty: { padding: rpx(80), alignItems: 'center' },
  emptyText: { fontSize: rpx(28), color: Theme.textSecondary },
});
