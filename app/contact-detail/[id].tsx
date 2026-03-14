/**
 * 人员详情页（参照企业微信风格）
 * - 顶部大头像 + 姓名 + 职位
 * - 信息卡片：手机、邮箱、部门、职位、工号、入职时间
 * - 底部操作栏：发消息、拨打电话
 */
import React from 'react';
import { View, Text, Image, ScrollView, ActivityIndicator, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { rpx } from '@/constants/theme';
import { Theme } from '@/constants/theme';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconFA } from '@/src/platform/IconFA';
import { ContactDetailInfoRow } from '@/src/components/contacts/ContactDetailInfoRow';
import { contactDetailStyles as styles } from '@/src/features/contacts/contactDetailStyles';
import { useContactDetail } from '@/src/hooks/contacts/useContactDetail';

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
  const {
    user,
    deptName,
    postName,
    loading,
    isSelf,
    handleCall,
    handleMessage,
    formatDate,
    getEmployeeNo,
  } = useContactDetail(id);

  if (loading) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator size="large" color={Theme.primary} />
      </View>
    );
  }

  if (!user) {
    return (
      <View style={styles.loadingWrap}>
        <Text style={styles.emptyText}>{t('contacts.contactNotFound')}</Text>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <View style={[styles.header, { paddingTop: rpx(50) }]}>
          {user.avatar ? (
            <Image source={{ uri: user.avatar }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarPlaceholder]}>
              <Text style={styles.avatarText}>{(user.nickname || user.username || '?')[0]}</Text>
            </View>
          )}
          <Text style={styles.name}>{user.nickname || user.username}</Text>
          <Text style={styles.role}>{postName || t('common.employee')}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('contacts.cardContact')}</Text>
          <ContactDetailInfoRow iconName="phone" iconColor="#4A90D9" label={t('contacts.labelMobile')} value={user.mobile || t('contacts.notSet')} />
          <ContactDetailInfoRow iconName="envelope-o" iconColor="#4ECDC4" label={t('contacts.labelEmail')} value={user.email || t('contacts.notSet')} last />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('contacts.cardOrg')}</Text>
          <ContactDetailInfoRow iconName="building-o" iconColor="#7B68EE" label={t('contacts.labelDept')} value={deptName || t('contacts.unassigned')} />
          <ContactDetailInfoRow iconName="briefcase" iconColor="#F5A623" label={t('contacts.labelPost')} value={postName || t('common.employee')} />
          <ContactDetailInfoRow iconName="sort-numeric-asc" iconColor="#6C5CE7" label={t('contacts.labelEmployeeNo')} value={getEmployeeNo(user.id)} />
          <ContactDetailInfoRow iconName="calendar-o" iconColor="#26A69A" label={t('contacts.labelEntryTime')} value={formatDate(user.createTime)} last />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('contacts.cardOther')}</Text>
          <ContactDetailInfoRow iconName="user-o" iconColor="#5C6BC0" label={t('contacts.labelAccount')} value={user.username} />
          <ContactDetailInfoRow iconName="clock-o" iconColor="#4ECDC4" label={t('contacts.labelLoginDate')} value={formatDate(user.loginDate)} last />
        </View>
      </ScrollView>

      {!isSelf && (
        <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, rpx(16)) }]}>
          <Pressable style={styles.actionBtn} onPress={() => handleMessage(router.push, fromRoomId, fromRoomType, fromRoomName)}>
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
  );
}
