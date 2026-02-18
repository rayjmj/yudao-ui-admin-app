/**
 * 消息转发页 — 参考新建群聊风格：选择成员 → 完成 → 显示消息输入框 → 发送
 */
import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  ActivityIndicator,
  Alert,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Image,
  Modal,
  Keyboard,
  useWindowDimensions,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Ionicons } from '@expo/vector-icons';
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from 'expo-speech-recognition';
import { Theme, rpx } from '@/constants/theme';
import { getSimpleUserList, type SystemUserVO } from '@/src/services/systemUser';
import { getSimplePostList } from '@/src/services/post';
import { createDm, sendMessage } from '@/src/services/im/rocketChat';
import { getUserId } from '@/src/store/auth';
import { isUnauthorizedError } from '@/src/services/api';
import { consumePendingForwardPayload, type ForwardPayload } from '@/src/utils/imForwardPayload';

async function loadPostsMap(): Promise<Map<number | string, string>> {
  try {
    const list = await getSimplePostList();
    const map = new Map<number | string, string>();
    list.forEach((p) => {
      if (p.id != null) {
        map.set(p.id, p.name);
        map.set(String(p.id), p.name);
      }
    });
    return map;
  } catch {
    return new Map();
  }
}

function getPostName(postMap: Map<number | string, string>, postIds?: number[] | string[]): string {
  if (!postIds || postIds.length === 0) return '员工';
  const first = postIds[0];
  return postMap.get(first) ?? postMap.get(Number(first)) ?? postMap.get(String(first)) ?? '员工';
}

/** 常用表情，点击插入到输入框 */
const EMOJI_LIST = [
  '😀', '😃', '😄', '😁', '😅', '😂', '🤣', '😊', '😇', '🙂', '😉', '😍', '🥰', '😘', '😗', '😋', '😛', '😜', '🤪', '😝',
  '🤑', '🤗', '🤭', '🤫', '🤔', '🤐', '🤨', '😐', '😑', '😶', '🙄', '😏', '😣', '😥', '😮', '🤐', '😯', '😪', '😫', '😴',
  '👍', '👎', '👌', '✌️', '🤞', '🤟', '🤘', '🤙', '👈', '👉', '👆', '👇', '☝️', '🙌', '👏', '🙏', '💪', '❤️', '🧡', '💛',
  '💚', '💙', '💜', '🖤', '💔', '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟', '☮️', '✝️', '☪️', '🕉️', '☸️', '✡️',
  '🎉', '🎊', '🎈', '🎁', '🏆', '🥇', '🥈', '🥉', '⚽', '🏀', '🏈', '⚾', '🎾', '🎱', '🎳', '🎯', '🀄', '🎮', '👾', '🕹️',
  '📱', '📲', '💻', '⌨️', '🖥️', '🖨️', '🖱️', '💽', '💾', '💿', '📀', '🎵', '🎶', '🎼', '🎤', '🎧', '📻', '🎷', '🎸', '🎹',
];

export default function ForwardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  // 发送按钮宽度 = 当前占比的 1/6（当前约占 contentWidth - 44 - 12）
  const contentWidth = windowWidth - 32;
  const sendBtnWidth = Math.max(50, Math.round((contentWidth - 44 - 12) / 6));
  const [payload, setPayload] = useState<ForwardPayload | null>(null);
  const [users, setUsers] = useState<SystemUserVO[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState<'select' | 'input'>('select');
  const [extraText, setExtraText] = useState('');
  const [sending, setSending] = useState(false);
  const [postMap, setPostMap] = useState<Map<number | string, string>>(new Map());
  const [showEmojiPanel, setShowEmojiPanel] = useState(false);
  const [isSpeechRecognizing, setIsSpeechRecognizing] = useState(false);
  const speechResultRef = useRef<string>('');
  const extraInputRef = useRef<TextInput>(null);

  // 语音转文字：result 累积识别结果，end 时追加到输入框
  useSpeechRecognitionEvent('result', (event: { results?: Array<{ transcript?: string }> }) => {
    const transcript = event.results?.[0]?.transcript ?? '';
    if (transcript) {
      speechResultRef.current = transcript;
    }
  });
  useSpeechRecognitionEvent('end', () => {
    if (speechResultRef.current) {
      setExtraText((prev) => prev + speechResultRef.current);
      speechResultRef.current = '';
    }
    setIsSpeechRecognizing(false);
  });
  useSpeechRecognitionEvent('error', (event: { error: string }) => {
    if (event.error !== 'aborted') {
      Alert.alert('提示', '语音识别失败，请重试');
    }
    setIsSpeechRecognizing(false);
    speechResultRef.current = '';
  });

  useEffect(() => {
    const p = consumePendingForwardPayload();
    setPayload(p);
  }, []);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const [list, posts] = await Promise.all([getSimpleUserList(), loadPostsMap()]);
      setPostMap(posts);
      const myId = getUserId();
      const enabled = list.filter((u) => (u.status === undefined || u.status === 0) && u.id !== myId);
      setUsers(enabled);
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (payload !== undefined) {
      loadUsers();
    }
  }, [payload, loadUsers]);

  const filtered = keyword
    ? users.filter((u) => (u.nickname || '').includes(keyword) || (u.username || '').includes(keyword))
    : users;

  const toggle = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const onConfirmSelect = useCallback(() => {
    if (selected.size === 0) {
      Alert.alert('提示', '请至少选择一位成员');
      return;
    }
    setShowEmojiPanel(false);
    setStep('input');
  }, [selected]);

  const onSend = useCallback(async () => {
    if (!payload || selected.size === 0) return;
    const baseText = payload.messages.map((m) => (m.msg?.trim() || '[图片]')).join('\n');
    const fullText = extraText.trim() ? `${baseText}\n\n${extraText.trim()}` : baseText;
    if (!fullText.trim()) {
      Alert.alert('提示', '请输入留言');
      return;
    }
    setSending(true);
    try {
      const ids = Array.from(selected);
      let successCount = 0;
      for (const userId of ids) {
        try {
          const dm = await createDm(userId);
          if (!dm?.roomId) continue;
          if (fullText.trim() && (await sendMessage(dm.roomId, fullText))) successCount += 1;
        } catch {
          // 单个失败继续
        }
      }
      if (successCount > 0) {
        router.back();
        return;
      }
      Alert.alert('提示', '转发失败，请检查网络后重试');
    } catch {
      Alert.alert('提示', '转发失败，请检查网络后重试');
    } finally {
      setSending(false);
    }
  }, [payload, selected, extraText, router]);

  const onEmojiPress = useCallback((emoji: string) => {
    setExtraText((prev) => prev + emoji);
  }, []);

  const handleEmojiToggle = useCallback(() => {
    Keyboard.dismiss();
    setShowEmojiPanel((prev) => !prev);
  }, []);

  /** 语音转文字：按住开始识别，松开结束并追加到输入框 */
  const handleVoicePressIn = useCallback(async () => {
    try {
      const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('提示', '需要麦克风权限才能进行语音识别');
        return;
      }
      const available = await ExpoSpeechRecognitionModule.isRecognitionAvailable();
      if (!available) {
        Alert.alert('提示', '当前设备不支持语音识别');
        return;
      }
      speechResultRef.current = '';
      setIsSpeechRecognizing(true);
      await ExpoSpeechRecognitionModule.start({
        lang: 'zh-CN',
        interimResults: true,
        continuous: false,
      });
    } catch {
      setIsSpeechRecognizing(false);
      Alert.alert('提示', '语音识别启动失败');
    }
  }, []);

  const handleVoicePressOut = useCallback(async () => {
    if (!isSpeechRecognizing) return;
    try {
      await ExpoSpeechRecognitionModule.stop();
    } catch {
      setIsSpeechRecognizing(false);
    }
  }, [isSpeechRecognizing]);

  if (payload === null && !loading) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>暂无待转发消息</Text>
        <Pressable onPress={() => router.back()} style={styles.backLink}>
          <Text style={styles.backLinkText}>返回</Text>
        </Pressable>
      </View>
    );
  }

  if (loading && users.length === 0) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={Theme.primaryBlue} />
      </View>
    );
  }

  /** 图一风格：底部弹窗确认发送 — 发送给 + 收件人 + [逐条转发]共X条消息 + 详情 + 发消息输入框 + 取消/发送 */
  const showConfirmModal = step === 'input';
  const msgCount = payload?.messages.length ?? 0;

  const selectedNames = users.filter((u) => selected.has(u.id)).map((u) => u.nickname || u.username || '未知');
  const firstRecipientName = selectedNames[0] || '已选成员';

  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backText}>取消</Text>
        </Pressable>
        <Text style={styles.title}>选择成员</Text>
        <Pressable
          onPress={onConfirmSelect}
          style={styles.confirmBtn}
          disabled={selected.size === 0}
        >
          <Text style={[styles.confirmText, selected.size > 0 && styles.confirmTextActive]}>
            完成{selected.size > 0 ? `(${selected.size})` : ''}
          </Text>
        </Pressable>
      </View>
      <View style={styles.searchWrap}>
        <FontAwesome name="search" size={16} color={Theme.textPlaceholder} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="搜索成员"
          placeholderTextColor={Theme.textPlaceholder}
          value={keyword}
          onChangeText={setKeyword}
        />
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + rpx(60) }]}
        ListEmptyComponent={<Text style={styles.emptyText}>暂无成员</Text>}
        renderItem={({ item }) => {
          const checked = selected.has(item.id);
          const displayName = item.nickname || item.username || '未知';
          return (
            <Pressable style={styles.userRow} onPress={() => toggle(item.id)}>
              {item.avatar ? (
                <Image source={{ uri: item.avatar }} style={styles.userAvatar} />
              ) : (
                <View style={[styles.userAvatar, styles.userAvatarPlaceholder]}>
                  <Text style={styles.userAvatarText}>{displayName[0]}</Text>
                </View>
              )}
              <View style={styles.userInfo}>
                <Text style={styles.userName}>{displayName}</Text>
                <Text style={styles.userMeta}>{getPostName(postMap, item.postIds)}</Text>
              </View>
              <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                {checked && <FontAwesome name="check" size={12} color="#fff" />}
              </View>
            </Pressable>
          );
        }}
      />

      {/* 图一风格：底部确认发送弹窗 */}
      <Modal
        visible={showConfirmModal}
        transparent
        animationType="slide"
        onRequestClose={() => setStep('select')}
      >
        <View style={styles.modalOverlay}>
          <Pressable style={styles.modalBackdrop} onPress={() => setStep('select')} />
          <KeyboardAvoidingView
            style={styles.modalContentWrap}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View style={[styles.confirmSheet, { paddingBottom: insets.bottom + 16 }]}>
                  <View style={styles.confirmSheetHandle} />
                  <Text style={styles.confirmSheetTitle}>发送给</Text>

                  <Pressable style={styles.recipientRow} onPress={() => setStep('select')}>
                    <View style={styles.recipientIcon}>
                      <Ionicons name="people" size={28} color="#fff" />
                    </View>
                    <Text style={styles.recipientName}>
                      {selected.size === 1 ? firstRecipientName : `已选 ${selected.size} 人`}
                    </Text>
                    <Ionicons name="chevron-forward" size={18} color="#999" />
                  </Pressable>

                  <View style={styles.forwardSummaryRow}>
                    <Text style={styles.forwardSummaryText}>
                      [逐条转发] 共{msgCount}条消息
                    </Text>
                    <Pressable
                      onPress={() => {
                        const full = payload?.messages.map((m, i) => `${i + 1}. ${m.msg?.trim() || '[图片]'}`).join('\n');
                        Alert.alert('转发详情', full || '暂无内容');
                      }}
                    >
                      <Text style={styles.detailLink}>详情</Text>
                    </Pressable>
                  </View>

                  <View style={styles.sendMessageRow}>
                    {/* 表情弹起时显示收起箭头按钮 */}
                    {showEmojiPanel && (
                      <Pressable
                        style={styles.collapseEmojiBtn}
                        onPress={() => setShowEmojiPanel(false)}
                      >
                        <Ionicons name="chevron-down" size={22} color="#666" />
                      </Pressable>
                    )}
                    <TextInput
                      ref={extraInputRef}
                      style={styles.sendMessageInput}
                      placeholder="发消息"
                      placeholderTextColor={Theme.textPlaceholder}
                      value={extraText}
                      onChangeText={setExtraText}
                      editable={!sending}
                      onFocus={() => setShowEmojiPanel(false)}
                    />
                    <Pressable
                      style={styles.inputIconBtn}
                      onPressIn={handleVoicePressIn}
                      onPressOut={handleVoicePressOut}
                    >
                      <Ionicons
                        name={isSpeechRecognizing ? 'mic' : 'mic-outline'}
                        size={22}
                        color={isSpeechRecognizing ? '#07C160' : '#666'}
                      />
                    </Pressable>
                    <Pressable style={styles.inputIconBtn} onPress={handleEmojiToggle}>
                      <Ionicons
                        name="happy-outline"
                        size={22}
                        color={showEmojiPanel ? '#07C160' : '#666'}
                      />
                    </Pressable>
                  </View>

                  {showEmojiPanel && (
                    <View style={styles.emojiPanel}>
                      <ScrollView
                        style={styles.emojiScroll}
                        contentContainerStyle={styles.emojiGrid}
                        showsVerticalScrollIndicator={true}
                        nestedScrollEnabled
                      >
                        {EMOJI_LIST.map((emoji, index) => (
                          <Pressable
                            key={`${emoji}-${index}`}
                            style={styles.emojiItem}
                            onPress={() => onEmojiPress(emoji)}
                          >
                            <Text style={styles.emojiChar}>{emoji}</Text>
                          </Pressable>
                        ))}
                      </ScrollView>
                    </View>
                  )}

                  <View style={styles.confirmActions}>
                    <View style={styles.confirmActionsSpacer} />
                    {/* 微信样式：删除（灰方块+X） */}
                    <Pressable
                      style={[styles.deleteBtn, sending && styles.deleteBtnDisabled]}
                      onPress={() => {
                        setExtraText('');
                        setShowEmojiPanel(false);
                      }}
                      disabled={sending}
                    >
                      <Ionicons name="close" size={20} color="#fff" />
                    </Pressable>
                    {/* 微信样式：发送（绿色），宽度缩小为 1/6，与删除按钮靠右 */}
                    <Pressable
                      style={[
                        styles.sendBtnWechat,
                        { width: sendBtnWidth },
                        sending && styles.sendBtnDisabled,
                      ]}
                      onPress={onSend}
                      disabled={sending}
                    >
                      {sending ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <Text style={styles.sendBtnText}>发送</Text>
                      )}
                    </Pressable>
                  </View>
                </View>
              </KeyboardAvoidingView>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f5f8fa' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { fontSize: 14, color: Theme.textSecondary, marginBottom: 16 },
  backLink: { padding: 8 },
  backLinkText: { fontSize: 16, color: Theme.primaryBlue },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e0e0e0',
  },
  backBtn: { padding: 8 },
  backText: { fontSize: 16, color: Theme.textPrimary },
  title: { fontSize: 17, fontWeight: '600', color: Theme.textPrimary },
  confirmBtn: { padding: 8, minWidth: 56, alignItems: 'flex-end' },
  confirmText: { fontSize: 16, color: Theme.textPlaceholder },
  confirmTextActive: { color: Theme.primaryBlue },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    height: 40,
  },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, fontSize: 16, color: Theme.textPrimary, padding: 0 },
  listContent: { paddingBottom: rpx(60) },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingVertical: rpx(20),
    paddingHorizontal: rpx(24),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  userAvatar: {
    width: rpx(80),
    height: rpx(80),
    borderRadius: rpx(40),
    marginRight: rpx(20),
  },
  userAvatarPlaceholder: {
    backgroundColor: Theme.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userAvatarText: { fontSize: rpx(32), color: '#fff', fontWeight: '600' },
  userInfo: { flex: 1 },
  userName: {
    fontSize: rpx(28),
    color: Theme.textPrimary,
    fontWeight: '500',
    marginBottom: rpx(4),
  },
  userMeta: { fontSize: rpx(24), color: Theme.textSecondary },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: Theme.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: Theme.primaryBlue,
    borderColor: Theme.primaryBlue,
  },
  emptyText: { padding: 24, textAlign: 'center', color: Theme.textSecondary, fontSize: 15 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalBackdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 0 },
  modalContentWrap: { backgroundColor: 'transparent', zIndex: 1 },
  confirmSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  confirmSheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#ddd',
    alignSelf: 'center',
    marginBottom: 16,
  },
  confirmSheetTitle: { fontSize: 17, fontWeight: '600', color: '#000', marginBottom: 12 },
  recipientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f7f7f7',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  recipientIcon: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#07C160',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  recipientName: { flex: 1, fontSize: 16, color: '#000' },
  forwardSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  forwardSummaryText: { fontSize: 14, color: '#666' },
  detailLink: { fontSize: 14, color: '#409eff' },
  sendMessageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f7f7f7',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 16,
  },
  collapseEmojiBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E5E5E5',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  sendMessageInput: { flex: 1, fontSize: 16, padding: 0, color: '#000' },
  inputIconBtn: { padding: 8 },
  confirmActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  confirmActionsSpacer: {
    flex: 1,
  },
  deleteBtn: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#C0C0C0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteBtnDisabled: { opacity: 0.6 },
  sendBtnWechat: {
    height: 44,
    borderRadius: 8,
    backgroundColor: '#07C160',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: { opacity: 0.6 },
  sendBtnText: { fontSize: 16, color: '#fff', fontWeight: '500' },
  emojiPanel: {
    height: 200,
    backgroundColor: '#F7F7F8',
    borderRadius: 8,
    marginBottom: 12,
  },
  emojiScroll: {
    flex: 1,
  },
  emojiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 8,
    paddingBottom: 24,
  },
  emojiItem: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emojiChar: { fontSize: 26 },
});
