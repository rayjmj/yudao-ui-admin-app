/**
 * 左侧滑出菜单（参考企业微信）：头像、个人信息、权限管理、退出登录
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
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Theme, rpx } from '@/constants/theme';
import { isUnauthorizedError } from '@/src/services/api';
import { clearAuth, isLoggedIn } from '@/src/store/auth';
import { getUserProfile, type UserProfile } from '@/src/services/user';
import { useSidebar } from '@/src/contexts/SidebarContext';

const SIDEBAR_WIDTH = Math.min(Dimensions.get('window').width * 0.78, 320);

const MENU_ITEMS = [
  { key: 'profile', label: '个人信息', icon: '👤' },
  { key: 'permission', label: '权限管理', icon: '🔐' },
] as const;

export default function Sidebar() {
  const router = useRouter();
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

  const handleMenu = (key: string) => {
    closeSidebar();
    if (key === 'profile') {
      router.push('/(tabs)/me');
    } else if (key === 'permission') {
      router.push('/(tabs)/me');
    }
  };

  const handleLogout = () => {
    closeSidebar();
    Alert.alert('确认退出', '确定要退出登录吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '退出',
        style: 'destructive',
        onPress: async () => {
          // clearAuth() 触发 subscribeAuth → tabs 布局自动 Redirect 到登录页
          await clearAuth();
        },
      },
    ]);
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
      <Animated.View style={[styles.drawer, { width: SIDEBAR_WIDTH, transform: [{ translateX: slideAnim }] }]}>
        <View style={styles.header}>
          {loading ? (
            <View style={styles.avatarWrap}>
              <ActivityIndicator color="#fff" size="small" />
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
          {loading ? (
            <Text style={styles.name}>加载中...</Text>
          ) : (
            <>
              <Text style={styles.name} numberOfLines={1}>
                {profile?.nickname || profile?.username || '未获取'}
              </Text>
              <Text style={styles.meta} numberOfLines={1}>
                {profile?.username ? `@${profile.username}` : ''}
                {profile?.dept?.name ? ` · ${profile.dept.name}` : ''}
              </Text>
              {profile?.roles?.length ? (
                <Text style={styles.meta} numberOfLines={1}>
                  {profile.roles.map((r) => r.name).join('、')}
                </Text>
              ) : null}
            </>
          )}
        </View>
        <View style={styles.menu}>
          {MENU_ITEMS.map((item) => (
            <Pressable
              key={item.key}
              style={styles.menuItem}
              onPress={() => handleMenu(item.key)}
            >
              <Text style={styles.menuIcon}>{item.icon}</Text>
              <Text style={styles.menuLabel}>{item.label}</Text>
            </Pressable>
          ))}
          <Pressable style={[styles.menuItem, styles.menuItemLogout]} onPress={handleLogout}>
            <Text style={styles.menuIcon}>🚪</Text>
            <Text style={styles.menuLabelLogout}>退出登录</Text>
          </Pressable>
        </View>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.4)',
    zIndex: 999,
  },
  drawer: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: Theme.bgWhite,
    zIndex: 1000,
    paddingTop: 56,
  },
  header: {
    paddingHorizontal: rpx(32),
    paddingBottom: rpx(24),
    borderBottomWidth: 1,
    borderBottomColor: Theme.border,
  },
  avatarWrap: {
    width: rpx(120),
    height: rpx(120),
    borderRadius: rpx(60),
    backgroundColor: Theme.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: rpx(16),
  },
  avatar: {
    width: rpx(120),
    height: rpx(120),
    borderRadius: rpx(60),
  },
  avatarPlaceholder: {
    fontSize: rpx(48),
    color: '#fff',
    fontWeight: '600',
  },
  name: {
    fontSize: rpx(32),
    fontWeight: '600',
    color: Theme.textPrimary,
    marginBottom: rpx(4),
  },
  meta: {
    fontSize: rpx(24),
    color: Theme.textSecondary,
    marginBottom: rpx(2),
  },
  menu: {
    paddingVertical: rpx(16),
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rpx(24),
    paddingHorizontal: rpx(32),
  },
  menuIcon: {
    fontSize: rpx(36),
    marginRight: rpx(16),
  },
  menuLabel: {
    fontSize: rpx(28),
    color: Theme.textPrimary,
  },
  menuItemLogout: {
    marginTop: rpx(8),
  },
  menuLabelLogout: {
    fontSize: rpx(28),
    color: Theme.textSecondary,
  },
});
