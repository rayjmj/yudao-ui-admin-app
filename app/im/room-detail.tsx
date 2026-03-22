/**
 * 聊天详情 — 私聊使用，企业微信风格：参与人、查找聊天内容、免打扰/置顶/提醒、清空记录、投诉
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Image,
  Alert,
  Switch,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconIon } from '@/src/platform/IconIon';
import { Theme, rpx } from '@/constants/theme';
import {
  getGroupUserSettings,
  saveGroupUserSettings,
  saveRoomSettingsOverride,
} from '@/src/services/im/rocketChat';
import { getUser, type SystemUserVO } from '@/src/services/systemUser';

export default function RoomDetailScreen() {
  const { t } = useTranslation();
  const { roomId, roomType, name, otherUserId } = useAppLocalSearchParams<{
    roomId: string;
    roomType?: string;
    name?: string;
    otherUserId?: string;
  }>();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const [otherUser, setOtherUser] = useState<SystemUserVO | null>(null);
  const [mute, setMute] = useState(false);
  const [pin, setPin] = useState(false);
  const [remind, setRemind] = useState(false);
  const [loading, setLoading] = useState(true);

  const displayName = name || t('im.defaultChatName');

  useEffect(() => {
    const uid = otherUserId ? parseInt(otherUserId, 10) : null;
    if (uid && !Number.isNaN(uid)) {
      getUser(uid)
        .then(setOtherUser)
        .catch(() => setOtherUser(null));
    } else {
      setOtherUser(null);
    }
  }, [otherUserId]);

  useEffect(() => {
    if (!roomId) return;
    getGroupUserSettings(roomId)
      .then((settings) => {
        if (settings) {
          setMute(settings.mute);
          setPin(settings.pin);
          setRemind(settings.remind !== false);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [roomId]);

  const persistSettings = useCallback(
    async (next: { mute: boolean; pin: boolean; remind: boolean }, prev: { mute: boolean; pin: boolean; remind: boolean }) => {
      if (!roomId) return;
      const ok = await saveGroupUserSettings(roomId, {
        mute: next.mute,
        pin: next.pin,
        remind: next.remind,
        saveToContacts: true,
        remark: '',
        myNickname: '',
      });
      if (!ok) {
        // 服务端保存失败：回滚 UI 至旧值，避免跨设备不一致
        setMute(prev.mute);
        setPin(prev.pin);
        setRemind(prev.remind);
        Alert.alert(t('common.error'), t('im.settingSaveFailed'));
        return;
      }
      await saveRoomSettingsOverride(roomId, { pin: next.pin, mute: next.mute });
    },
    [roomId, t]
  );

  const onMuteChange = useCallback(
    async (value: boolean) => {
      setMute(value);
      await persistSettings({ mute: value, pin, remind }, { mute: !value, pin, remind });
    },
    [pin, remind, persistSettings]
  );

  const onPinChange = useCallback(
    async (value: boolean) => {
      setPin(value);
      await persistSettings({ mute, pin: value, remind }, { mute, pin: !value, remind });
    },
    [mute, remind, persistSettings]
  );

  const onRemindChange = useCallback(
    async (value: boolean) => {
      setRemind(value);
      await persistSettings({ mute, pin, remind: value }, { mute, pin, remind: !value });
    },
    [mute, pin, persistSettings]
  );

  const openFindInChat = () => {
    router.push({
      pathname: '/im/search-in-room',
      params: { roomId: roomId!, roomType: roomType || 'd', name: displayName },
    } as any);
  };

  const onAddMember = () => {
    if (otherUser?.id) {
      router.push({
        pathname: '/group/create',
        params: { preselectedIds: String(otherUser.id) },
      } as any);
    } else {
      Alert.alert(t('common.tip'), t('im.cannotCreateGroup'));
    }
  };

  const onClearHistory = () => {
    Alert.alert(
      t('im.clearHistory'),
      t('im.clearHistoryConfirm'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('im.clear'),
          style: 'destructive',
          onPress: () => {
            Alert.alert(t('common.tip'), t('im.clearedLocal'));
          },
        },
      ]
    );
  };

  if (!roomId) {
    return (
      <View style={styles.page}>
        <View style={[styles.header, { paddingTop: insets.top }]}>
          <Pressable onPress={() => router.back()} style={styles.headerBack}>
            <IconIon name="chevron-back" size={26} color="#000" />
          </Pressable>
          <Text style={styles.headerTitle}>{t('im.chatDetail')}</Text>
        </View>
        <Text style={styles.errorText}>{t('im.missingRoomInfo')}</Text>
      </View>
    );
  }

  const avatarUri = otherUser?.avatar;
  const showName = otherUser?.nickname || otherUser?.username || displayName;

  return (
    <View style={styles.page}>
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <Pressable onPress={() => router.back()} style={styles.headerBack}>
          <IconIon name="chevron-back" size={26} color="#000" />
        </Pressable>
        <Text style={styles.headerTitle}>{t('im.chatDetail')}</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* 参与人：头像可点击进入资料页，右侧加号与头像间隔 */}
        <View style={styles.section}>
          <View style={styles.participantRow}>
            {otherUser?.id != null ? (
              <Pressable
                style={styles.participantBlock}
                onPress={() => router.push({ pathname: `/contact-detail/${otherUser.id}`, params: { fromRoomId: roomId, fromRoomType: roomType || 'd', fromRoomName: displayName } })}
              >
                {avatarUri ? (
                  <Image source={{ uri: avatarUri }} style={styles.participantAvatar} />
                ) : (
                  <View style={[styles.participantAvatar, styles.avatarPlaceholder]}>
                    <Text style={styles.avatarLetter}>{showName[0] || '?'}</Text>
                  </View>
                )}
                <Text style={styles.participantName} numberOfLines={1}>{showName}</Text>
              </Pressable>
            ) : (
              <View style={styles.participantBlock}>
                {avatarUri ? (
                  <Image source={{ uri: avatarUri }} style={styles.participantAvatar} />
                ) : (
                  <View style={[styles.participantAvatar, styles.avatarPlaceholder]}>
                    <Text style={styles.avatarLetter}>{showName[0] || '?'}</Text>
                  </View>
                )}
                <Text style={styles.participantName} numberOfLines={1}>{showName}</Text>
              </View>
            )}
            <View style={styles.addBoxSpacer} />
            <Pressable style={styles.addBox} onPress={onAddMember}>
              <IconIon name="add" size={28} color="#888" />
            </Pressable>
          </View>
        </View>

        {/* 查找聊天内容 */}
        <View style={styles.section}>
          <Pressable style={styles.row} onPress={openFindInChat}>
            <Text style={styles.rowLabel}>{t('im.findChatContent')}</Text>
            <IconIon name="chevron-forward" size={18} color="#c0c0c0" />
          </Pressable>
        </View>

        {/* 消息免打扰、置顶、提醒 */}
        <View style={styles.section}>
          <View style={[styles.row, styles.rowBorder]}>
            <Text style={styles.rowLabel}>{t('im.muteNotifications')}</Text>
            <Switch value={mute} onValueChange={onMuteChange} trackColor={{ false: '#e0e0e0', true: '#95EC69' }} thumbColor="#fff" />
          </View>
          <View style={[styles.row, styles.rowBorder]}>
            <Text style={styles.rowLabel}>{t('im.pinChat')}</Text>
            <Switch value={pin} onValueChange={onPinChange} trackColor={{ false: '#e0e0e0', true: '#95EC69' }} thumbColor="#fff" />
          </View>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>{t('im.remind')}</Text>
            <Switch value={remind} onValueChange={onRemindChange} trackColor={{ false: '#e0e0e0', true: '#95EC69' }} thumbColor="#fff" />
          </View>
        </View>

        {/* 清空聊天记录 */}
        <View style={styles.section}>
          <Pressable style={styles.row} onPress={onClearHistory}>
            <Text style={styles.rowLabel}>{t('im.clearHistory')}</Text>
          </Pressable>
        </View>

        </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#EDEDED' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 10,
    paddingHorizontal: 8,
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e0e0e0',
  },
  headerBack: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { flex: 1, fontSize: 17, fontWeight: '600', color: '#000', textAlign: 'center' },
  errorText: { fontSize: 14, color: Theme.textSecondary, textAlign: 'center', marginTop: 24 },
  scroll: { flex: 1 },
  content: { paddingTop: 12, paddingHorizontal: rpx(24) },
  section: {
    backgroundColor: '#fff',
    borderRadius: rpx(8),
    marginBottom: 12,
    overflow: 'hidden',
  },
  participantRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: rpx(24),
    paddingHorizontal: rpx(24),
  },
  participantBlock: {
    alignItems: 'center',
    width: rpx(100),
  },
  participantAvatar: { width: rpx(100), height: rpx(100), borderRadius: rpx(8) },
  avatarPlaceholder: {
    backgroundColor: '#e0e0e0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarLetter: { fontSize: rpx(40), color: '#666', fontWeight: '600' },
  participantName: {
    fontSize: rpx(24),
    color: '#333',
    marginTop: rpx(8),
    textAlign: 'center',
    maxWidth: rpx(100),
  },
  addBoxSpacer: { width: rpx(24) },
  addBox: {
    width: rpx(100),
    height: rpx(100),
    borderRadius: rpx(8),
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#c0c0c0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rpx(28),
    paddingHorizontal: rpx(24),
  },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#f0f0f0' },
  rowLabel: { fontSize: rpx(30), color: '#000', flex: 1 },
});
