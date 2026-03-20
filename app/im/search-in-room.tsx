/**
 * 查找聊天内容 — 在指定群聊/会话中按关键词搜索历史消息（参照微信）
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconIon } from '@/src/platform/IconIon';
import { resolveAutoFocus } from '@/src/platform/useAutoFocus';
import { Theme, rpx } from '@/constants/theme';
import { getRoomHistory, type RcMessage } from '@/src/services/im/rocketChat';

function formatTime(ts?: string): string {
  if (!ts) return '';
  try {
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return ts;
    const now = new Date();
    const hh = d.getHours();
    const mm = d.getMinutes();
    const timeStr = (hh < 10 ? '0' + hh : hh) + ':' + (mm < 10 ? '0' + mm : mm);
    const isToday = d.getDate() === now.getDate() && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    if (isToday) return timeStr;
    const mo = d.getMonth() + 1;
    const da = d.getDate();
    return (mo < 10 ? '0' + mo : mo) + '-' + (da < 10 ? '0' + da : da) + ' ' + timeStr;
  } catch {
    return ts;
  }
}

export default function SearchInRoomScreen() {
  const { t } = useTranslation();
  const { roomId, roomType = 'p', name } = useAppLocalSearchParams<{ roomId: string; roomType?: string; name?: string }>();
  const displayName = name ?? t('im.defaultGroupName');
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const [keyword, setKeyword] = useState('');
  const [messages, setMessages] = useState<RcMessage[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!roomId || !roomType) return;
    let cancelled = false;
    setLoading(true);
    getRoomHistory(roomId, roomType, 200)
      .then((list) => {
        if (!cancelled) setMessages(list ?? []);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [roomId, roomType]);

  const filtered = useCallback(() => {
    const k = keyword.trim().toLowerCase();
    if (!k) return messages;
    return messages.filter((m) => (m.msg || '').toLowerCase().includes(k));
  }, [keyword, messages]);

  const list = filtered();
  const { width } = useWindowDimensions();

  if (!roomId) {
    return (
      <View style={styles.page}>
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <IconIon name="chevron-back" size={26} color="#000" />
          </Pressable>
          <Text style={styles.headerTitle}>{t('im.searchInRoomTitle')}</Text>
        </View>
        <Text style={styles.errorText}>{t('im.missingRoomInfoSearch')}</Text>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <IconIon name="chevron-back" size={26} color="#000" />
        </Pressable>
        <View style={styles.searchInputWrap}>
          <IconIon name="search" size={18} color="#999" style={styles.searchIcon} />
          <SafeTextInput
            style={styles.searchInput}
            placeholder={t('search.placeholder')}
            placeholderTextColor="#999"
            value={keyword}
            onChangeText={setKeyword}
            autoFocus={resolveAutoFocus(true)}
          />
        </View>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Theme.primaryBlue} />
        </View>
      ) : (
        <FlatList
          data={list}
          keyExtractor={(item) => item._id}
          contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 24 }]}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyText}>{keyword.trim() ? t('im.noMessagesFound') : t('im.inputKeywordSearch')}</Text>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              style={styles.messageRow}
              onPress={() => router.back()}
            >
              <Text style={styles.messageText} numberOfLines={2}>{item.msg || t('im.emptyMsg')}</Text>
              <Text style={styles.messageTime}>{formatTime(item.ts)}</Text>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f5f5f5' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 10,
    paddingHorizontal: 8,
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e0e0e0',
  },
  backBtn: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  searchInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
    marginLeft: 4,
    paddingHorizontal: 12,
    height: 36,
  },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, fontSize: 16, color: '#000', padding: 0 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { fontSize: 14, color: Theme.textSecondary, textAlign: 'center', marginTop: 24 },
  listContent: { paddingTop: 8 },
  messageRow: {
    backgroundColor: '#fff',
    paddingVertical: rpx(24),
    paddingHorizontal: rpx(24),
    marginHorizontal: rpx(24),
    marginBottom: 8,
    borderRadius: 8,
  },
  messageText: { fontSize: rpx(28), color: '#333', marginBottom: 4 },
  messageTime: { fontSize: rpx(24), color: '#999' },
  headerTitle: { fontSize: 17, fontWeight: '600', color: '#333' },
  emptyWrap: { padding: 48, alignItems: 'center' },
  emptyText: { fontSize: rpx(28), color: Theme.textPlaceholder },
});
