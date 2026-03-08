import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { Theme, rpx } from '@/constants/theme';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { IconFA } from '@/src/platform/IconFA';
import { isLoggedIn } from '@/src/store/auth';
import { getAnnouncementListLatest, type AnnouncementVO } from '@/src/services/hr/announcement';
import { getNewsListLatest, type NewsVO } from '@/src/services/hr/news';

const MAX_DISPLAY = 5;
const FETCH_FOR_MORE = MAX_DISPLAY + 1;

/** Internal menu item keys for routing (labels from i18n) */
const INTERNAL_ITEM_KEYS = [
  { iconName: 'map-marker', key: 'attendance', color: '#1E6FFF' },
  { iconName: 'check-square-o', key: 'approval', color: '#4A90D9' },
  { iconName: 'list-alt', key: 'report', color: '#4ECDC4' },
  { iconName: 'building-o', key: 'meetingRoom', color: '#7B68EE' },
  { iconName: 'cloud', key: 'cloud', color: '#6C5CE7' },
] as const;

function formatDate(s?: string): string {
  if (!s) return '';
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return '';
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return (m < 10 ? '0' + m : String(m)) + '-' + (day < 10 ? '0' + day : String(day));
}

function ListSection({
  title,
  iconName,
  iconColor,
  list,
  loading,
  onItemPress,
  onMore,
  emptyText,
  moreText,
}: {
  title: string;
  iconName?: string;
  iconColor?: string;
  list: { id: number; title: string; createTime?: string }[];
  loading?: boolean;
  onItemPress: (item: { id: number; title: string }) => void;
  onMore: () => void;
  emptyText: string;
  moreText: string;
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
            <Text style={styles.moreText}>{moreText}</Text>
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
  items: { iconName: string; name: string; color: string; key?: string }[];
  onItemPress?: (item: { iconName: string; name: string; color: string; key?: string }) => void;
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
          <Pressable key={item.key ?? item.name} style={styles.gridItem} onPress={() => onItemPress?.(item)}>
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
  const navigation = useNavigation<any>();
  const { t, i18n } = useTranslation();
  const router = useAppRouter();
  useEffect(() => {
    navigation.setOptions({ title: t('tabs.workbench'), tabBarLabel: t('tabs.workbench') });
  }, [navigation, t, i18n.language]);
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

  const onInternalItemPress = (item: { iconName: FaName; name: string; color: string; key?: string }) => {
    if (!isLoggedIn()) {
      router.push('/login');
      return;
    }
    const k = item.key;
    if (k === 'approval') router.push('/approval');
    else if (k === 'attendance') router.push('/attendance' as any);
    else if (k === 'report') router.push('/report' as any);
    else if (k === 'meetingRoom') router.push('/meeting' as any);
    else if (k === 'cloud') router.push('/cloud' as any);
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

  const internalItems = React.useMemo(
    () =>
      INTERNAL_ITEM_KEYS.map(({ iconName, key, color }) => ({
        iconName,
        name: t(`workbench.${key}`),
        color,
        key,
      })),
    [t]
  );

  return (
    <View style={styles.page}>
      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent} showsVerticalScrollIndicator={false}>
        <GridSection title={t('workbench.internalManage')} iconName="sitemap" iconColor="#7B68EE" items={internalItems} onItemPress={onInternalItemPress} />
        <ListSection
          title={t('workbench.announcement')}
          iconName="bullhorn"
          iconColor="#FF9800"
          list={announcements}
          loading={annLoading}
          onItemPress={goAnnouncementDetail}
          onMore={goAnnouncementList}
          emptyText={t('workbench.noAnnouncement')}
          moreText={t('workbench.more')}
        />
        <ListSection
          title={t('workbench.news')}
          iconName="newspaper-o"
          iconColor="#4A90D9"
          list={newsList}
          loading={newsLoading}
          onItemPress={goNewsDetail}
          onMore={goNewsList}
          emptyText={t('workbench.noNews')}
          moreText={t('workbench.more')}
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
