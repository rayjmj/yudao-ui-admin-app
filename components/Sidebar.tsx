/**
 * 左侧滑出菜单（企业微信风格）：深蓝底、白字、半透明卡片，层次清晰
 * 用户信息来自本地缓存的登录用户数据，打开时不请求后台。
 * 中间区域展示"今日概览"快捷入口：待办审批、未读通知、今日会议、待阅汇报、今日考勤
 */
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Dimensions,
  Animated,
  Image,
  ActivityIndicator,
} from 'react-native';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconFA } from '@/src/platform/IconFA';
import { rpx } from '@/constants/theme';
import { getCachedUserProfile } from '@/src/store/userProfile';
import { useSidebar } from '@/src/contexts/SidebarContext';
import { getTaskTodoPage } from '@/src/services/bpm/task';
import { getUnreadNotifyMessageList } from '@/src/services/notify';
import { getMyMeetings } from '@/src/services/meeting/meetingList';
import { getReceivedReportPage } from '@/src/services/report/report';
import { getAttendanceToday } from '@/src/services/attendance/record';

const SIDEBAR_WIDTH = Math.min(Dimensions.get('window').width * 0.78, 320);

const SIDEBAR_BG = '#3a4f6d';
const SIDEBAR_CARD = 'rgba(255,255,255,0.16)';
const SIDEBAR_TEXT = '#fff';
const SIDEBAR_TEXT_MUTED = 'rgba(255,255,255,0.85)';
const SIDEBAR_DIVIDER = 'rgba(255,255,255,0.24)';
const SIDEBAR_OVERLAY = 'rgba(0,0,0,0.35)';

type OverviewStats = {
  approvalCount: number | null;
  notifyCount: number | null;
  meetingCount: number | null;
  reportCount: number | null;
  attendanceStatus: 'checked_in' | 'not_checked_in' | null;
};

async function fetchOverviewStats(): Promise<OverviewStats> {
  const stats: OverviewStats = {
    approvalCount: null,
    notifyCount: null,
    meetingCount: null,
    reportCount: null,
    attendanceStatus: null,
  };
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const results = await Promise.allSettled([
    getTaskTodoPage({ pageNo: 1, pageSize: 1 }),
    getUnreadNotifyMessageList(),
    getMyMeetings({ from: `${todayStr} 00:00:00`, to: `${todayStr} 23:59:59` }),
    getReceivedReportPage({ pageNo: 1, pageSize: 1 }),
    getAttendanceToday(),
  ]);
  if (results[0].status === 'fulfilled') stats.approvalCount = results[0].value.total;
  if (results[1].status === 'fulfilled') stats.notifyCount = results[1].value.length;
  if (results[2].status === 'fulfilled') stats.meetingCount = results[2].value.length;
  if (results[3].status === 'fulfilled') stats.reportCount = results[3].value.total;
  if (results[4].status === 'fulfilled') stats.attendanceStatus = results[4].value.nextAction === 'done' ? 'checked_in' : 'not_checked_in';
  return stats;
}

function OverviewRow({
  icon,
  label,
  value,
  textValue,
  onPress,
}: {
  icon: string;
  label: string;
  value?: number;
  textValue?: string;
  onPress: () => void;
}) {
  const displayValue = textValue ?? (value != null ? `${value}` : '—');
  return (
    <Pressable
      style={({ pressed }) => [styles.overviewRow, pressed && styles.menuItemPressed]}
      onPress={onPress}
    >
      <IconFA name={icon as any} size={18} color={SIDEBAR_TEXT_MUTED} style={styles.overviewIcon} />
      <Text style={styles.overviewLabel}>{label}</Text>
      <Text style={styles.overviewValue}>{displayValue}</Text>
    </Pressable>
  );
}

export default function Sidebar() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const { visible, closeSidebar } = useSidebar();
  const [profile, setProfile] = useState(() => getCachedUserProfile());
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const slideAnim = useRef(new Animated.Value(-SIDEBAR_WIDTH)).current;
  const overlayOpacity = useRef(new Animated.Value(0)).current;
  const hasBeenVisible = useRef(false);

  useEffect(() => {
    if (visible) {
      hasBeenVisible.current = true;
      setProfile(getCachedUserProfile());
      setStatsLoading(true);
      fetchOverviewStats().then(setStats).catch(() => {}).finally(() => setStatsLoading(false));
      Animated.parallel([
        Animated.timing(slideAnim, { toValue: 0, duration: 250, useNativeDriver: true }),
        Animated.timing(overlayOpacity, { toValue: 1, duration: 250, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, { toValue: -SIDEBAR_WIDTH, duration: 200, useNativeDriver: true }),
        Animated.timing(overlayOpacity, { toValue: 0, duration: 200, useNativeDriver: true }),
      ]).start();
    }
  }, [visible, slideAnim, overlayOpacity]);

  const handleClose = () => closeSidebar();

  const handleSettings = () => {
    closeSidebar();
    router.push('/settings');
  };

  const handleNav = (path: string) => {
    closeSidebar();
    router.push(path);
  };

  const handleProfile = () => {
    if (profile?.id != null) {
      closeSidebar();
      router.push(`/contact-detail/${profile.id}` as any);
    }
  };

  if (!hasBeenVisible.current && !visible) return null;

  return (
    <>
      <Animated.View
        style={[styles.overlay, { opacity: overlayOpacity }]}
        pointerEvents={visible ? 'auto' : 'none'}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
      </Animated.View>
      <Animated.View
        pointerEvents={visible ? 'auto' : 'none'}
        style={[
          styles.drawer,
          { width: SIDEBAR_WIDTH, paddingTop: insets.top + 16, transform: [{ translateX: slideAnim }] },
        ]}
      >
        <Pressable style={({ pressed }) => [styles.header, pressed && styles.headerPressed]} onPress={handleProfile}>
          <View style={styles.headerRow}>
            <View style={styles.avatarWrap}>
              {profile?.avatar ? (
                <Image source={{ uri: profile.avatar }} style={styles.avatar} />
              ) : (
                <Text style={styles.avatarPlaceholder}>
                  {(profile?.nickname || profile?.username || '?').slice(0, 1)}
                </Text>
              )}
            </View>
            <View style={styles.headerInfo}>
              <Text style={styles.name} numberOfLines={1}>
                {profile?.nickname || profile?.username || t('sidebar.profileNotLoaded')}
              </Text>
              {profile?.dept?.name ? (
                <Text style={styles.meta} numberOfLines={1}>
                  {profile.dept.name}
                </Text>
              ) : null}
              {profile?.posts?.length ? (
                <Text style={styles.meta} numberOfLines={1}>
                  {profile.posts.map((p) => p.name).join('、')}
                </Text>
              ) : null}
            </View>
          </View>
        </Pressable>
        <View style={styles.headerDivider} />
        <View style={styles.overviewSection}>
          {statsLoading && !stats ? (
            <ActivityIndicator color={SIDEBAR_TEXT_MUTED} style={{ marginVertical: rpx(40) }} />
          ) : (
            <>
              <OverviewRow
                icon="clipboard"
                label={t('sidebar.pendingApproval')}
                value={stats?.approvalCount ?? 0}
                onPress={() => handleNav('/approval')}
              />
              <OverviewRow
                icon="bell"
                label={t('sidebar.unreadNotify')}
                value={stats?.notifyCount ?? 0}
                onPress={() => handleNav('/notify')}
              />
              <OverviewRow
                icon="calendar"
                label={t('sidebar.todayMeeting')}
                value={stats?.meetingCount ?? 0}
                onPress={() => handleNav('/meeting')}
              />
              <OverviewRow
                icon="file-text-o"
                label={t('sidebar.unreadReport')}
                value={stats?.reportCount ?? 0}
                onPress={() => handleNav('/report')}
              />
              <OverviewRow
                icon="check-square-o"
                label={t('sidebar.todayAttendance')}
                textValue={
                  stats?.attendanceStatus === 'checked_in'
                    ? t('sidebar.checkedIn')
                    : stats?.attendanceStatus === 'not_checked_in'
                      ? t('sidebar.notCheckedIn')
                      : '—'
                }
                onPress={() => handleNav('/attendance')}
              />
            </>
          )}
        </View>
        <View style={styles.menuSpacer} />
        <View style={styles.menuDivider} />
        <View style={[styles.menu, { paddingBottom: insets.bottom + rpx(16) }]}>
          <Pressable
            style={({ pressed }) => [styles.menuItem, pressed && styles.menuItemPressed]}
            onPress={() => handleNav('/scan')}
          >
            <IconFA name="qrcode" size={22} color={SIDEBAR_TEXT_MUTED} style={styles.menuIcon} />
            <Text style={styles.menuLabel}>{t('scan.title')}</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.menuItem, pressed && styles.menuItemPressed]}
            onPress={handleSettings}
          >
            <IconFA name="cog" size={22} color={SIDEBAR_TEXT_MUTED} style={styles.menuIcon} />
            <Text style={styles.menuLabel}>{t('settings.title')}</Text>
          </Pressable>
        </View>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: SIDEBAR_OVERLAY,
    zIndex: 999,
  },
  drawer: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: SIDEBAR_BG,
    zIndex: 1000,
  },
  header: {
    paddingHorizontal: rpx(28),
    paddingBottom: rpx(20),
  },
  headerPressed: {
    opacity: 0.85,
  },
  headerDivider: {
    height: 1,
    backgroundColor: SIDEBAR_DIVIDER,
    marginHorizontal: rpx(28),
    marginBottom: rpx(4),
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  headerInfo: {
    flex: 1,
    marginLeft: rpx(20),
    justifyContent: 'center',
    minWidth: 0,
  },
  name: {
    fontSize: rpx(34),
    fontWeight: '600',
    color: SIDEBAR_TEXT,
    marginBottom: rpx(6),
  },
  meta: {
    fontSize: rpx(24),
    color: SIDEBAR_TEXT_MUTED,
    marginBottom: rpx(2),
  },
  avatarWrap: {
    width: rpx(100),
    height: rpx(100),
    borderRadius: rpx(8),
    backgroundColor: SIDEBAR_CARD,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatar: {
    width: rpx(100),
    height: rpx(100),
    borderRadius: rpx(8),
  },
  avatarPlaceholder: {
    fontSize: rpx(40),
    color: SIDEBAR_TEXT,
    fontWeight: '600',
  },
  menuSpacer: {
    flex: 1,
  },
  overviewSection: {
    marginTop: rpx(24),
    marginHorizontal: rpx(28),
  },
  overviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rpx(24),
    paddingHorizontal: rpx(8),
  },
  overviewIcon: {
    width: rpx(44),
    textAlign: 'center',
    marginRight: rpx(16),
  },
  overviewLabel: {
    flex: 1,
    fontSize: rpx(28),
    color: SIDEBAR_TEXT_MUTED,
  },
  overviewValue: {
    fontSize: rpx(28),
    fontWeight: '500',
    color: SIDEBAR_TEXT_MUTED,
  },
  menuDivider: {
    height: 1,
    backgroundColor: SIDEBAR_DIVIDER,
    marginHorizontal: rpx(28),
  },
  menu: {
    paddingHorizontal: rpx(28),
    paddingVertical: rpx(8),
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rpx(28),
    paddingHorizontal: rpx(8),
  },
  menuItemPressed: {
    opacity: 0.8,
  },
  menuIcon: {
    marginRight: rpx(20),
  },
  menuLabel: {
    fontSize: rpx(30),
    color: SIDEBAR_TEXT_MUTED,
  },
});
