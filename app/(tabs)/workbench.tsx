import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { Theme, rpx } from '@/constants/theme';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { IconFA } from '@/src/platform/IconFA';
import { isLoggedIn } from '@/src/store/auth';
import { getAnnouncementListLatest, type AnnouncementVO } from '@/src/services/hr/announcement';
import { getNewsListLatest, type NewsVO } from '@/src/services/hr/news';

/** 与申请页一致的商务简约图标 + 彩色圆角背景 */
const INTERNAL_ITEMS: { iconName: string; name: string; color: string }[] = [
  { iconName: 'map-marker', name: '打卡', color: '#1E6FFF' },
  { iconName: 'check-square-o', name: '审批', color: '#4A90D9' },
  { iconName: 'list-alt', name: '汇报', color: '#4ECDC4' },
  { iconName: 'building-o', name: '会议室', color: '#7B68EE' },
  { iconName: 'cloud', name: '企业云盘', color: '#6C5CE7' },
];

/** 工作台每块最多展示条数 */
const MAX_DISPLAY = 5;
/** 多请求 1 条用于判断是否显示「更多」 */
const FETCH_FOR_MORE = MAX_DISPLAY + 1;

function formatDate(s?: string): string {
  if (!s) return '';
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return '';
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return (m < 10 ? '0' + m : String(m)) + '-' + (day < 10 ? '0' + day : String(day));
}

/** 公告/新闻类列表区块：标题行（左侧标题 + 右侧「更多」仅当条数>5时显示）+ 最多 5 条列表 */
function ListSection({
  title,
  iconName,
  iconColor,
  list,
  loading,
  onItemPress,
  onMore,
  emptyText = '暂无数据',
}: {
  title: string;
  iconName?: string;
  iconColor?: string;
  list: { id: number; title: string; createTime?: string }[];
  loading?: boolean;
  onItemPress: (item: { id: number; title: string }) => void;
  onMore: () => void;
  emptyText?: string;
}) {
  const displayList = list.slice(0, MAX_DISPLAY);
  const showMore = !loading && list.length > MAX_DISPLAY;

  return (
    <View style={styles.section}>
      <View style={styles.sectionTitleRow}>
        <View style={styles.sectionTitleWithIcon}>
          {iconName ? (
            iconColor ? (
              <View style={[styles.sectionTitleIconWrap, { backgroundColor: iconColor + '18' }]}>
                <IconFA name={iconName} size={rpx(22)} color={iconColor} />
              </View>
            ) : (
              <IconFA name={iconName} size={rpx(28)} color={Theme.textSecondary} style={styles.sectionIcon} />
            )
          ) : null}
          <Text style={styles.sectionTitle}>{title}</Text>
        </View>
        {showMore ? (
          <Pressable onPress={onMore} hitSlop={12} style={styles.moreBtn}>
            <Text style={styles.moreText}>更多</Text>
          </Pressable>
        ) : null}
      </View>
      {loading ? (
        <View style={styles.listLoading}>
          <ActivityIndicator size="small" color={Theme.primary} />
        </View>
      ) : list.length === 0 ? (
        <Text style={styles.listEmpty}>{emptyText}</Text>
      ) : (
        displayList.map((item) => (
          <Pressable
            key={item.id}
            style={styles.listItem}
            onPress={() => onItemPress(item)}
          >
            <Text style={styles.listItemTitle} numberOfLines={1}>{item.title}</Text>
            <Text style={styles.listItemDate}>{formatDate(item.createTime)}</Text>
          </Pressable>
        ))
      )}
    </View>
  );
}

function GridSection({
  title,
  iconName,
  iconColor,
  items,
  onItemPress,
}: {
  title: string;
  iconName?: string;
  iconColor?: string;
  items: { iconName: string; name: string; color: string }[];
  onItemPress?: (item: { iconName: string; name: string; color: string }) => void;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionTitleWithIcon}>
        {iconName ? (
          iconColor ? (
            <View style={[styles.sectionTitleIconWrap, { backgroundColor: iconColor + '18' }]}>
              <IconFA name={iconName} size={rpx(22)} color={iconColor} />
            </View>
          ) : (
            <IconFA name={iconName} size={rpx(28)} color={Theme.textSecondary} style={styles.sectionIcon} />
          )
        ) : null}
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      <View style={styles.grid}>
        {items.map((item) => (
          <Pressable key={item.name} style={styles.gridItem} onPress={() => onItemPress?.(item)}>
            <View style={[styles.gridIcon, { backgroundColor: item.color + '18' }]}>
              <IconFA name={item.iconName} size={rpx(40)} color={item.color} />
            </View>
            <Text style={styles.gridName}>{item.name}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export default function WorkbenchScreen() {
  const router = useAppRouter();
  const [announcements, setAnnouncements] = useState<AnnouncementVO[]>([]);
  const [newsList, setNewsList] = useState<NewsVO[]>([]);
  const [annLoading, setAnnLoading] = useState(true);
  const [newsLoading, setNewsLoading] = useState(true);

  const loadAnnouncements = useCallback(async () => {
    setAnnLoading(true);
    try {
      const list = await getAnnouncementListLatest(FETCH_FOR_MORE);
      setAnnouncements(list ?? []);
    } catch {
      setAnnouncements([]);
    } finally {
      setAnnLoading(false);
    }
  }, []);

  const loadNews = useCallback(async () => {
    setNewsLoading(true);
    try {
      const list = await getNewsListLatest(FETCH_FOR_MORE);
      setNewsList(list ?? []);
    } catch {
      setNewsList([]);
    } finally {
      setNewsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isLoggedIn()) {
      loadAnnouncements();
      loadNews();
    }
  }, [loadAnnouncements, loadNews]);

  const onInternalItemPress = (item: { iconName: FaName; name: string; color: string }) => {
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
    } else if (item.name === '企业云盘') {
      router.push('/cloud' as any);
    }
  };

  const goAnnouncementDetail = (item: { id: number; title: string }) => {
    if (!isLoggedIn()) {
      router.push('/login');
      return;
    }
    router.push(`/announcement/${item.id}` as any);
  };

  const goNewsDetail = (item: { id: number; title: string }) => {
    if (!isLoggedIn()) {
      router.push('/login');
      return;
    }
    router.push(`/news/${item.id}` as any);
  };

  const goAnnouncementList = () => {
    if (!isLoggedIn()) {
      router.push('/login');
      return;
    }
    router.push('/announcement' as any);
  };

  const goNewsList = () => {
    if (!isLoggedIn()) {
      router.push('/login');
      return;
    }
    router.push('/news' as any);
  };

  return (
    <View style={styles.page}>
      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent} showsVerticalScrollIndicator={false}>
        <GridSection title="内部管理" iconName="sitemap" iconColor="#7B68EE" items={INTERNAL_ITEMS} onItemPress={onInternalItemPress} />
        <ListSection
          title="公告"
          iconName="bullhorn"
          iconColor="#FF9800"
          list={announcements}
          loading={annLoading}
          onItemPress={goAnnouncementDetail}
          onMore={goAnnouncementList}
          emptyText="暂无公告"
        />
        <ListSection
          title="新闻"
          iconName="newspaper-o"
          iconColor="#4A90D9"
          list={newsList}
          loading={newsLoading}
          onItemPress={goNewsDetail}
          onMore={goNewsList}
          emptyText="暂无新闻"
        />
      </ScrollView>
    </View>
  );
}

const CARD_RADIUS = 10;
const PAGE_PADDING_H = 8;
const CARD_MARGIN_TOP = 4;
const CONTENT_TOP_PADDING = 4;

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f5f8fa' },
  body: { flex: 1 },
  bodyContent: {
    paddingHorizontal: PAGE_PADDING_H,
    paddingTop: CONTENT_TOP_PADDING,
    paddingBottom: rpx(24),
  },
  section: {
    backgroundColor: Theme.bgWhite,
    marginTop: CARD_MARGIN_TOP,
    paddingVertical: rpx(16),
    paddingHorizontal: rpx(24),
    borderRadius: CARD_RADIUS,
    overflow: 'hidden',
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: rpx(16),
  },
  sectionTitleWithIcon: { flexDirection: 'row', alignItems: 'center', marginBottom: rpx(26) },
  sectionIcon: { marginRight: rpx(8) },
  /** 模块标题左侧彩色圆角图标（与申请页风格一致） */
  sectionTitleIconWrap: {
    width: rpx(44),
    height: rpx(44),
    borderRadius: rpx(10),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: rpx(10),
  },
  sectionTitle: { fontSize: rpx(26), color: Theme.textSecondary, textAlign: 'left' },
  moreBtn: { paddingVertical: 4, paddingLeft: 8 },
  moreText: { fontSize: rpx(26), color: '#409eff' },
  listLoading: { paddingVertical: rpx(24), alignItems: 'center' },
  listEmpty: { fontSize: rpx(26), color: Theme.textPlaceholder, paddingVertical: rpx(16) },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rpx(16),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  listItemTitle: { flex: 1, fontSize: rpx(28), color: '#555', marginRight: rpx(12) },
  listItemDate: { fontSize: rpx(24), color: Theme.textPlaceholder },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -rpx(12) },
  gridItem: { width: '25%', alignItems: 'center', marginBottom: rpx(20), paddingHorizontal: rpx(12) },
  gridIcon: { width: rpx(96), height: rpx(96), borderRadius: rpx(12), alignItems: 'center', justifyContent: 'center', marginBottom: rpx(12) },
  gridName: { fontSize: rpx(24), color: Theme.textPrimary },
});
