/**
 * 左侧滑出菜单（企业微信风格）：深蓝背景、头像与用户信息、当前部门、菜单项
 */
import React, { useEffect, useState } from 'react';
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
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { rpx } from '@/constants/theme';
import { isUnauthorizedError } from '@/src/services/api';
import { getUserProfile, type UserProfile } from '@/src/services/user';
import { useSidebar } from '@/src/contexts/SidebarContext';

const SIDEBAR_WIDTH = Math.min(Dimensions.get('window').width * 0.78, 320);

/** 企业微信侧栏深蓝 */
const SIDEBAR_BG = '#1b2d4a';
const SIDEBAR_HEADER_CARD = 'rgba(255,255,255,0.12)';
const SIDEBAR_TEXT_WHITE = '#fff';
const SIDEBAR_TEXT_MUTED = 'rgba(255,255,255,0.7)';

export default function Sidebar() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { visible, closeSidebar } = useSidebar();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [slideAnim] = useState(() => new Animated.Value(-SIDEBAR_WIDTH));
  const [overlayOpacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (visible) {
      setLoading(true);
      getUserProfile()
        .then(setProfile)
        .catch((e) => {
          // 401 时 api 层已自动 clearAuth()，tabs 布局会自动 Redirect 到登录页
          if (isUnauthorizedError(e)) {
            closeSidebar();
            return;
          }
          setProfile(null);
        })
        .finally(() => setLoading(false));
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

  if (!visible) return null;

  return (
    <>
      <Animated.View
        style={[styles.overlay, { opacity: overlayOpacity }]}
        pointerEvents="box-none"
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
      </Animated.View>
      <Animated.View
        style={[
          styles.drawer,
          { width: SIDEBAR_WIDTH, paddingTop: insets.top + 16, transform: [{ translateX: slideAnim }] },
        ]}
      >
        <View style={styles.header}>
          <View style={styles.headerRow}>
            {loading ? (
              <View style={styles.avatarWrap}>
                <ActivityIndicator color={SIDEBAR_TEXT_WHITE} size="small" />
              </View>
            ) : (
              <View style={styles.avatarWrap}>
                {profile?.avatar ? (
                  <Image source={{ uri: profile.avatar }} style={styles.avatar} />
                ) : (
                  <Text style={styles.avatarPlaceholder}>
                    {(profile?.nickname || profile?.username || '?').slice(0, 1)}
                  </Text>
                )}
              </View>
            )}
            <View style={styles.headerInfo}>
              {loading ? (
                <Text style={styles.name}>加载中...</Text>
              ) : (
                <>
                  <Text style={styles.name} numberOfLines={1}>
                    {profile?.nickname || profile?.username || '未获取'}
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
                </>
              )}
            </View>
          </View>
        </View>
        <View style={styles.headerDivider} />
        {!loading && (profile?.dept?.name != null) && (
          <View style={styles.companyRow}>
            <Text style={styles.companyName} numberOfLines={1}>
              {profile.dept.name}
            </Text>
            <FontAwesome name="check-circle" size={rpx(32)} color={SIDEBAR_TEXT_WHITE} style={styles.verifiedIcon} />
          </View>
        )}
        <View style={styles.menuSpacer} />
        <View style={styles.menuDivider} />
        <View style={[styles.menu, { paddingBottom: insets.bottom + rpx(16) }]}>
          <Pressable
            style={({ pressed }) => [styles.menuItem, pressed && styles.menuItemPressed]}
            onPress={handleSettings}
          >
            <FontAwesome name="cog" size={22} color={SIDEBAR_TEXT_MUTED} style={styles.menuIcon} />
            <Text style={styles.menuLabelMuted}>设置</Text>
          </Pressable>
        </View>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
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
  headerDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.5)',
    marginHorizontal: rpx(28),
    marginBottom: rpx(20),
  },
  companyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: rpx(28),
    paddingHorizontal: rpx(20),
    paddingVertical: rpx(16),
    borderRadius: rpx(8),
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  companyName: {
    flex: 1,
    fontSize: rpx(28),
    color: SIDEBAR_TEXT_WHITE,
  },
  verifiedIcon: {
    marginLeft: rpx(8),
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
    color: SIDEBAR_TEXT_WHITE,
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
    backgroundColor: SIDEBAR_HEADER_CARD,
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
    color: SIDEBAR_TEXT_WHITE,
    fontWeight: '600',
  },
  menuSpacer: {
    flex: 1,
  },
  menuDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.5)',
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
  menuLabelMuted: {
    fontSize: rpx(30),
    color: SIDEBAR_TEXT_MUTED,
  },
});
