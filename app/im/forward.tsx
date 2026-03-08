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
  KeyboardAvoidingView,
  Platform,
  Image,
  Modal,
  Keyboard,
  useWindowDimensions,
  ScrollView,
  type TextInput,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconFA } from '@/src/platform/IconFA';
import { IconIon } from '@/src/platform/IconIon';
import {
  useAudioRecorder,
  useAudioRecorderState,
  RecordingPresets,
  setAudioModeAsync,
  requestRecordingPermissionsAsync,
} from 'expo-audio';
import { Theme, rpx } from '@/constants/theme';
import { recognizeSpeech } from '@/src/services/speech';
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

function getPostName(
  postMap: Map<number | string, string>,
  postIds: number[] | string[] | undefined,
  employeeLabel: string
): string {
  if (!postIds || postIds.length === 0) return employeeLabel;
  const first = postIds[0];
  return postMap.get(first) ?? postMap.get(Number(first)) ?? postMap.get(String(first)) ?? employeeLabel;
}

/** 转发详情：与聊天页 [roomId].tsx 完全一致的常量，保证用户与消息相对位置一致 */
const DETAIL_AVATAR_SIZE = 40;
const OTHER_BUBBLE = '#FFFFFF';
const DETAIL_AVATAR_COLORS = ['#7CB342', '#5C6BC0', '#26A69A', '#EF5350', '#AB47BC', '#FFA726', '#42A5F5', '#EC407A'];

/** 删除最后一个字符/表情，避免 emoji 被拆成 � */
function deleteLastChar(str: string): string {
  if (!str.length) return str;
  if (typeof Intl?.Segmenter === 'function') {
    const seg = new Intl.Segmenter('zh', { granularity: 'grapheme' });
    const arr = [...seg.segment(str)];
    arr.pop();
    return arr.map((s) => s.segment).join('');
  }
  const last = str.charCodeAt(str.length - 1);
  if (last >= 0xdc00 && last <= 0xdfff && str.length >= 2) return str.slice(0, -2);
  return str.slice(0, -1);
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
  const { t } = useTranslation();
  const router = useAppRouter();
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
  const [showDetailInSheet, setShowDetailInSheet] = useState(false);
  const [isSpeechRecognizing, setIsSpeechRecognizing] = useState(false);
  const extraInputRef = useRef<TextInput>(null);

  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(audioRecorder, 500);
  const isRecordingRef = useRef(false);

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
      Alert.alert(t('common.tip'), t('group.selectAtLeastOne'));
      return;
    }
    setShowEmojiPanel(false);
    setShowDetailInSheet(false);
    setStep('input');
  }, [selected, t]);

  const onSend = useCallback(async () => {
    if (!payload || selected.size === 0) return;
    const imageLabel = t('im.imageLabel');
    const baseText = payload.messages.map((m) => (m.msg?.trim() || imageLabel)).join('\n');
    const fullText = extraText.trim() ? `${baseText}\n\n${extraText.trim()}` : baseText;
    if (!fullText.trim()) {
      Alert.alert(t('common.tip'), t('im.forwardEnterMessage'));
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
      Alert.alert(t('common.tip'), t('im.forwardFailed'));
    } catch {
      Alert.alert(t('common.tip'), t('im.forwardFailed'));
    } finally {
      setSending(false);
    }
  }, [payload, selected, extraText, router, t]);

  const onEmojiPress = useCallback((emoji: string) => {
    setExtraText((prev) => prev + emoji);
  }, []);

  const handleEmojiToggle = useCallback(() => {
    Keyboard.dismiss();
    setShowEmojiPanel((prev) => !prev);
  }, []);

  /** 语音转文字：按住录音，松开后调用讯飞接口转文字并追加到输入框 */
  const handleVoicePressIn = useCallback(async () => {
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(t('common.tip'), t('im.micPermission'));
        return;
      }
      isRecordingRef.current = true;
      setIsSpeechRecognizing(true);
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      if (!isRecordingRef.current) return;
      await audioRecorder.prepareToRecordAsync();
      if (!isRecordingRef.current) return;
      audioRecorder.record();
    } catch {
      isRecordingRef.current = false;
      setIsSpeechRecognizing(false);
    }
  }, [audioRecorder, t]);

  const handleVoicePressOut = useCallback(async () => {
    if (!isRecordingRef.current) return;
    isRecordingRef.current = false;
    setIsSpeechRecognizing(false);
    try {
      await audioRecorder.stop();
      const uri = audioRecorder.uri;
      const dur = Math.round((recorderState.durationMillis || 0) / 1000);
      if (!uri || dur < 1) {
        if (uri && dur < 1) {
          Alert.alert(t('common.tip'), t('im.recordTooShort'));
        }
        return;
      }
      setIsSpeechRecognizing(true); // 显示加载态
      const text = await recognizeSpeech(uri, 'audio/mp4', `voice_${Date.now()}.m4a`);
      if (text.trim()) {
        setExtraText((prev) => prev + text);
      } else {
        Alert.alert(t('common.tip'), t('im.noSpeechContent'));
      }
    } catch (e) {
      Alert.alert(t('common.tip'), e instanceof Error ? e.message : t('im.speechFailed'));
    } finally {
      setIsSpeechRecognizing(false);
    }
  }, [audioRecorder, recorderState.durationMillis, t]);

  if (payload === null && !loading) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{t('im.forwardNoPayload')}</Text>
        <Pressable onPress={() => router.back()} style={styles.backLink}>
          <Text style={styles.backLinkText}>{t('im.back')}</Text>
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

  const unknownLabel = t('common.unknown');
  const selectedNames = users.filter((u) => selected.has(u.id)).map((u) => u.nickname || u.username || unknownLabel);
  const firstRecipientName = selectedNames[0] || t('im.selectedMembers');

  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backText}>{t('group.cancel')}</Text>
        </Pressable>
        <Text style={styles.title}>{t('group.selectMembers')}</Text>
        <Pressable
          onPress={onConfirmSelect}
          style={styles.confirmBtn}
          disabled={selected.size === 0}
        >
          <Text style={[styles.confirmText, selected.size > 0 && styles.confirmTextActive]}>
            {selected.size > 0 ? t('group.doneCount', { n: selected.size }) : t('group.done')}
          </Text>
        </Pressable>
      </View>
      <View style={styles.searchWrap}>
        <IconFA name="search" size={16} color={Theme.textPlaceholder} style={styles.searchIcon} />
        <SafeTextInput
          style={styles.searchInput}
          placeholder={t('group.searchMembers')}
          placeholderTextColor={Theme.textPlaceholder}
          value={keyword}
          onChangeText={setKeyword}
        />
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + rpx(60) }]}
        ListEmptyComponent={<Text style={styles.emptyText}>{t('group.emptyMembers')}</Text>}
        renderItem={({ item }) => {
          const checked = selected.has(item.id);
          const displayName = item.nickname || item.username || unknownLabel;
          return (
            <Pressable style={styles.userRow} onPress={() => toggle(item.id)}>
              {item.avatar ? (
                <Image source={{ uri: item.avatar }} style={styles.userAvatar} />
              ) : (
                <View style={[styles.userAvatar, styles.userAvatarPlaceholder]}>
                  <Text style={styles.userAvatarText}>{String(displayName)[0]}</Text>
                </View>
              )}
              <View style={styles.userInfo}>
                <Text style={styles.userName}>{displayName}</Text>
                <Text style={styles.userMeta}>{getPostName(postMap, item.postIds, t('common.employee'))}</Text>
              </View>
              <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                {checked && <IconFA name="check" size={12} color="#fff" />}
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
                  {showDetailInSheet ? (
                    <>
                      <View style={styles.detailSheetHeader}>
                        <Pressable
                          onPress={() => setShowDetailInSheet(false)}
                          style={styles.detailBackBtn}
                          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                        >
                          <IconIon name="chevron-back" size={24} color="#333" />
                        </Pressable>
                        <Text style={styles.detailSheetTitle}>{t('im.forwardDetail')}</Text>
                        <View style={styles.detailBackPlaceholder} />
                      </View>
                      <View style={styles.detailSheetDivider} />
                      <ScrollView
                        style={[styles.detailSheetList, { backgroundColor: '#EDEDED' }]}
                        contentContainerStyle={[styles.detailSheetListContent, { paddingHorizontal: 12 }]}
                        showsVerticalScrollIndicator={true}
                      >
                        {(payload?.messages ?? []).map((m, i) => {
                          const senderName = m.u?.name || m.u?.username || '?';
                          const initial = senderName.charAt(0);
                          const bgColor = DETAIL_AVATAR_COLORS[Math.abs(senderName.split('').reduce((a, c) => a + c.charCodeAt(0), 0)) % DETAIL_AVATAR_COLORS.length];
                          const bubbleMaxW = windowWidth * 0.6;
                          return (
                          <View key={i} style={styles.detailSheetMsgCard}>
                            <View style={styles.detailSheetMsgRow}>
                              <View style={styles.detailSheetAvatarCol}>
                                <Text style={styles.detailSheetSenderName} numberOfLines={1}>{senderName}</Text>
                                {m.avatar ? (
                                  <Image source={{ uri: m.avatar }} style={styles.detailSheetAvatarImg} />
                                ) : (
                                  <View style={[styles.detailSheetAvatar, { backgroundColor: bgColor }]}>
                                    <Text style={styles.detailSheetAvatarText}>{initial}</Text>
                                  </View>
                                )}
                              </View>
                              <View style={[styles.detailSheetMsgContent, { maxWidth: bubbleMaxW }]}>
                                <View style={styles.detailSheetBubble}>
                                  <Text style={styles.detailSheetBubbleText}>{m.msg?.trim() || t('im.imageLabel')}</Text>
                                </View>
                              </View>
                            </View>
                          </View>
                          );
                        })}
                        {(!payload?.messages || payload.messages.length === 0) && (
                          <Text style={styles.detailSheetEmpty}>{t('im.noContent')}</Text>
                        )}
                      </ScrollView>
                    </>
                  ) : (
                    <>
                  <Text style={styles.confirmSheetTitle}>{t('im.sendTo')}</Text>

                  {/* 微信风格：头像 + 昵称 + 右箭头，与聊天页用户位置一致 */}
                  <Pressable style={styles.recipientRow} onPress={() => setStep('select')}>
                    {selected.size === 1 ? (
                      (() => {
                        const u = users.find((x) => selected.has(x.id));
                        const name = u?.nickname || u?.username || unknownLabel;
                        return (
                          <>
                            {u?.avatar ? (
                              <Image source={{ uri: u.avatar }} style={styles.recipientAvatar} />
                            ) : (
                              <View style={[styles.recipientAvatar, styles.recipientAvatarPlaceholder]}>
                                <Text style={styles.recipientAvatarText}>{name[0]}</Text>
                              </View>
                            )}
                            <Text style={styles.recipientName} numberOfLines={1}>{name}</Text>
                            <IconIon name="chevron-forward" size={18} color="#999" />
                          </>
                        );
                      })()
                    ) : (
                      <>
                        <View style={styles.recipientMultiAvatars}>
                          {Array.from(selected)
                            .slice(0, 3)
                            .map((id, idx) => {
                              const u = users.find((x) => x.id === id);
                              const name = u?.nickname || u?.username || '?';
                              const overlapStyle = idx > 0 ? { marginLeft: -10 } : {};
                              return u?.avatar ? (
                                <Image key={id} source={{ uri: u.avatar }} style={[styles.recipientMultiAvatarImg, overlapStyle]} />
                              ) : (
                                <View key={id} style={[styles.recipientMultiAvatar, { backgroundColor: Theme.primary }, overlapStyle]}>
                                  <Text style={styles.recipientMultiAvatarText}>{name[0]}</Text>
                                </View>
                              );
                            })}
                        </View>
                        <Text style={styles.recipientName}>{t('im.selectedCount', { n: selected.size })}</Text>
                        <IconIon name="chevron-forward" size={18} color="#999" />
                      </>
                    )}
                  </Pressable>

                  {/* 微信风格：白色圆角框，[逐条转发] 共X条消息 + 详情 */}
                  <View style={styles.forwardSummaryRow}>
                    <Text style={styles.forwardSummaryText}>
                      {t('im.forwardCount', { n: msgCount })}
                    </Text>
                    <Pressable onPress={() => setShowDetailInSheet(true)} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
                      <Text style={styles.detailLink}>{t('im.detail')}</Text>
                    </Pressable>
                  </View>

                  <View style={styles.sendMessageRow}>
                    {/* 表情弹起时显示收起箭头按钮 */}
                    {showEmojiPanel && (
                      <Pressable
                        style={styles.collapseEmojiBtn}
                        onPress={() => setShowEmojiPanel(false)}
                      >
                        <IconIon name="chevron-down" size={22} color="#666" />
                      </Pressable>
                    )}
                    <SafeTextInput
                      ref={extraInputRef}
                      style={styles.sendMessageInput}
                      placeholder={t('im.sendMessagePlaceholder')}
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
                      <IconIon
                        name={isSpeechRecognizing ? 'mic' : 'mic-outline'}
                        size={22}
                        color={isSpeechRecognizing ? '#07C160' : '#666'}
                      />
                    </Pressable>
                    <Pressable style={styles.inputIconBtn} onPress={handleEmojiToggle}>
                      <IconIon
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
                        setExtraText((prev) => deleteLastChar(prev));
                      }}
                      disabled={sending}
                    >
                      <IconIon name="close" size={20} color="#fff" />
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
                        <Text style={styles.sendBtnText}>{t('im.send')}</Text>
                      )}
                    </Pressable>
                  </View>
                    </>
                  )}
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
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalBackdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 0 },
  modalContentWrap: { backgroundColor: 'transparent', zIndex: 1 },
  confirmSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 8,
  },
  confirmSheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#DEDEDE',
    alignSelf: 'center',
    marginBottom: 16,
  },
  confirmSheetTitle: { fontSize: 17, fontWeight: '600', color: '#000', marginBottom: 12 },
  recipientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F7F7F7',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  recipientAvatar: {
    width: 44,
    height: 44,
    borderRadius: 8,
    marginRight: 12,
  },
  recipientAvatarPlaceholder: {
    backgroundColor: Theme.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recipientAvatarText: { fontSize: 18, color: '#fff', fontWeight: '600' },
  recipientMultiAvatars: {
    flexDirection: 'row',
    marginRight: 12,
  },
  recipientMultiAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#F7F7F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recipientMultiAvatarImg: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#F7F7F7',
  },
  recipientMultiAvatarText: { fontSize: 14, color: '#fff', fontWeight: '600' },
  recipientName: { flex: 1, fontSize: 16, color: '#000' },
  forwardSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E5E5E5',
  },
  forwardSummaryText: { fontSize: 15, color: '#333' },
  detailLink: { fontSize: 15, color: '#576B95' },
  detailSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  detailBackBtn: {
    paddingVertical: 4,
    paddingRight: 8,
  },
  detailSheetTitle: { fontSize: 17, fontWeight: '600', color: '#000', flex: 1, textAlign: 'center' },
  detailBackPlaceholder: { width: 44 },
  detailSheetDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#E0E0E0',
    marginHorizontal: 16,
    marginBottom: 8,
  },
  detailSheetList: { maxHeight: 320 },
  detailSheetListContent: { paddingVertical: 12, paddingBottom: 24 },
  detailSheetMsgCard: {
    backgroundColor: '#fff',
    borderRadius: 8,
    marginBottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 2,
  },
  detailSheetMsgRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  detailSheetAvatarCol: {
    width: DETAIL_AVATAR_SIZE,
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
  detailSheetSenderName: {
    fontSize: 11,
    color: '#888',
    marginBottom: 2,
    textAlign: 'center',
    maxWidth: DETAIL_AVATAR_SIZE,
  },
  detailSheetAvatar: {
    width: DETAIL_AVATAR_SIZE,
    height: DETAIL_AVATAR_SIZE,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  detailSheetAvatarImg: {
    width: DETAIL_AVATAR_SIZE,
    height: DETAIL_AVATAR_SIZE,
    borderRadius: 6,
  },
  detailSheetAvatarText: { color: '#fff', fontSize: 18, fontWeight: '600' },
  detailSheetMsgContent: { marginHorizontal: 8, alignSelf: 'flex-start' },
  detailSheetBubble: {
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 6,
    backgroundColor: OTHER_BUBBLE,
    maxWidth: '100%',
  },
  detailSheetBubbleText: { fontSize: 16, color: '#111', lineHeight: 22 },
  detailSheetEmpty: { padding: 24, textAlign: 'center', color: '#999', fontSize: 14 },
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
