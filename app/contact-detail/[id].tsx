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
import { useTranslation } from 'react-i18next';
import { Theme, rpx } from '@/constants/theme';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { IconFA } from '@/src/platform/IconFA';
import { isUnauthorizedError } from '@/src/services/api';
import { getUserId } from '@/src/store/auth';
import { getUser, type SystemUserVO } from '@/src/services/systemUser';
import { getSimpleDeptList, type DeptVO } from '@/src/services/dept';
import { getSimplePostList, type PostVO } from '@/src/services/post';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function ContactDetailScreen() {
  const { t } = useTranslation();
  const { id, fromRoomId, fromRoomType, fromRoomName } = useAppLocalSearchParams<{
    id: string;
    fromRoomId?: string;
    fromRoomType?: string;
    fromRoomName?: string;
  }>();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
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
          setPostName(names.join('、') || '');
        } else {
          setPostName('');
        }
      } catch (e) {
        if (isUnauthorizedError(e)) return;
        Alert.alert(t('common.tip'), e instanceof Error ? e.message : t('contacts.loadFailed'));
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const handleCall = async () => {
    if (!user?.mobile) {
      Alert.alert(t('common.tip'), t('contacts.noMobile'));
      return;
    }
    const url = `tel:${user.mobile}`;
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        // 模拟器或设备不支持拨号时，提示用户手动拨打
        Alert.alert(t('contacts.callTitle'), user.mobile, [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('contacts.copyNumber'), onPress: () => copyToClipboard(user.mobile!) },
        ]);
      }
    } catch {
      Alert.alert(t('contacts.callTitle'), t('contacts.cannotCall', { mobile: user.mobile }));
    }
  };

  const handleMessage = () => {
    if (!user) return;
    // 从聊天信息/聊天详情进入时，直接回到原聊天页，不建新房间
    if (fromRoomId) {
      router.push({
        pathname: '/im/room/[roomId]',
        params: {
          roomId: fromRoomId,
          roomType: fromRoomType || 'd',
          name: fromRoomName || user.nickname || user.username || '会话',
        },
      });
      return;
    }
    // 重要：仅打开聊天页，不创建 RC 房间；只有发送首条消息时才 createDm，后端也不会保留空房间。仅存草稿的会话在列表中显示（new:userId 虚拟项）
    router.push({
      pathname: '/im/room/new',
      params: {
        roomType: 'd',
        name: user.nickname || user.username || '会话',
        otherUserId: String(user.id),
      },
    });
  };

  /** 复制文本到剪贴板 */
  const copyToClipboard = async (text: string) => {
    try {
      const { setStringAsync } = await import('@/src/platform/clipboard');
      await setStringAsync(text);
    } catch {
      Alert.alert(t('contacts.number'), text);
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
          <Text style={styles.emptyText}>{t('contacts.contactNotFound')}</Text>
        </View>
      </>
    );
  }

  const isSelf = Number(id) === getUserId();

  return (
    <>
      <View style={styles.page}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          {/* ======== 头部：头像 + 姓名 + 职位 ======== */}
          <View style={[styles.header, { paddingTop: rpx(50) }]}>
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
            <Text style={styles.role}>{postName || t('common.employee')}</Text>
          </View>

          {/* ======== 联系方式卡片 ======== */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('contacts.cardContact')}</Text>
            <InfoRow iconName="phone" iconColor="#4A90D9" label={t('contacts.labelMobile')} value={user.mobile || t('contacts.notSet')} />
            <InfoRow iconName="envelope-o" iconColor="#4ECDC4" label={t('contacts.labelEmail')} value={user.email || t('contacts.notSet')} last />
          </View>

          {/* ======== 组织信息卡片 ======== */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('contacts.cardOrg')}</Text>
            <InfoRow iconName="building-o" iconColor="#7B68EE" label={t('contacts.labelDept')} value={deptName || t('contacts.unassigned')} />
            <InfoRow iconName="briefcase" iconColor="#F5A623" label={t('contacts.labelPost')} value={postName || t('common.employee')} />
            <InfoRow iconName="sort-numeric-asc" iconColor="#6C5CE7" label={t('contacts.labelEmployeeNo')} value={getEmployeeNo(user.id)} />
            <InfoRow iconName="calendar-o" iconColor="#26A69A" label={t('contacts.labelEntryTime')} value={formatDate(user.createTime)} last />
          </View>

          {/* ======== 账号信息卡片 ======== */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('contacts.cardOther')}</Text>
            <InfoRow iconName="user-o" iconColor="#5C6BC0" label={t('contacts.labelAccount')} value={user.username} />
            <InfoRow iconName="clock-o" iconColor="#4ECDC4" label={t('contacts.labelLoginDate')} value={formatDate(user.loginDate)} last />
          </View>
        </ScrollView>

        {/* ======== 底部操作栏（查看自己时不显示） ======== */}
        {!isSelf && (
          <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, rpx(16)) }]}>
            <Pressable style={styles.actionBtn} onPress={handleMessage}>
              <IconFA name="comment-o" size={rpx(40)} color="#4A90D9" style={styles.actionIconWrap} />
              <Text style={styles.actionLabel}>{t('contacts.sendMessage')}</Text>
            </Pressable>
            <View style={styles.actionDivider} />
            <Pressable style={styles.actionBtn} onPress={handleCall}>
              <IconFA name="phone" size={rpx(40)} color="#4ECDC4" style={styles.actionIconWrap} />
              <Text style={styles.actionLabel}>{t('contacts.call')}</Text>
            </Pressable>
          </View>
        )}
      </View>
    </>
  );
}

function InfoRow({
  iconName,
  iconColor,
  label,
  value,
  last,
  highlight,
  onPress,
}: {
  iconName: string;
  iconColor?: string;
  label: string;
  value: string;
  last?: boolean;
  highlight?: boolean;
  onPress?: () => void;
}) {
  const iconEl = (
    <IconFA name={iconName} size={rpx(36)} color={iconColor ?? Theme.textSecondary} style={styles.infoIcon} />
  );
  const content = (
    <View style={[styles.infoRow, !last && styles.infoRowBorder]}>
      {iconEl}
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
  infoIcon: { marginRight: rpx(16), width: rpx(36), textAlign: 'center' },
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
    paddingTop: rpx(16),
  },
  actionBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: rpx(12),
  },
  actionIconWrap: { marginBottom: rpx(4) },
  actionLabel: { fontSize: rpx(24), color: Theme.textPrimary },
  actionDivider: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: Theme.border,
    marginVertical: rpx(12),
  },
});
