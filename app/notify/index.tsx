import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  ActivityIndicator,
  RefreshControl,
  ScrollView,
} from 'react-native';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useAppFocusEffect } from '@/src/platform/useFocusEffect';
import { Theme, rpx } from '@/constants/theme';
import {
  getMyNotifyMessagePage,
  getUnreadNotifyMessageList,
  updateAllNotifyMessageRead,
  parseNotifyBpmParams,
  parseNotifyReportParams,
  getNotifyCategory,
  NOTIFY_CATEGORY_LABELS,
  type NotifyMessageVO,
  type NotifyCategory,
} from '@/src/services/notify';

const TABS: { key: 'all' | NotifyCategory; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'approval', label: '审批' },
  { key: 'attendance', label: '打卡' },
  { key: 'report', label: '汇报' },
];

function formatDate(s?: string): string {
  if (!s) return '';
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  const pad = (n: number) => n < 10 ? '0' + n : String(n);
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

export default function NotifyListScreen() {
  const router = useAppRouter();
  const [list, setList] = useState<NotifyMessageVO[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState(0);
  /** 是否使用「全部列表」接口；若后端无 my-page 则用未读列表，标记已读后仅本地置已读不清空 */
  const useFullListApiRef = useRef(true);

  const load = useCallback(async () => {
    try {
      const { list: data } = await getMyNotifyMessagePage({ pageNo: 1, pageSize: 100 });
      useFullListApiRef.current = true;
      setList(Array.isArray(data) ? data : []);
    } catch {
      useFullListApiRef.current = false;
      try {
        const unread = await getUnreadNotifyMessageList();
        setList(Array.isArray(unread) ? unread : []);
      } catch {
        setList([]);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // 进入工作通知列表即视为「查看」：仅清红圈角标；列表保留（全部接口则重拉，未读接口则本地置已读）
  useAppFocusEffect(
    useCallback(() => {
      updateAllNotifyMessageRead()
        .then(() => {
          if (useFullListApiRef.current) {
            load();
          } else {
            setList((prev) => prev.map((item) => ({ ...item, readStatus: true })));
          }
        })
        .catch(() => {});
    }, [load])
  );

  const { counts, filteredList } = useMemo(() => {
    const approval: NotifyMessageVO[] = [];
    const attendance: NotifyMessageVO[] = [];
    const report: NotifyMessageVO[] = [];
    const other: NotifyMessageVO[] = [];
    list.forEach((msg) => {
      const cat = getNotifyCategory(msg);
      switch (cat) {
        case 'approval':
          approval.push(msg);
          break;
        case 'attendance':
          attendance.push(msg);
          break;
        case 'report':
          report.push(msg);
          break;
        default:
          other.push(msg);
      }
    });
    const counts = {
      all: list.length,
      approval: approval.length,
      attendance: attendance.length,
      report: report.length,
    };
    const tabKey = TABS[activeTab]?.key ?? 'all';
    const filtered =
      tabKey === 'all'
        ? [...list]
        : tabKey === 'approval'
          ? approval
          : tabKey === 'attendance'
            ? attendance
            : tabKey === 'report'
              ? report
              : [];
    return { counts, filteredList: filtered };
  }, [list, activeTab]);

  const onItemPress = (item: NotifyMessageVO) => {
    const category = getNotifyCategory(item);
    const bpm = parseNotifyBpmParams(item);
    const reportId = parseNotifyReportParams(item);

    if (bpm) {
      router.push({
        pathname: '/approval/[id]',
        params: { id: bpm.processInstanceId, ...(bpm.taskId && { taskId: bpm.taskId }) },
      });
      return;
    }
    if (reportId) {
      router.push(`/report/detail/${reportId}` as any);
      return;
    }
    if (category === 'attendance') {
      router.push('/attendance' as any);
      return;
    }
    if (category === 'report') {
      router.push('/report' as any);
      return;
    }
    router.push({
      pathname: '/notify/detail/[id]',
      params: { id: String(item.id), title: item.templateNickname, content: item.templateContent, time: item.createTime ?? '' },
    });
  };

  if (loading && list.length === 0) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const showEmpty = filteredList.length === 0;
  const emptyLabel =
    activeTab === 0 ? '暂无消息' : `暂无${TABS[activeTab]?.label ?? ''}类消息`;

  return (
    <View style={styles.container}>
      <View style={styles.tabBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabScrollContent}
        >
          {TABS.map((tab, index) => {
            const count =
              tab.key === 'all'
                ? counts.all
                : counts[tab.key as keyof typeof counts];
            const isActive = activeTab === index;
            return (
              <React.Fragment key={tab.key}>
                <Pressable
                  style={[styles.tab, isActive && styles.tabActive]}
                  onPress={() => setActiveTab(index)}
                >
                  <Text style={[styles.tabText, isActive && styles.tabTextActive]}>
                    {tab.label}
                  </Text>
                  <Text style={[styles.tabCount, isActive && styles.tabCountActive]}>
                    {count}
                  </Text>
                </Pressable>
                {index < TABS.length - 1 && <View style={styles.tabSeparator} />}
              </React.Fragment>
            );
          })}
        </ScrollView>
      </View>
      {showEmpty ? (
        <View style={styles.centered}>
          <Text style={styles.emptyText}>{emptyLabel}</Text>
        </View>
      ) : (
        <FlatList
          data={filteredList}
          keyExtractor={(item) => String(item.id)}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                load();
              }}
            />
          }
          renderItem={({ item }) => {
            const bpm = parseNotifyBpmParams(item);
            const reportId = parseNotifyReportParams(item);
            const category = getNotifyCategory(item);
            const showTag = activeTab === 0;
            const actionText =
              bpm ? '去审批' : reportId ? '查看' : category === 'attendance' ? '去打卡' : '查看';
            return (
              <Pressable
                style={styles.item}
                onPress={() => onItemPress(item)}
              >
                <View style={styles.itemTitleRow}>
                  {showTag && (
                    <View style={styles.tagWrap}>
                      <Text style={styles.tagText}>
                        {NOTIFY_CATEGORY_LABELS[category]}
                      </Text>
                    </View>
                  )}
                  <Text style={styles.itemTitle} numberOfLines={2}>
                    {item.templateNickname}：{item.templateContent}
                  </Text>
                </View>
                <View style={styles.itemRow}>
                  <Text style={styles.itemTime}>
                    {formatDate(item.createTime)}
                  </Text>
                  <Text style={styles.itemAction}>{actionText}</Text>
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Theme.bgPage,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  emptyText: {
    fontSize: 16,
    color: Theme.textSecondary,
  },
  tabBar: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
    backgroundColor: Theme.bgPage,
  },
  tabScrollContent: {
    paddingHorizontal: rpx(16),
    paddingVertical: rpx(12),
    flexDirection: 'row',
    alignItems: 'center',
  },
  tab: {
    paddingHorizontal: rpx(16),
    paddingVertical: rpx(8),
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tabActive: {},
  tabSeparator: {
    width: 1,
    height: 14,
    backgroundColor: Theme.border,
    marginHorizontal: rpx(4),
  },
  tabText: {
    fontSize: 14,
    color: Theme.textSecondary,
  },
  tabTextActive: {
    color: '#1E6FFF',
    fontWeight: '600',
  },
  tabCount: {
    fontSize: 12,
    color: Theme.textSecondary,
  },
  tabCountActive: {
    color: '#1E6FFF',
  },
  item: {
    padding: rpx(24),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  itemTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  tagWrap: {
    backgroundColor: Theme.border,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 2,
  },
  tagText: {
    fontSize: 11,
    color: Theme.textSecondary,
  },
  itemTitle: {
    flex: 1,
    fontSize: 15,
    color: Theme.text,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  itemTime: {
    fontSize: 12,
    color: Theme.textSecondary,
  },
  itemAction: {
    fontSize: 14,
    color: Theme.primary,
  },
});
