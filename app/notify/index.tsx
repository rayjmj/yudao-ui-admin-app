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
import { useTranslation } from 'react-i18next';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useAppFocusEffect } from '@/src/platform/useFocusEffect';
import { Theme, rpx } from '@/constants/theme';
import {
  getMyNotifyMessagePage,
  getUnreadNotifyMessageList,
  updateAllNotifyMessageRead,
  parseNotifyBpmParams,
  parseNotifyReportParams,
  parseNotifyMeetingParams,
  getNotifyCategory,
  isApprovalCompleted,
  formatNotifyContent,
  type NotifyMessageVO,
  type NotifyCategory,
} from '@/src/services/notify';

const TABS: { key: 'all' | NotifyCategory; i18nKey: string }[] = [
  { key: 'all', i18nKey: 'notify.tabAll' },
  { key: 'approval', i18nKey: 'notify.tabApproval' },
  { key: 'attendance', i18nKey: 'notify.tabAttendance' },
  { key: 'report', i18nKey: 'notify.tabReport' },
  { key: 'meeting', i18nKey: 'notify.tabMeeting' },
  { key: 'other', i18nKey: 'notify.tabOther' },
];

const CATEGORY_LABEL_KEYS: Record<NotifyCategory, string> = {
  approval: 'notify.tabApproval',
  attendance: 'notify.tabAttendance',
  report: 'notify.tabReport',
  meeting: 'notify.tabMeeting',
  other: 'notify.tabOther',
};

/** 分类标签颜色（商业风格） */
const TAG_STYLES: Record<NotifyCategory, { bg: string; text: string }> = {
  approval: { bg: '#e8f4ff', text: '#1890ff' },
  attendance: { bg: '#e6f7ed', text: Theme.primary },
  report: { bg: '#fff7e6', text: '#fa8c16' },
  meeting: { bg: '#e6f7ff', text: '#1890ff' },
  other: { bg: '#f5f5f5', text: Theme.textSecondary },
};

function formatDate(s?: string): string {
  if (!s) return '';
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  const pad = (n: number) => n < 10 ? '0' + n : String(n);
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

export default function NotifyListScreen() {
  const { t } = useTranslation();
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
    const meeting: NotifyMessageVO[] = [];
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
        case 'meeting':
          meeting.push(msg);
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
      meeting: meeting.length,
      other: other.length,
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
              : tabKey === 'meeting'
                ? meeting
                : tabKey === 'other'
                  ? other
                  : [];
    return { counts, filteredList: filtered };
  }, [list, activeTab]);

  const onItemPress = (item: NotifyMessageVO) => {
    const category = getNotifyCategory(item);
    const bpm = parseNotifyBpmParams(item);
    const reportId = parseNotifyReportParams(item);
    const meetingId = parseNotifyMeetingParams(item);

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
    if (meetingId) {
      router.push({ pathname: '/meeting/online-detail', params: { id: String(meetingId) } });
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
      params: { id: String(item.id), title: item.templateNickname, content: formatNotifyContent(item), time: item.createTime ?? '' },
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
  const tabLabel = TABS[activeTab] ? t(TABS[activeTab].i18nKey as any) : '';
  const emptyLabel =
    activeTab === 0 ? t('notify.noMessage') : t('notify.noCategoryMessage', { label: tabLabel });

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
                    {t(tab.i18nKey as any)}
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
          contentContainerStyle={styles.listContent}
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
              bpm
                ? isApprovalCompleted(item)
                  ? t('notify.view')
                  : t('notify.goApproval')
                : reportId
                  ? t('notify.view')
                  : category === 'attendance'
                    ? t('notify.goCheckIn')
                    : t('notify.view');
            const isPrimaryAction = actionText === t('notify.goApproval') || actionText === t('notify.goCheckIn');
            const unread = !item.readStatus;
            return (
              <Pressable
                style={[styles.card, unread && styles.cardUnread]}
                onPress={() => onItemPress(item)}
              >
                {unread && <View style={styles.unreadDot} />}
                <View style={styles.cardInner}>
                  <View style={styles.itemTitleRow}>
                    {showTag && (
                      <View style={[styles.tagWrap, { backgroundColor: TAG_STYLES[category].bg }]}>
                        <Text style={[styles.tagText, { color: TAG_STYLES[category].text }]}>
                          {t(CATEGORY_LABEL_KEYS[category] as any)}
                        </Text>
                      </View>
                    )}
                    <Text style={[styles.itemTitle, unread && styles.itemTitleUnread]} numberOfLines={2}>
                      {item.templateNickname}：{formatNotifyContent(item)}
                    </Text>
                  </View>
                  <View style={styles.itemRow}>
                    <Text style={styles.itemTime}>
                      {formatDate(item.createTime)}
                    </Text>
                    <View style={[styles.actionBtn, isPrimaryAction && styles.actionBtnPrimary]}>
                      <Text style={[styles.actionBtnText, isPrimaryAction && styles.actionBtnTextPrimary]}>
                        {actionText}
                      </Text>
                    </View>
                  </View>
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
    backgroundColor: Theme.bgWhite,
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
    color: '#1890ff',
    fontWeight: '600',
  },
  tabCount: {
    fontSize: 12,
    color: Theme.textSecondary,
  },
  tabCountActive: {
    color: '#1890ff',
  },
  listContent: {
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: rpx(40),
  },
  card: {
    marginBottom: 8,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: Theme.bgWhite,
    flexDirection: 'row',
  },
  cardUnread: {
    backgroundColor: Theme.bgWhite,
  },
  unreadDot: {
    width: 6,
    backgroundColor: '#1890ff',
    alignSelf: 'stretch',
    marginLeft: 0,
  },
  cardInner: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 16,
    paddingLeft: 14,
  },
  itemTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  tagWrap: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginTop: 2,
  },
  tagText: {
    fontSize: 11,
    fontWeight: '500',
  },
  itemTitle: {
    flex: 1,
    fontSize: 15,
    color: Theme.textPrimary,
    lineHeight: 22,
  },
  itemTitleUnread: {
    fontWeight: '600',
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  itemTime: {
    fontSize: 12,
    color: Theme.textSecondary,
  },
  actionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
    backgroundColor: '#f5f5f5',
  },
  actionBtnPrimary: {
    backgroundColor: Theme.primary + '15',
  },
  actionBtnText: {
    fontSize: 13,
    color: Theme.primary,
    fontWeight: '500',
  },
  actionBtnTextPrimary: {
    color: Theme.primary,
  },
});
