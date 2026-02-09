/**
 * 人员详情页（参照企业微信风格）
 * - 顶部大头像 + 姓名 + 职位
 * - 信息卡片：手机、邮箱、部门、职位、工号、入职时间
 * - 底部操作栏：发消息、拨打电话
 */
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Pressable,
  Linking,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Theme, rpx } from '@/constants/theme';
import { isUnauthorizedError } from '@/src/services/api';
import { getUser, type SystemUserVO } from '@/src/services/systemUser';
import { getSimpleDeptList, type DeptVO } from '@/src/services/dept';
import { getSimplePostList, type PostVO } from '@/src/services/post';

export default function ContactDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [user, setUser] = useState<SystemUserVO | null>(null);
  const [deptName, setDeptName] = useState('');
  const [postName, setPostName] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        const [userData, depts, posts] = await Promise.all([
          getUser(Number(id)),
          getSimpleDeptList(),
          getSimplePostList(),
        ]);
        setUser(userData);
        // 部门名
        const dept = depts.find((d) => d.id === userData.deptId);
        setDeptName(dept?.name ?? '');
        // 岗位名
        if (userData.postIds && userData.postIds.length > 0) {
          const names = userData.postIds
            .map((pid) => posts.find((p) => p.id === pid)?.name)
            .filter(Boolean);
          setPostName(names.join('、') || '员工');
        } else {
          setPostName('员工');
        }
      } catch (e) {
        if (isUnauthorizedError(e)) return;
        Alert.alert('提示', e instanceof Error ? e.message : '加载失败');
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const handleCall = async () => {
    if (!user?.mobile) {
      Alert.alert('提示', '该用户未设置手机号');
      return;
    }
    const url = `tel:${user.mobile}`;
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        // 模拟器或设备不支持拨号时，提示用户手动拨打
        Alert.alert('拨打电话', user.mobile, [
          { text: '取消', style: 'cancel' },
          { text: '复制号码', onPress: () => copyToClipboard(user.mobile!) },
        ]);
      }
    } catch {
      Alert.alert('拨打电话', `无法拨打 ${user.mobile}，请手动拨打`);
    }
  };

  const handleMessage = async () => {
    if (!user?.mobile) {
      Alert.alert('提示', '该用户未设置手机号');
      return;
    }
    const url = `sms:${user.mobile}`;
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert('提示', `当前设备不支持发送短信，号码：${user.mobile}`);
      }
    } catch {
      Alert.alert('提示', `无法发送短信到 ${user.mobile}`);
    }
  };

  /** 复制文本到剪贴板 */
  const copyToClipboard = async (text: string) => {
    try {
      const Clipboard = require('expo-clipboard');
      await Clipboard.setStringAsync(text);
      Alert.alert('提示', '已复制到剪贴板');
    } catch {
      Alert.alert('号码', text);
    }
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '—';
    try {
      const d = new Date(dateStr);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    } catch {
      return dateStr;
    }
  };

  // 生成工号：用 id 补零
  const getEmployeeNo = (uid?: number) => {
    if (!uid) return '—';
    return String(uid).padStart(6, '0');
  };

  if (loading) {
    return (
      <>
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={Theme.primary} />
        </View>
      </>
    );
  }

  if (!user) {
    return (
      <>
        <View style={styles.loadingWrap}>
          <Text style={styles.emptyText}>未找到该人员</Text>
        </View>
      </>
    );
  }

  return (
    <>
      <View style={styles.page}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          {/* ======== 头部：头像 + 姓名 + 职位 ======== */}
          <View style={styles.header}>
            {user.avatar ? (
              <Image source={{ uri: user.avatar }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarPlaceholder]}>
                <Text style={styles.avatarText}>
                  {(user.nickname || user.username || '?')[0]}
                </Text>
              </View>
            )}
            <Text style={styles.name}>{user.nickname || user.username}</Text>
            <Text style={styles.role}>{postName}</Text>
          </View>

          {/* ======== 联系方式卡片 ======== */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>联系方式</Text>
            <InfoRow
              icon="📱"
              label="手机"
              value={user.mobile || '未设置'}
              highlight={!!user.mobile}
              onPress={user.mobile ? handleCall : undefined}
            />
            <InfoRow
              icon="📧"
              label="邮箱"
              value={user.email || '未设置'}
              last
            />
          </View>

          {/* ======== 组织信息卡片 ======== */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>组织信息</Text>
            <InfoRow icon="🏢" label="部门" value={deptName || '未分配'} />
            <InfoRow icon="💼" label="职位" value={postName} />
            <InfoRow icon="🔢" label="工号" value={getEmployeeNo(user.id)} />
            <InfoRow icon="📅" label="入职时间" value={formatDate(user.createTime)} last />
          </View>

          {/* ======== 账号信息卡片 ======== */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>其他信息</Text>
            <InfoRow icon="👤" label="账号" value={user.username} />
            <InfoRow
              icon="⏱"
              label="最近登录"
              value={formatDate(user.loginDate)}
              last
            />
          </View>
        </ScrollView>

        {/* ======== 底部操作栏 ======== */}
        <View style={styles.bottomBar}>
          <Pressable style={styles.actionBtn} onPress={handleMessage}>
            <Text style={styles.actionIcon}>💬</Text>
            <Text style={styles.actionLabel}>发消息</Text>
          </Pressable>
          <View style={styles.actionDivider} />
          <Pressable style={styles.actionBtn} onPress={handleCall}>
            <Text style={styles.actionIcon}>📞</Text>
            <Text style={styles.actionLabel}>拨打电话</Text>
          </Pressable>
        </View>
      </View>
    </>
  );
}

function InfoRow({
  icon,
  label,
  value,
  last,
  highlight,
  onPress,
}: {
  icon: string;
  label: string;
  value: string;
  last?: boolean;
  highlight?: boolean;
  onPress?: () => void;
}) {
  const content = (
    <View style={[styles.infoRow, !last && styles.infoRowBorder]}>
      <Text style={styles.infoIcon}>{icon}</Text>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text
        style={[styles.infoValue, highlight && styles.infoValueHighlight]}
        numberOfLines={1}
      >
        {value}
      </Text>
      {onPress && <Text style={styles.infoArrow}>›</Text>}
    </View>
  );

  if (onPress) {
    return <Pressable onPress={onPress}>{content}</Pressable>;
  }
  return content;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Theme.bgPage },
  scroll: { flex: 1 },
  content: { paddingBottom: rpx(40) },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: rpx(200) },
  emptyText: { fontSize: rpx(28), color: Theme.textSecondary },

  /* 头部 */
  header: {
    backgroundColor: Theme.bgWhite,
    alignItems: 'center',
    paddingTop: rpx(50),
    paddingBottom: rpx(40),
  },
  avatar: {
    width: rpx(160),
    height: rpx(160),
    borderRadius: rpx(80),
    marginBottom: rpx(20),
  },
  avatarPlaceholder: {
    backgroundColor: Theme.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: rpx(64), color: '#fff', fontWeight: '600' },
  name: {
    fontSize: rpx(38),
    fontWeight: '700',
    color: Theme.textPrimary,
    marginBottom: rpx(6),
  },
  role: { fontSize: rpx(26), color: Theme.textSecondary },

  /* 信息卡片 */
  card: {
    backgroundColor: Theme.bgWhite,
    marginTop: rpx(20),
    marginHorizontal: rpx(24),
    borderRadius: rpx(16),
    paddingHorizontal: rpx(28),
    paddingTop: rpx(8),
    paddingBottom: rpx(4),
  },
  cardTitle: {
    fontSize: rpx(24),
    color: Theme.textSecondary,
    paddingVertical: rpx(16),
    fontWeight: '500',
  },

  /* 信息行 */
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rpx(26),
  },
  infoRowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  infoIcon: { fontSize: rpx(28), marginRight: rpx(12), width: rpx(36) },
  infoLabel: { fontSize: rpx(28), color: Theme.textSecondary, width: rpx(120) },
  infoValue: {
    flex: 1,
    fontSize: rpx(28),
    color: Theme.textPrimary,
    textAlign: 'right',
  },
  infoValueHighlight: { color: Theme.primaryBlue },
  infoArrow: { fontSize: rpx(32), color: Theme.textSecondary, marginLeft: rpx(8) },

  /* 底部操作栏 */
  bottomBar: {
    flexDirection: 'row',
    backgroundColor: Theme.bgWhite,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Theme.border,
    paddingBottom: rpx(30), // safe area
    paddingTop: rpx(16),
  },
  actionBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: rpx(12),
  },
  actionIcon: { fontSize: rpx(40), marginBottom: rpx(4) },
  actionLabel: { fontSize: rpx(24), color: Theme.textPrimary },
  actionDivider: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: Theme.border,
    marginVertical: rpx(12),
  },
});
