/**
 * IM 聊天室页 — 企业微信风格
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  Pressable,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Image,
  Linking,
  Alert,
  Modal,
  Dimensions,
  Keyboard,
  useWindowDimensions,
  InteractionManager,
  type TextInput,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useMeetingContextOptional } from '@/src/contexts/MeetingContext';
import { useAppFocusEffect } from '@/src/platform/useFocusEffect';
import { resolveAutoFocus } from '@/src/platform/useAutoFocus';
import NetInfo from '@react-native-community/netinfo';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  useAudioRecorder,
  useAudioRecorderState,
  RecordingPresets,
  setAudioModeAsync,
  requestRecordingPermissionsAsync,
  createAudioPlayer,
} from 'expo-audio';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { IconIon } from '@/src/platform/IconIon';
import {
  getRoomHistory,
  sendMessage,
  markRoomRead,
  uploadFile,
  getRcToken,
  getRcFileProxyUrl,
  getGroupDisplayNames,
  getGroupMembers,
  createDm,
  deleteMessage,
  updateMessage,
  getMessageReadReceipts,
  sendCustomMessage,
  type RcMessage,
} from '@/src/services/im/rocketChat';
import { getMeetingsByConversationRid, type MeetingResp } from '@/src/services/meeting/online';
import { getRcRealtimeClient } from '@/src/services/im/rocketChatRealtime';
import { useRcRealtime } from '@/src/hooks/useRcRealtime';
import { getSimpleUserList } from '@/src/services/systemUser';
import { getDraftMap, saveDraft, clearDraft, getDraftKey } from '@/src/utils/imDrafts';
import {
  saveRecallPlaceholder,
  getRecallPlaceholders,
  mergePlaceholdersWithHistory,
  type RecallPlaceholder,
} from '@/src/utils/imRecallPlaceholders';
import { saveRecentSent } from '@/src/utils/imRecentSent';
import { addToSendQueue, processSendQueue } from '@/src/utils/imSendQueue';
import {
  getCachedRoomMessages,
  getCachedRoomMessagesAllowStale,
  setCachedRoomMessages,
  getRoomMessagesMemory,
  setRoomMessagesMemory,
} from '@/src/services/im/imCache';
import { isPrefetchInFlight } from '@/src/services/im/prefetchRoomHistories';
import { setPendingForwardPayload, extractForwardText } from '@/src/utils/imForwardPayload';
import { getVoiceDurations, saveVoiceDurations } from '@/src/utils/imVoiceDurations';
import { getUserId, getToken } from '@/src/store/auth';
import { getCachedUserProfile } from '@/src/store/userProfile';
import { recognizeSpeechByUrl } from '@/src/services/speech';
import { startCall } from '@/src/services/im/imCall';
import { joinGroupCall } from '@/src/services/meeting/online';

// ═══════════════════════════════════════════════════
// 常量 & 工具函数
// ═══════════════════════════════════════════════════

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
const PAGE_BG = '#EDEDED';
const SELF_BUBBLE = '#95EC69';
const OTHER_BUBBLE = '#FFFFFF';
/** 语音气泡：图二风格浅绿 */
const VOICE_BUBBLE_SELF = '#AEE98C';
const VOICE_BUBBLE_OTHER = '#E8F5E9';
const INPUT_BAR_BG = '#F7F7F8';
const ACTION_PANEL_BG = '#F7F7F8';
const AVATAR_SIZE = 40;
const BUBBLE_MAX_W = SCREEN_W * 0.6;

const AVATAR_COLORS = [
  '#7CB342', '#5C6BC0', '#26A69A', '#EF5350',
  '#AB47BC', '#FFA726', '#42A5F5', '#EC407A',
];

/** 超过此时长的消息不可撤回/编辑（毫秒） */
const RECALL_EDIT_MAX_AGE_MS = 3 * 60 * 1000;

/** 解析消息 ts（兼容 ISO 字符串、毫秒数、MongoDB {$date} 对象） */
function parseMessageTs(msg: RcMessage | null): number | null {
  if (!msg?.ts) return null;
  const raw = msg.ts as string | number | { $date?: string };
  let ms: number;
  if (typeof raw === 'number') {
    ms = raw;
  } else if (typeof raw === 'string') {
    ms = new Date(raw).getTime();
  } else if (raw && typeof raw === 'object' && typeof (raw as { $date?: string }).$date === 'string') {
    ms = new Date((raw as { $date: string }).$date).getTime();
  } else {
    return null;
  }
  return Number.isFinite(ms) ? ms : null;
}

const canRecallOrEdit = (msg: RcMessage | null): boolean => {
  const ts = parseMessageTs(msg);
  if (ts == null) return false;
  const age = Date.now() - ts;
  return age >= 0 && age <= RECALL_EDIT_MAX_AGE_MS;
};

/** 常用表情（Unicode emoji），点击插入到输入框 */
const EMOJI_LIST = [
  '😀', '😃', '😄', '😁', '😅', '😂', '🤣', '😊', '😇', '🙂', '😉', '😍', '🥰', '😘', '😗', '😋', '😛', '😜', '🤪', '😝',
  '🤑', '🤗', '🤭', '🤫', '🤔', '🤐', '🤨', '😐', '😑', '😶', '🙄', '😏', '😣', '😥', '😮', '🤐', '😯', '😪', '😫', '😴',
  '👍', '👎', '👌', '✌️', '🤞', '🤟', '🤘', '🤙', '👈', '👉', '👆', '👇', '☝️', '🙌', '👏', '🙏', '💪', '❤️', '🧡', '💛',
  '💚', '💙', '💜', '🖤', '💔', '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟', '☮️', '✝️', '☪️', '🕉️', '☸️', '✡️',
  '🎉', '🎊', '🎈', '🎁', '🏆', '🥇', '🥈', '🥉', '⚽', '🏀', '🏈', '⚾', '🎾', '🎱', '🎳', '🎯', '🀄', '🎮', '👾', '🕹️',
  '📱', '📲', '💻', '⌨️', '🖥️', '🖨️', '🖱️', '💽', '💾', '💿', '📀', '🎵', '🎶', '🎼', '🎤', '🎧', '📻', '🎷', '🎸', '🎹',
];

function avatarColor(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
}

/** 微信风格时间分割，需传入 t 以支持多语言 */
function formatTimeDivider(
  ts: string,
  t: (key: string, opts?: { [k: string]: number | string }) => string
): string {
  try {
    const d = new Date(ts);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yest = new Date(today.getTime() - 86400000);
    const msgD = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const hh = d.getHours();
    const mm = d.getMinutes();
    const timeStr = (hh < 10 ? '0' + hh : hh) + ':' + (mm < 10 ? '0' + mm : mm);
    if (msgD.getTime() === today.getTime()) return timeStr;
    if (msgD.getTime() === yest.getTime()) return `${t('im.yesterday')} ${timeStr}`;
    const month = d.getMonth() + 1;
    const day = d.getDate();
    const year = d.getFullYear();
    if (d.getFullYear() === now.getFullYear()) return `${t('im.monthDay', { month, day })} ${timeStr}`;
    return `${t('im.yearMonthDay', { year, month, day })} ${timeStr}`;
  } catch {
    return '';
  }
}

/**
 * 间隔 > 5 分钟显示时间（inverted 列表：index 0 = 最新，index 越大越旧）
 * 时间线显示在当前消息上方 = inverted 中显示在当前消息下方
 * 比较当前消息和比它更旧的下一条消息（index + 1）
 */
function needTimeDivider(msgs: RcMessage[], idx: number): boolean {
  // 最旧的一条始终显示时间
  if (idx === msgs.length - 1) return true;
  try {
    // msgs[idx] 比 msgs[idx+1] 新，如果差距 > 5分钟则显示
    return new Date(msgs[idx].ts).getTime() - new Date(msgs[idx + 1].ts).getTime() > 300000;
  } catch {
    return false;
  }
}

// ═══════════════════════════════════════════════════
// 主组件
// ═══════════════════════════════════════════════════

/** 按 roomId 拆分为独立实例，切换房间时 remount，便于用内存缓存做初始状态（点开即显） */
export default function ImRoomScreen() {
  const { roomId, roomType } = useAppLocalSearchParams<{ roomId: string; roomType?: string }>();
  const type = roomType || 'd';
  return <ImRoomContent key={`${roomId}-${type}`} />;
}

function ImRoomContent() {
  const { t } = useTranslation();
  const { client, isConnected } = useRcRealtime();
  const { roomId, roomType, name, otherUserId } = useAppLocalSearchParams<{
    roomId: string;
    roomType: string;
    name: string;
    otherUserId?: string;
  }>();
  const router = useAppRouter();
  const meetingCtx = useMeetingContextOptional();
  const insets = useSafeAreaInsets();
  const type = roomType || 'd';
  /** 新会话（仅从通讯录进入）：不在此处 createDm；仅当用户发送首条消息时 createDm，且不跳转，留在当前页 */
  const isNewChat = roomId === 'new' && !!otherUserId && type === 'd';
  /** 新会话首次发送后得到的真实 roomId，存起来后续都用它，不跳转 URL */
  const [resolvedRoomId, setResolvedRoomId] = useState<string | null>(null);
  const effectiveRoomId = roomId !== 'new' ? roomId : (resolvedRoomId || roomId);
  // 内存缓存：有则点开即显（微信风格），无则空数组 + loading
  const memMessages = effectiveRoomId && effectiveRoomId !== 'new' ? getRoomMessagesMemory(effectiveRoomId, type) : null;
  // 群聊时从后端拉取最新展示名，改完群名返回会刷新
  const [headerName, setHeaderName] = useState(name || (type === 'p' ? t('im.defaultGroupName') : t('im.defaultChatName')));

  useAppFocusEffect(
    useCallback(() => {
      if (type === 'p' && roomId) {
        getGroupDisplayNames([roomId]).then((map) => {
          if (map[roomId]) setHeaderName(map[roomId]);
        });
      } else if (name) {
        setHeaderName(name);
      }
      // 进入时加载草稿
      const key = getDraftKey(effectiveRoomId, otherUserId);
      if (key) {
        getDraftMap().then((map) => {
          const draft = map[key];
          if (draft) setInput(draft);
        });
      }
      return () => {
        // 离开时保存草稿（微信风格）
        const text = inputValueRef.current;
        if (text && text.trim()) {
          const k = getDraftKey(effectiveRoomId, otherUserId);
          if (k) saveDraft(k, text);
        }
      };
    }, [type, roomId, effectiveRoomId, name, otherUserId])
  );

  // ---------- RC 鉴权 & 头像映射 ----------
  const [currentRcUserId, setCurrentRcUserId] = useState('');
  // RC username (yu_xxx) → 头像 URL 映射；→ 展示名（群聊气泡旁昵称用）
  const avatarMapRef = useRef<Record<string, string>>({});
  const nameMapRef = useRef<Record<string, string>>({});

  useEffect(() => {
    getRcToken().then((t) => {
      if (t) setCurrentRcUserId(t.userId);
    });
    getSimpleUserList()
      .then((users) => {
        const avatarMap: Record<string, string> = {};
        const nameMap: Record<string, string> = {};
        for (const u of users) {
          if (u.avatar) avatarMap['yu_' + u.id] = u.avatar;
          nameMap['yu_' + u.id] = u.nickname || u.username || String(u.id);
        }
        avatarMapRef.current = avatarMap;
        nameMapRef.current = nameMap;
      })
      .catch(() => {});
  }, []);

  // ---------- 消息（inverted FlatList：数据最新在前，列表从底部渲染） ----------
  const [messages, setMessages] = useState<RcMessage[]>(() => memMessages ?? []);

  const endedCallIds = useMemo(() => {
    const ids = new Set<number>();
    const endedCallIdsByExtra = new Set<number>();
    const endTimestamps: number[] = [];

    for (const m of messages) {
      if (m.t === 'group_call_ended' || m.t === 'call_ended' || m.t === 'call_missed') {
        const cId = Number(m.extra?.callId ?? 0);
        if (cId > 0) endedCallIdsByExtra.add(cId);
        const ts = new Date(m.ts).getTime();
        if (ts > 0) endTimestamps.push(ts);
      }
    }

    const latestEndTs = endTimestamps.length > 0 ? Math.max(...endTimestamps) : 0;
    const now = Date.now();
    const MAX_ACTIVE_AGE = 2 * 60 * 60 * 1000;

    for (const m of messages) {
      if (m.t !== 'group_call_started' && m.t !== 'call_started') continue;
      const cId = Number(m.extra?.callId ?? 0);
      if (cId <= 0) continue;

      if (endedCallIdsByExtra.has(cId)) { ids.add(cId); continue; }

      const startTs = new Date(m.ts).getTime();
      if (latestEndTs > 0 && startTs < latestEndTs) { ids.add(cId); continue; }
      if (startTs > 0 && now - startTs > MAX_ACTIVE_AGE) { ids.add(cId); continue; }
    }
    return ids;
  }, [messages]);
  const [loading, setLoading] = useState(() => !(memMessages && memMessages.length > 0));
  const [loadingMore, setLoadingMore] = useState(false);
  /** 加载失败（超时或网络错误且无缓存），用于展示重试入口 */
  const [loadFailed, setLoadFailed] = useState(false);
  const [hasMoreHistory, setHasMoreHistory] = useState(true);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0); // 0-100，0 表示未上传
  const [isOnline, setIsOnline] = useState(true);
  const [typingUsername, setTypingUsername] = useState<string | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** 长按选中的消息（用于操作菜单：复制/转发/删除/多选/引用） */
  const [longPressMsg, setLongPressMsg] = useState<RcMessage | null>(null);
  /** 菜单定位：消息气泡的 measureInWindow 结果 */
  const [menuPosition, setMenuPosition] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  /** 引用回复的消息 */
  const [quotedMsg, setQuotedMsg] = useState<RcMessage | null>(null);
  /** 多选模式及已选消息 ID */
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [selectedMsgIds, setSelectedMsgIds] = useState<Set<string>>(new Set());
  /** 正在编辑的消息 */
  const [editMsg, setEditMsg] = useState<RcMessage | null>(null);
  const [editText, setEditText] = useState('');
  const msgMeasureRef = useRef<Record<string, { measure?: (f: (x: number, y: number, w: number, h: number, pageX: number, pageY: number) => void) => void; measureInWindow?: (f: (x: number, y: number, w: number, h: number) => void) => void } | null>>({});
  const { width: winW, height: winH } = useWindowDimensions();
  const [menuRenderedHeight, setMenuRenderedHeight] = useState(72); // 菜单实际高度，消除与气泡间空隙
  /** 已读回执：msgId -> 是否已读（仅私聊自己的消息） */
  const [readReceiptMap, setReadReceiptMap] = useState<Record<string, boolean>>({});
  /** 语音消息转文字：msgId -> 转写文本 或 'loading' */
  const [voiceTranscriptionMap, setVoiceTranscriptionMap] = useState<Record<string, string | 'loading'>>({});
  /** 语音时长缓存：msgId -> 秒数（发送时写入，后端未回传 description 时用） */
  const [voiceDurationMap, setVoiceDurationMap] = useState<Record<string, number>>({});
  /** 群聊参与人展示名（用于系统消息「群聊参与人：xxx」） */
  const [groupMemberNames, setGroupMemberNames] = useState<string[]>([]);
  const flatListRef = useRef<FlatList>(null);
  const inputRef = useRef<TextInput>(null);
  /** FlatList onEndReached 首次挂载会误触发，需忽略；仅在用户真实上滑加载更多时才触发 */
  const onEndReachedCalledRef = useRef(true);
  /** 多选模式「选择到这里」：记录当前可见的消息 index */
  const viewableIndicesRef = useRef<Set<number>>(new Set());
  const multiSelectModeRef = useRef(false);
  const selectedMsgIdsRef = useRef<Set<string>>(new Set());
  const lastReadReceiptRoomRef = useRef<string | null>(null);
  const lastReadReceiptTimeRef = useRef(0);
  const readReceiptDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  multiSelectModeRef.current = multiSelectMode;
  selectedMsgIdsRef.current = selectedMsgIds;
  const inputValueRef = useRef('');
  /** 每分钟 tick，用于撤回消息 3 分钟后切换为图二样式（只显示「你撤回了一条消息」，隐藏「重新编辑」） */
  const [recallTick, setRecallTick] = useState(0);
  useEffect(() => {
    inputValueRef.current = input;
  }, [input]);

  // 输入时实时保存草稿（防竞态：离开时再存可能未完成，列表已先加载）
  useEffect(() => {
    const key = getDraftKey(effectiveRoomId, otherUserId);
    if (!key) return;
    const t = setTimeout(() => saveDraft(key, input), 300);
    return () => clearTimeout(t);
  }, [input, effectiveRoomId, otherUserId]);

  const LOAD_TIMEOUT_MS = 10000; // 10 秒超时
  const CACHE_READ_TIMEOUT_MS = 2000; // 缓存读取超过 2 秒则跳过，避免卡住
  const SAFETY_TIMEOUT_MS = 15000; // 兜底：无论何种情况 15 秒后强制结束 loading
  const loadIdRef = useRef(0);

  const loadHistory = useCallback(async () => {
    if (!roomId || roomId === 'new') return;
    const loadId = ++loadIdRef.current;
    const mem = getRoomMessagesMemory(roomId, type);
    const hadMemory = !!(mem?.length);
    if (!hadMemory) setLoading(true); // 有内存缓存时不再显示 loading，静默刷新
    setLoadFailed(false);
    setHasMoreHistory(true);

    // 内存缓存优先（含通讯录发首条后跳转的预填）：直接展示，避免被空 API 覆盖为「暂无消息」
    if (hadMemory && mem && loadId === loadIdRef.current) {
      const placeholders = await getRecallPlaceholders(roomId);
      if (loadId === loadIdRef.current) {
        const merged = mergePlaceholdersWithHistory(mem, placeholders) as RcMessage[];
        setMessages(merged);
        setLoading(false);
        setLoadFailed(false);
      }
    }

    // 缓存优先：过期缓存也先用（stale-while-revalidate），避免反复 loading
    const cachePromise = getCachedRoomMessagesAllowStale(roomId, type);
    const cacheTimeout = new Promise<RcMessage[] | null>((resolve) => {
      setTimeout(() => resolve(null), CACHE_READ_TIMEOUT_MS);
    });
    const cached = await Promise.race([cachePromise, cacheTimeout]);
    if (cached?.length && loadId === loadIdRef.current) {
      const placeholders = await getRecallPlaceholders(roomId);
      if (loadId === loadIdRef.current) {
        const merged = mergePlaceholdersWithHistory(cached, placeholders) as RcMessage[];
        setMessages(merged);
        setLoading(false);
        setLoadFailed(false);
        setRoomMessagesMemory(roomId, type, cached); // 写入内存，下次点开即显
      }
    }

    /** 预取进行中时等待其完成，避免重复请求 getRoomHistory */
    const waitForPrefetchMs = 4000;
    const pollIntervalMs = 150;
    if (isPrefetchInFlight(roomId, type)) {
      const deadLine = Date.now() + waitForPrefetchMs;
      while (Date.now() < deadLine && loadId === loadIdRef.current) {
        await new Promise((r) => setTimeout(r, pollIntervalMs));
        const mem = getRoomMessagesMemory(roomId, type);
        if (mem?.length) {
          const placeholders = await getRecallPlaceholders(roomId);
          if (loadId === loadIdRef.current) {
            const merged = mergePlaceholdersWithHistory(mem, placeholders) as RcMessage[];
            setMessages(merged);
            setHasMoreHistory(mem.length >= 50);
            setLoadFailed(false);
            setLoading(false);
          }
          return;
        }
      }
    }

    let timedOut = false;
    const doLoad = async (isRetry = false): Promise<void> => {
      try {
        const list = await getRoomHistory(roomId, type, 50);
        if (loadId !== loadIdRef.current || timedOut) return;
        const placeholders = await getRecallPlaceholders(roomId);
        if (loadId !== loadIdRef.current || timedOut) return;
        const mergedFromServer = mergePlaceholdersWithHistory(list, placeholders) as RcMessage[];
        // 与当前内存中的消息做一次去重合并，避免覆盖本地刚发送但服务端历史暂时还没有的消息
        setMessages((prev) => {
          if (!prev.length) {
            setCachedRoomMessages(roomId, type, mergedFromServer);
            setRoomMessagesMemory(roomId, type, mergedFromServer);
            return mergedFromServer;
          }
          const byId = new Map<string, RcMessage>();
          for (const m of prev) byId.set(m._id, m);
          for (const m of mergedFromServer) {
            const existing = byId.get(m._id);
            if (!existing) {
              byId.set(m._id, m);
            } else {
              const existingTs = new Date(existing.ts).getTime();
              const newTs = new Date(m.ts).getTime();
              if (newTs > existingTs) byId.set(m._id, m);
            }
          }
          const mergedAll = Array.from(byId.values()).sort(
            (a, b) => new Date(b.ts).getTime() - new Date(a.ts).getTime()
          );
          setCachedRoomMessages(roomId, type, mergedAll);
          setRoomMessagesMemory(roomId, type, mergedAll);
          return mergedAll;
        });
        setHasMoreHistory(list.length >= 50);
        lastLoadHistoryAtRef.current = Date.now();
        setLoadFailed(false);
        // 仅占位无真实消息且非重试：可能是 token 未就绪，延迟重试一次
        if (!isRetry && list.length === 0 && placeholders.length > 0) {
          setTimeout(() => {
            if (loadIdRef.current !== loadId) return;
            doLoad(true);
          }, 500);
          return;
        }
      } catch {
        if (loadId === loadIdRef.current && !cached?.length) {
          setMessages([]);
          setLoadFailed(true);
        }
      } finally {
        if (loadId === loadIdRef.current) setLoading(false);
      }
    };

    const mainTimeout = new Promise<void>((resolve) => {
      setTimeout(() => {
        timedOut = true;
        resolve();
      }, LOAD_TIMEOUT_MS);
    });

    await Promise.race([doLoad(), mainTimeout]).finally(() => {
      if (loadId === loadIdRef.current) {
        setLoading(false);
        // 超时时标记加载失败（有缓存时已展示列表，ListEmpty 不显示，无需区分）
        if (timedOut) setLoadFailed(true);
      }
    });
  }, [roomId, type]);

  // 兜底：15 秒后强制结束 loading，避免极端情况下一直转圈
  useEffect(() => {
    if (!roomId || roomId === 'new' || isNewChat) return;
    const t = setTimeout(() => {
      setLoading(false);
      setLoadFailed(true);
    }, SAFETY_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [roomId, isNewChat]);

  /** 加载失败时自动重试一次（2 秒后），应对瞬时网络/代理延迟 */
  const loadFailedRetryRef = useRef(false);
  useEffect(() => {
    if (!loadFailed || !roomId || roomId === 'new' || isNewChat) return;
    if (loadFailedRetryRef.current) return;
    loadFailedRetryRef.current = true;
    const t = setTimeout(() => {
      loadHistory();
    }, 2000);
    return () => clearTimeout(t);
  }, [loadFailed, roomId, isNewChat, loadHistory]);

  /** 切换房间时重置重试标记 */
  useEffect(() => {
    loadFailedRetryRef.current = false;
  }, [roomId, type]);

  /** 上拉加载更多（更早消息）：合并撤回占位，确保加载更多时也能看到撤回记录 */
  const loadMoreHistory = useCallback(async () => {
    if (!effectiveRoomId || effectiveRoomId === 'new' || loadingMore || !hasMoreHistory || messages.length === 0) return;
    const oldestTs = messages[messages.length - 1]?.ts;
    if (!oldestTs) return;
    setLoadingMore(true);
    try {
      const list = await getRoomHistory(effectiveRoomId, type, 50, oldestTs);
      if (list.length < 50) setHasMoreHistory(false);
      const placeholders = await getRecallPlaceholders(effectiveRoomId);
      const oldestTime = new Date(oldestTs).getTime();
      const placeholdersInRange = placeholders.filter((p) => new Date(p.ts).getTime() < oldestTime);
      const merged = mergePlaceholdersWithHistory(list, placeholdersInRange) as RcMessage[];
      if (merged.length > 0) {
        setMessages((prev) => {
          const existingIds = new Set(prev.map((m) => m._id));
          const newOnes = merged.filter((m) => !existingIds.has(m._id));
          return newOnes.length > 0 ? [...prev, ...newOnes] : prev;
        });
      }
    } finally {
      setLoadingMore(false);
    }
  }, [effectiveRoomId, type, loadingMore, hasMoreHistory, messages]);

  const lastFocusedRoomRef = useRef<string | null>(null);
  /** 上次拉取 history 的时间（用于聚焦时节流，减轻 RC 429） */
  const lastLoadHistoryAtRef = useRef<number>(0);
  const HISTORY_FOCUS_THROTTLE_MS = 60 * 1000;

  // Token 预取：进入聊天页即拉取，减少 loadHistory 时的等待
  useEffect(() => {
    if (roomId && roomId !== 'new' && !isNewChat) getRcToken().catch(() => {});
  }, [roomId, isNewChat]);

  useEffect(() => {
    if (isNewChat) {
      setLoading(false);
      return;
    }
    setReadReceiptMap({}); // 切换房间时清空已读缓存
    getVoiceDurations().then((durations) => setVoiceDurationMap(durations));
    loadHistory();
    lastLoadHistoryAtRef.current = Date.now();
    if (effectiveRoomId && effectiveRoomId !== 'new') markRoomRead(effectiveRoomId);
  }, [loadHistory, roomId, effectiveRoomId, isNewChat]);

  // 消息变更时同步更新内存缓存，避免切换页面后仅展示旧缓存导致「新发消息消失」
  useEffect(() => {
    if (!effectiveRoomId || effectiveRoomId === 'new') return;
    if (!messages.length) return;
    setRoomMessagesMemory(effectiveRoomId, type, messages);
  }, [effectiveRoomId, type, messages]);

  // 重新聚焦时按节流拉取：避免频繁请求导致 RC 429，正式环境多用户更稳
  useAppFocusEffect(
    useCallback(() => {
      if (!roomId || roomId === 'new' || isNewChat) return;
      if (lastFocusedRoomRef.current === roomId) {
        const now = Date.now();
        if (now - lastLoadHistoryAtRef.current < HISTORY_FOCUS_THROTTLE_MS) return;
        loadHistory();
        lastLoadHistoryAtRef.current = now;
      } else {
        lastFocusedRoomRef.current = roomId;
      }
    }, [roomId, isNewChat, loadHistory])
  );

  // 撤回消息：有 recalledAt 且在 3 分钟内时每分钟 tick 一次，用于 3 分钟后切换为图二样式
  useEffect(() => {
    const hasRecentRecall = messages.some(
      (m) => m.t === 'recalled' && (m as RcMessage & { recalledAt?: string }).recalledAt
    );
    if (!hasRecentRecall) return;
    const t = setInterval(() => setRecallTick((v) => v + 1), 60000);
    return () => clearInterval(t);
  }, [messages]);

  // 网络状态感知（仅用 isConnected：isInternetReachable 在 Android 上常误报 false）
  useEffect(() => {
    NetInfo.fetch().then((s) => setIsOnline(s.isConnected === true));
    const unsub = NetInfo.addEventListener((state) => {
      setIsOnline(state.isConnected === true);
      if (!state.isConnected) return;
      const rid = effectiveRoomId && effectiveRoomId !== 'new' ? effectiveRoomId : null;
      processSendQueue((sentRoomId, msg) => {
        if (sentRoomId === rid) {
          setMessages((p) => {
            if (p.some((m) => m._id === msg._id)) return p;
            const next = [msg, ...p];
            if (rid) {
              const roomType = type || 'd';
              setRoomMessagesMemory(rid, roomType, next);
              setCachedRoomMessages(rid, roomType, next);
            }
            return next;
          });
          saveRecentSent(sentRoomId, msg.msg, msg.ts).catch(() => {});
        }
      }).catch(() => {});
    });
    return () => unsub();
  }, [effectiveRoomId]);

  // 打字状态：输入时发送 typing，3 秒无输入发送 not typing
  useEffect(() => {
    if (!effectiveRoomId || effectiveRoomId === 'new' || !isConnected) return;
    if (!input.trim()) {
      client.sendTyping(effectiveRoomId, false);
      return;
    }
    client.sendTyping(effectiveRoomId, true);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      typingTimeoutRef.current = null;
      client.sendTyping(effectiveRoomId, false);
    }, 3000);
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }
    };
  }, [effectiveRoomId, isConnected, client, input]);

  // 订阅对方打字状态
  useEffect(() => {
    if (!effectiveRoomId || effectiveRoomId === 'new' || !isConnected) return;
    const myUsername = `yu_${getUserId() ?? 0}`;
    const unsub = client.subscribeTyping(effectiveRoomId, (username, isTyping) => {
      if (username === myUsername) return; // 忽略自己的打字
      if (username.startsWith('yu_')) {
        const displayName = nameMapRef.current[username] || username;
        setTypingUsername(isTyping ? displayName : null);
      } else {
        setTypingUsername(isTyping ? username : null);
      }
    });
    return unsub;
  }, [effectiveRoomId, isConnected, client]);

  // 订阅房间新消息（WebSocket 实时推送）
  useEffect(() => {
    if (!effectiveRoomId || effectiveRoomId === 'new' || !isConnected) return;
    const unsub = client.subscribeRoom(effectiveRoomId, (msg) => {
      setMessages((prev) => {
        if (prev.some((m) => m._id === msg._id)) return prev;
        const next = [msg, ...prev];
        const roomType = type || 'd';
        setRoomMessagesMemory(effectiveRoomId, roomType, next);
        setCachedRoomMessages(effectiveRoomId, roomType, next);
        return next;
      });
    });
    return unsub;
  }, [effectiveRoomId, isConnected, client]);

  // 群通话来电：监听 realtime incoming call 信号
  const [incomingGroupCallData, setIncomingGroupCallData] = useState<{
    callId: number;
    mode: 'audio' | 'video';
    callerName: string;
  } | null>(null);

  useEffect(() => {
    if (!isConnected) return;
    const myUserId = getUserId();
    const unsub = client.onIncomingCall((payload) => {
      if (payload.callerId === myUserId) return;
      if (!payload.isGroupCall) {
        if ((Platform.OS as string) === 'harmony') {
          router.push({
            pathname: '/im/incoming-call',
            params: {
              callId: String(payload.callId),
              callerName: payload.callerName,
              callerId: String(payload.callerId),
              mode: payload.mode,
              conversationId: payload.conversationId,
            },
          });
        }
        return;
      }
      if (payload.conversationId !== effectiveRoomId) return;
      setIncomingGroupCallData({
        callId: payload.callId,
        mode: payload.mode,
        callerName: payload.callerName,
      });
    });
    return unsub;
  }, [isConnected, client, effectiveRoomId, router]);

  const handleDismissGroupCallBanner = useCallback(() => {
    setIncomingGroupCallData(null);
  }, []);

  const handleJoinFromBanner = useCallback(async () => {
    if (!incomingGroupCallData) return;
    const { callId, mode } = incomingGroupCallData;
    setIncomingGroupCallData(null);
    setJoiningGroupCall(true);
    try {
      const resp = await joinGroupCall(callId);
      const params = {
        type: 'call' as const,
        callId: String(resp.callId),
        roomName: resp.roomName,
        token: resp.token,
        serverUrl: resp.serverUrl,
        mode: (resp.mode === 'video' ? 'video' : 'audio') as 'audio' | 'video',
        otherName: headerName,
        isGroupCall: 'true',
        conversationId: effectiveRoomId || '',
      };
      meetingCtx?.startMeeting(params);
    } catch (e) {
      const msg = e instanceof Error ? e.message : t('im.callStartFailed');
      Alert.alert(t('common.tip'), msg);
    } finally {
      setJoiningGroupCall(false);
    }
  }, [incomingGroupCallData, headerName, effectiveRoomId, meetingCtx, t]);

  // 已读回执：私聊时拉取自己消息的已读状态（限最近 3 条 + 2s 防抖 + 15s 冷却，避免 429）
  const READ_RECEIPT_LIMIT = 3;
  const READ_RECEIPT_DEBOUNCE_MS = 2000;
  const READ_RECEIPT_COOLDOWN_MS = 15000;
  useEffect(() => {
    if (type !== 'd' || !effectiveRoomId || effectiveRoomId === 'new' || !currentRcUserId) return;
    const selfMsgIds = messages
      .filter((m) => m.u?._id === currentRcUserId)
      .slice(0, READ_RECEIPT_LIMIT)
      .map((m) => m._id);
    if (selfMsgIds.length === 0) return;
    if (readReceiptDebounceRef.current) clearTimeout(readReceiptDebounceRef.current);
    readReceiptDebounceRef.current = setTimeout(() => {
      readReceiptDebounceRef.current = null;
      const now = Date.now();
      if (
        lastReadReceiptRoomRef.current === effectiveRoomId &&
        now - lastReadReceiptTimeRef.current < READ_RECEIPT_COOLDOWN_MS
      ) return;
      lastReadReceiptRoomRef.current = effectiveRoomId;
      lastReadReceiptTimeRef.current = now;
      Promise.all(selfMsgIds.map((id) => getMessageReadReceipts(id)))
        .then((results) => {
          const next: Record<string, boolean> = {};
          results.forEach((receipts, i) => {
            const msgId = selfMsgIds[i];
            const isRead = receipts.some((r) => r.user?._id && r.user._id !== currentRcUserId);
            next[msgId] = isRead;
          });
          setReadReceiptMap((prev) => ({ ...prev, ...next }));
        })
        .catch(() => {});
    }, READ_RECEIPT_DEBOUNCE_MS);
    return () => { if (readReceiptDebounceRef.current) clearTimeout(readReceiptDebounceRef.current); };
  }, [messages, type, effectiveRoomId, currentRcUserId]);

  // 群聊时拉取成员列表，用于系统消息展示「群聊参与人」
  useEffect(() => {
    if (type !== 'p' || !roomId) return;
    Promise.all([getGroupMembers(roomId), getSimpleUserList()]).then(([res, users]) => {
      const list = (res?.members as Array<{ username?: string; name?: string }>) ?? [];
      const nameMap: Record<string, string> = {};
      users.forEach((u) => { nameMap['yu_' + u.id] = u.nickname || u.username || String(u.id); });
      const displayNames = list.map((m) => {
        const u = m.username || m.name || '';
        return nameMap[u] || m.name || m.username || u || '未知';
      });
      setGroupMemberNames(displayNames);
    });
  }, [type, roomId]);

  /** 新会话模式：首次发送（文本/图片/文件/语音）时才 createDm，不跳转，留在当前页 */
  const ensureRoomId = useCallback(async (): Promise<string | null> => {
    if (roomId && roomId !== 'new') return roomId;
    if (resolvedRoomId) return resolvedRoomId;
    if (!otherUserId || type !== 'd') return null;
    const res = await createDm(Number(otherUserId));
    if (!res?.roomId) return null;
    setResolvedRoomId(res.roomId);
    return res.roomId;
  }, [roomId, resolvedRoomId, otherUserId, type]);

  // ---------- 发送文本 ----------
  const handleSend = async () => {
    const text = input.trim();
    if (!text || sending) return;
    if (!isOnline) {
      Alert.alert(t('common.tip'), t('im.networkUnavailable'));
      return;
    }
    setSending(true);
    setInput('');
    try {
      const rid = await ensureRoomId();
      if (!rid) {
        Alert.alert(t('common.tip'), t('im.imNotReady'));
        setInput(text);
        return;
      }
      let textToSend = text;
      if (quotedMsg) {
        const q = quotedMsg.msg?.slice(0, 50) || '[引用]';
        textToSend = `「引用」${q}${(quotedMsg.msg?.length ?? 0) > 50 ? '…' : ''}\n\n${text}`;
        setQuotedMsg(null);
      }
      const msg = await sendMessage(rid, textToSend);
      if (msg) {
        setMessages((p) => {
          const next = [msg, ...p];
          const roomType = type || 'd';
          setRoomMessagesMemory(rid, roomType, next);
          setCachedRoomMessages(rid, roomType, next);
          return next;
        });
        clearDraft(rid);
        if (otherUserId) clearDraft(`new:${otherUserId}`);
        saveRecentSent(rid, textToSend, msg.ts);
      } else {
        addToSendQueue(rid, textToSend).catch(() => {});
        setInput('');
        Alert.alert(t('common.tip'), t('im.addedToQueue'));
      }
    } finally {
      setSending(false);
    }
  };

  // ---------- 上传后追加 ----------
  const appendUploaded = (msg: RcMessage | null, rid?: string) => {
    if (msg) {
      setMessages((p) => {
        const next = [msg, ...p];
        const roomRidInner = rid ?? (effectiveRoomId !== 'new' ? effectiveRoomId : null);
        if (roomRidInner) {
          const roomType = type || 'd';
          setRoomMessagesMemory(roomRidInner, roomType, next);
          setCachedRoomMessages(roomRidInner, roomType, next);
        }
        return next;
      });
      const roomRid = rid ?? (effectiveRoomId !== 'new' ? effectiveRoomId : null);
      if (roomRid) {
        const preview = msg.msg?.trim() || (msg.attachments?.some((a) => a.image_url) ? t('im.imageLabel') : t('im.fileLabel'));
        saveRecentSent(roomRid, preview, msg.ts);
        if (isNewChat) {
          setRoomMessagesMemory(roomRid, 'd', [msg]);
          setCachedRoomMessages(roomRid, 'd', [msg]);
        }
      }
    } else {
      loadHistory();
    }
  };

  const onUploadProgress = useCallback((loaded: number, total: number) => {
    if (total > 0) {
      setUploadProgress(Math.round((loaded / total) * 100));
    }
  }, []);

  // ---------- 图片选择 ----------
  const handlePickImage = async () => {
    setShowPanel(false);
    const rid = await ensureRoomId();
    if (!rid) {
      Alert.alert(t('common.tip'), t('im.imNotReadySendFirst'));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const a = result.assets[0];
    setSending(true);
    setUploadProgress(0);
    try {
      const msg = await uploadFile(rid, a.uri, a.fileName || 'image.jpg', (a as { mimeType?: string }).mimeType || 'image/jpeg', undefined, onUploadProgress);
      appendUploaded(msg, rid);
    } catch {
      Alert.alert(t('common.tip'), t('im.imageUploadFailed'));
    } finally {
      setSending(false);
      setUploadProgress(0);
    }
  };

  // ---------- 拍摄 ----------
  const handleCamera = async () => {
    setShowPanel(false);
    const rid = await ensureRoomId();
    if (!rid) {
      Alert.alert(t('common.tip'), t('im.imNotReadySendFirst'));
      return;
    }
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(t('common.tip'), t('im.cameraPermission'));
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.8 });
    if (result.canceled || !result.assets?.[0]) return;
    const a = result.assets[0];
    setSending(true);
    setUploadProgress(0);
    try {
      const msg = await uploadFile(rid, a.uri, a.fileName || `photo_${Date.now()}.jpg`, (a as { mimeType?: string }).mimeType || 'image/jpeg', undefined, onUploadProgress);
      appendUploaded(msg, rid);
    } catch {
      Alert.alert(t('common.tip'), t('im.captureFailed'));
    } finally {
      setSending(false);
      setUploadProgress(0);
    }
  };

  // ---------- 文件选择 ----------
  const handlePickFile = async () => {
    setShowPanel(false);
    const rid = await ensureRoomId();
    if (!rid) {
      Alert.alert(t('common.tip'), t('im.imNotReadySendFirst'));
      return;
    }
    try {
      const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
      if (result.canceled || !result.assets?.[0]) return;
      const a = result.assets[0];
      setSending(true);
      setUploadProgress(0);
      const msg = await uploadFile(rid, a.uri, a.name || 'file', a.mimeType || 'application/octet-stream', undefined, onUploadProgress);
      appendUploaded(msg, rid);
    } catch {
      Alert.alert(t('common.tip'), t('im.fileUploadFailed'));
    } finally {
      setSending(false);
      setUploadProgress(0);
    }
  };

  // ---------- 语音录制 ----------
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(audioRecorder, 500);
  const [isRecording, setIsRecording] = useState(false);
  const isRecordingRef = useRef(false);
  const recordDurationSec = Math.round((recorderState.durationMillis || 0) / 1000);

  const [voiceMode, setVoiceMode] = useState(false);

  const handleVoiceToggle = async () => {
    if (voiceMode) {
      setVoiceMode(false);
      setTimeout(() => inputRef.current?.focus(), 100);
      return;
    }
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(t('common.tip'), t('im.micPermissionForRecord'));
      return;
    }
    Keyboard.dismiss();
    setShowPanel(false);
    setVoiceMode(true);
  };

  const handleVoicePressIn = async () => {
    isRecordingRef.current = true;
    setIsRecording(true);
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      if (!isRecordingRef.current) return;
      await audioRecorder.prepareToRecordAsync();
      if (!isRecordingRef.current) return;
      audioRecorder.record();
    } catch {
      isRecordingRef.current = false;
      setIsRecording(false);
    }
  };

  const handleVoicePressOut = async () => {
    if (!isRecordingRef.current) return;
    isRecordingRef.current = false;
    setIsRecording(false);
    const rid = await ensureRoomId();
    if (!rid) {
      Alert.alert(t('common.tip'), t('im.imNotReadySendFirst'));
      return;
    }
    try {
      await audioRecorder.stop();
      const uri = audioRecorder.uri;
      if (!uri) return;
      const dur = Math.round((recorderState.durationMillis || 0) / 1000);
      if (dur < 1) {
        Alert.alert(t('common.tip'), t('im.recordTooShort'));
        return;
      }
      if (dur > 60) {
        Alert.alert(t('common.tip'), t('im.voiceMax60'));
        return;
      }
      setSending(true);
      setUploadProgress(0);
      const msg = await uploadFile(rid, uri, `voice_${Date.now()}.m4a`, 'audio/mp4', `${dur}"`, onUploadProgress);
      if (msg?._id) {
        setVoiceDurationMap((prev) => {
          const next = { ...prev, [msg._id]: dur };
          saveVoiceDurations(next).catch(() => {});
          return next;
        });
      }
      appendUploaded(msg, rid);
    } catch {
      Alert.alert(t('common.tip'), t('im.voiceSendFailed'));
    } finally {
      setSending(false);
      setUploadProgress(0);
    }
  };

  // ---------- 长按菜单：复制 / 转发 / 删除 / 多选 / 引用 ----------
  const closeMenu = useCallback(() => {
    setLongPressMsg(null);
    setMenuPosition(null);
  }, []);

  const handleCopy = useCallback(async () => {
    const msg = longPressMsg;
    closeMenu();
    if (!msg) return;
    let text = msg.msg || '';
    if (msg.attachments?.length) {
      const parts = msg.attachments.map((a) => a.description || a.title || t('im.attachmentLabel'));
      if (text) text += '\n' + parts.join('\n');
      else text = parts.join('\n');
    }
    if (!text.trim()) {
      Alert.alert(t('common.tip'), t('im.noTextToCopy'));
      return;
    }
    try {
      const { setStringAsync } = await import('@/src/platform/clipboard');
      await setStringAsync(text.trim());
    } catch {
      Alert.alert(t('common.tip'), t('im.copyFailed'));
    }
  }, [longPressMsg, closeMenu, t]);

  const handleForward = useCallback(() => {
    const msg = longPressMsg;
    closeMenu();
    if (!msg) return;
    const rcUsername = msg.u?.username ?? '';
    setPendingForwardPayload({
      messages: [{
        msg: extractForwardText(msg),
        attachments: msg.attachments,
        u: msg.u,
        avatar: avatarMapRef.current[rcUsername] || undefined,
      }],
    });
    router.push('/im/forward');
  }, [longPressMsg, closeMenu, router]);

  const handleDelete = useCallback(async () => {
    const msg = longPressMsg;
    closeMenu();
    if (!msg || !roomId || roomId === 'new') return;
    const self = msg.u?._id === currentRcUserId;
    if (!self) {
      Alert.alert(t('common.tip'), t('im.onlyDeleteOwn'));
      return;
    }
    if (!isOnline) {
      Alert.alert(t('common.tip'), t('im.networkUnavailable'));
      return;
    }
    try {
      const ok = await deleteMessage(msg._id, roomId);
      if (ok) setMessages((p) => p.filter((m) => m._id !== msg._id));
    } catch (e) {
      const msgText = e instanceof Error && e.message && e.message !== 'DELETE_FAILED' ? e.message : t('im.deleteFailed');
      Alert.alert(t('common.tip'), msgText);
    }
  }, [longPressMsg, closeMenu, roomId, currentRcUserId, isOnline]);

  const handleMultiSelect = useCallback(() => {
    const msg = longPressMsg;
    closeMenu();
    if (!msg) return;
    setMultiSelectMode(true);
    setSelectedMsgIds(new Set([msg._id]));
  }, [longPressMsg, closeMenu]);

  /** 多选时根据当前可见范围取消勾选范围外的消息；按钮下面的消息（index < minVis）一律取消 */
  const trimSelectionToVisibleRange = useCallback(() => {
    if (!multiSelectModeRef.current || selectedMsgIdsRef.current.size === 0 || messages.length === 0) return;
    const indices = viewableIndicesRef.current;
    if (indices.size === 0) return;
    const selectedIndices = messages
      .map((m, i) => (selectedMsgIdsRef.current.has(m._id) ? i : -1))
      .filter((i) => i >= 0);
    if (selectedIndices.length === 0) return;
    const minSel = Math.min(...selectedIndices);
    const maxSel = Math.max(...selectedIndices);
    const minVis = Math.min(...indices);
    const minI = Math.max(Math.min(minSel, minVis), minVis);
    const maxI = Math.max(maxSel, minVis);
    const keep = new Set<string>();
    for (let i = minI; i <= maxI; i++) {
      if (messages[i] && selectedMsgIdsRef.current.has(messages[i]._id)) keep.add(messages[i]._id);
    }
    setSelectedMsgIds((prev) => {
      if (prev.size === keep.size && [...prev].every((id) => keep.has(id))) return prev;
      return keep;
    });
  }, [messages]);

  const trimSelectionRef = useRef(trimSelectionToVisibleRange);
  trimSelectionRef.current = trimSelectionToVisibleRange;
  const viewabilityConfigRef = useRef({ itemVisiblePercentThreshold: 60 });

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: Array<{ index: number | null }> }) => {
      viewableIndicesRef.current = new Set(
        viewableItems.map((v) => v.index).filter((i): i is number => i != null)
      );
      trimSelectionRef.current();
    }
  ).current;

  /** 选择到这里：只选勾选消息与按钮位置之间的消息；按钮下面的消息（index < minVis）一律取消勾选（列表 inverted，index 0=最新，minVis=底部可见） */
  const handleSelectToHere = useCallback(() => {
    if (selectedMsgIds.size === 0 || viewableIndicesRef.current.size === 0 || messages.length === 0) return;
    const selectedIndices = messages
      .map((m, i) => (selectedMsgIds.has(m._id) ? i : -1))
      .filter((i) => i >= 0);
    if (selectedIndices.length === 0) return;
    const minSel = Math.min(...selectedIndices);
    const maxSel = Math.max(...selectedIndices);
    const minVis = Math.min(...viewableIndicesRef.current);
    const minI = Math.max(Math.min(minSel, minVis), minVis);
    const maxI = Math.max(maxSel, minVis);
    const next = new Set<string>();
    for (let i = minI; i <= maxI; i++) {
      if (messages[i]) next.add(messages[i]._id);
    }
    setSelectedMsgIds(next);
  }, [messages, selectedMsgIds]);

  const handleQuote = useCallback(() => {
    const msg = longPressMsg;
    closeMenu();
    if (!msg) return;
    setQuotedMsg(msg);
    setTimeout(() => inputRef.current?.focus(), 100);
  }, [longPressMsg, closeMenu]);

  /** 语音消息转文字 */
  const handleVoiceToText = useCallback(async () => {
    const msg = longPressMsg;
    closeMenu();
    if (!msg?.attachments?.length) return;
    const audioAtt = msg.attachments.find((a) => a.audio_url);
    if (!audioAtt?.audio_url) return;
    const msgId = msg._id;
    setVoiceTranscriptionMap((p) => ({ ...p, [msgId]: 'loading' }));
    try {
      const fullUrl = getRcFileProxyUrl(audioAtt.audio_url, getToken() ?? undefined);
      const text = await recognizeSpeechByUrl(fullUrl);
      setVoiceTranscriptionMap((p) => ({ ...p, [msgId]: text?.trim() || '' }));
    } catch (e) {
      setVoiceTranscriptionMap((p) => ({ ...p, [msgId]: '' }));
      Alert.alert(t('common.tip'), e instanceof Error ? e.message : t('im.voiceToTextFailed'));
    }
  }, [longPressMsg, closeMenu]);

  /** 取消语音转文字（隐藏已转写的文本） */
  const handleCancelVoiceToText = useCallback(() => {
    const msg = longPressMsg;
    closeMenu();
    if (!msg) return;
    setVoiceTranscriptionMap((p) => {
      const next = { ...p };
      delete next[msg._id];
      return next;
    });
  }, [longPressMsg, closeMenu]);

  /** 从消息中提取可编辑的文本（用于撤回后重新编辑） */
  const getMessageEditableText = useCallback((m: RcMessage): string => {
    let text = m.msg || '';
    if (m.attachments?.length) {
      const parts = m.attachments.map((a) => a.description || a.title || t('im.attachmentLabel'));
      if (text) text += '\n' + parts.join('\n');
      else text = parts.join('\n');
    }
    return text;
  }, [t]);

  const handleRecall = useCallback(async () => {
    const msg = longPressMsg;
    closeMenu();
    if (!msg || !roomId || roomId === 'new') return;
    if (!isOnline) {
      Alert.alert(t('common.tip'), t('im.networkUnavailable'));
      return;
    }
    const originalText = getMessageEditableText(msg);
    try {
      const ok = await deleteMessage(msg._id, roomId);
      if (ok) {
        const placeholder: RecallPlaceholder = {
          _id: `recall_${msg._id}`,
          t: 'recalled',
          msg: originalText,
          ts: msg.ts,
          u: msg.u,
          recalledAt: new Date().toISOString(),
        };
        setMessages((p) => p.map((m) => (m._id === msg._id ? placeholder : m)));
        await saveRecallPlaceholder(roomId, placeholder);
        const { clearRecentSent } = await import('@/src/utils/imRecentSent');
        await clearRecentSent(roomId);
        const { notifyMessageRecalled } = await import('@/src/utils/imRecallNotify');
        notifyMessageRecalled(roomId);
      } else {
        Alert.alert(t('common.tip'), t('im.recallFailed'));
      }
    } catch {
      Alert.alert(t('common.tip'), t('im.recallFailed'));
    }
  }, [longPressMsg, closeMenu, roomId, isOnline, getMessageEditableText]);

  /** 点击「重新编辑」：将撤回的消息内容填入输入框并聚焦 */
  const handleReEdit = useCallback((recalledText: string) => {
    setInput(recalledText);
    setTimeout(() => inputRef.current?.focus(), 100);
  }, []);

  const handleEditConfirm = useCallback(async () => {
    const msg = editMsg;
    if (!msg || !roomId || roomId === 'new') return;
    const text = editText.trim();
    if (!text) {
      Alert.alert(t('common.tip'), t('im.enterEditContent'));
      return;
    }
    if (text === (msg.msg || '')) {
      setEditMsg(null);
      setEditText('');
      return;
    }
    if (!isOnline) {
      Alert.alert(t('common.tip'), t('im.networkUnavailable'));
      return;
    }
    try {
      const updated = await updateMessage(msg._id, roomId, text);
      setEditMsg(null);
      setEditText('');
      if (updated) {
        setMessages((p) =>
          p.map((m) => (m._id === msg._id ? { ...m, msg: text, editedAt: updated.editedAt ?? m.editedAt } : m))
        );
      } else {
        Alert.alert(t('common.tip'), t('im.editFailed'));
      }
    } catch {
      Alert.alert(t('common.tip'), t('im.editFailed'));
    }
  }, [editMsg, editText, roomId, isOnline]);

  // ---------- 音频播放 ----------
  const [playingUrl, setPlayingUrl] = useState<string | null>(null);
  const playerRef = useRef<ReturnType<typeof createAudioPlayer> | null>(null);
  const playStopTimersRef = useRef<{ interval?: ReturnType<typeof setInterval>; timeout?: ReturnType<typeof setTimeout> }>({});
  /** 播放时一二三竖杠循环动画（0/1/2 对应 1/2/3 根竖杠） */
  const [voicePlayFrame, setVoicePlayFrame] = useState(0);
  useEffect(() => {
    if (!playingUrl) {
      setVoicePlayFrame(0);
      return;
    }
    const t = setInterval(() => {
      setVoicePlayFrame((prev) => (prev + 1) % 3);
    }, 320);
    return () => clearInterval(t);
  }, [playingUrl]);

  const stopPlayback = useCallback((player: ReturnType<typeof createAudioPlayer> | null) => {
    const timers = playStopTimersRef.current;
    if (timers.interval) clearInterval(timers.interval);
    if (timers.timeout) clearTimeout(timers.timeout);
    playStopTimersRef.current = {};
    setPlayingUrl(null);
    if (player) {
      try { player.remove(); } catch { /* ignore */ }
    }
    playerRef.current = null;
  }, []);

  /** 构建 RC 文件 URL（走后端代理） */
  const getAuthenticatedUrl = (path: string): string => getRcFileUrl(path);

  const playAudio = async (url: string, msgId?: string) => {
    try {
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      const fullUrl = getAuthenticatedUrl(url);
      if (playerRef.current) {
        const prev = playerRef.current;
        playerRef.current = null;
        try { prev.remove(); } catch { /* ignore */ }
      }
      const timers = playStopTimersRef.current;
      if (timers.interval) clearInterval(timers.interval);
      if (timers.timeout) clearTimeout(timers.timeout);
      playStopTimersRef.current = {};

      setPlayingUrl(fullUrl);
      const player = createAudioPlayer(fullUrl);
      playerRef.current = player;
      player.play();

      if (msgId) {
        const trySetDuration = setInterval(() => {
          const d = (player as { duration?: number }).duration ?? (player as { currentStatus?: { duration?: number } }).currentStatus?.duration ?? 0;
          if (d > 0) {
            const sec = Math.round(d);
            setVoiceDurationMap((prev) => {
              const next = { ...prev, [msgId]: sec };
              saveVoiceDurations(next).catch(() => {});
              return next;
            });
            clearInterval(trySetDuration);
          }
        }, 300);
        setTimeout(() => clearInterval(trySetDuration), 8000);
      }

      const iv = setInterval(() => {
        const current = player.currentTime ?? 0;
        const duration = (player as { duration?: number }).duration ?? (player as { currentStatus?: { duration?: number } }).currentStatus?.duration ?? 0;
        const ended = (!player.playing && current > 0) || (duration > 0 && current >= Math.max(0, duration - 0.2));
        if (ended) {
          stopPlayback(player);
        }
      }, 150);

      const maxMs = 62000;
      const timeout = setTimeout(() => {
        stopPlayback(player);
      }, maxMs);
      playStopTimersRef.current = { interval: iv, timeout };

      const eventName = 'playbackStatusUpdate';
      if (typeof (player as { addListener?: (e: string, cb: (s: { didJustFinish?: boolean; playing?: boolean; currentTime?: number }) => void) => { remove: () => void } }).addListener === 'function') {
        const sub = (player as { addListener: (e: string, cb: (s: { didJustFinish?: boolean; playing?: boolean; currentTime?: number }) => void) => { remove: () => void } }).addListener(eventName, (status: { didJustFinish?: boolean; playing?: boolean; currentTime?: number }) => {
          if (status.didJustFinish === true || (Number(status.currentTime) > 0 && status.playing === false)) {
            sub.remove();
            stopPlayback(player);
          }
        });
      }
    } catch {
      setPlayingUrl(null);
    }
  };

  useEffect(() => {
    return () => {
      playerRef.current?.remove();
    };
  }, []);

  // ---------- 底部面板 & 键盘 ----------
  const [showPanel, setShowPanel] = useState(false);
  const [showEmojiPanel, setShowEmojiPanel] = useState(false);
  const [showCallTypeSheet, setShowCallTypeSheet] = useState(false);
  const [callStarting, setCallStarting] = useState(false);

  useEffect(() => {
    const ev = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const sub = Keyboard.addListener(ev, () => {
      setShowPanel(false);
      setShowEmojiPanel(false);
    });
    return () => sub.remove();
  }, []);

  const handlePlusPress = () => {
    if (showPanel) {
      setShowPanel(false);
    } else {
      Keyboard.dismiss();
      setShowEmojiPanel(false);
      setShowPanel(true);
    }
  };

  const handleEmojiToggle = useCallback(() => {
    setShowEmojiPanel((prev) => {
      if (prev) return false;
      Keyboard.dismiss();
      setShowPanel(false);
      return true;
    });
  }, []);

  /** 点击空白区域：收起键盘与面板，取消表情/加号选中状态 */
  const dismissPanels = useCallback(() => {
    Keyboard.dismiss();
    setShowPanel(false);
    setShowEmojiPanel(false);
  }, []);

  const onEmojiPress = (emoji: string) => {
    setInput((prev) => {
      const next = prev + emoji;
      return next.length > 2000 ? prev : next;
    });
  };

  // ---------- 图片预览 ----------
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // ---------- RC 文件工具（全部走后端代理，不直连 RC） ----------
  const getRcFileUrl = (path?: string): string => {
    if (!path) return '';
    return getRcFileProxyUrl(path, getToken() ?? undefined);
  };
  const getRcImageSource = (path?: string) => {
    const uri = getRcFileUrl(path);
    if (!uri) return undefined;
    return { uri }; // 代理 URL 已含 token，无需 headers
  };

  const isSelf = (m: RcMessage) => m.u?._id === currentRcUserId;

  // ═══════════════════════════════════════════════════
  // 渲染：消息气泡
  // ═══════════════════════════════════════════════════

  const renderMessage = ({ item, index }: { item: RcMessage; index: number }) => {
    const showTime = needTimeDivider(messages, index);

    // 系统消息：仅建群时显示「群聊参与人：xxx」；改群名等其它系统消息不展示
    if (item.t) {
      if (item.t === 'room_created') {
        const systemText =
          groupMemberNames.length > 0
            ? t('im.groupMembersFormat', { names: groupMemberNames.join('、') })
            : t('im.groupCreated');
        return (
          <View>
            {showTime && (
              <View style={s.timeDivider}>
                <Text style={s.timeDividerText}>{formatTimeDivider(item.ts, t)}</Text>
              </View>
            )}
            <View style={s.systemMsgWrap}>
              <Text style={s.systemMsgText}>{systemText}</Text>
            </View>
          </View>
        );
      }
      if (item.t === 'recalled') {
        const recalledAt = (item as RcMessage & { recalledAt?: string }).recalledAt;
        const within3Min = recalledAt && Date.now() - new Date(recalledAt).getTime() <= RECALL_EDIT_MAX_AGE_MS;
        return (
          <View>
            {showTime && (
              <View style={s.timeDivider}>
                <Text style={s.timeDividerText}>{formatTimeDivider(item.ts, t)}</Text>
              </View>
            )}
            <View style={[s.systemMsgWrap, { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' }]}>
              <Text style={s.systemMsgText}>{t('im.recallMessage')}</Text>
              {within3Min && (
                <>
                  <Text style={s.systemMsgText}> </Text>
                  <Pressable onPress={() => handleReEdit(item.msg || '')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Text style={s.recallReEditText}>{t('im.reEdit')}</Text>
                  </Pressable>
                </>
              )}
            </View>
          </View>
        );
      }
      if (item.t === 'group_call_started') {
        const extra = item.extra;
        const gcCallId = Number(extra?.callId ?? 0);
        const gcMode = extra?.mode === 'video' ? 'video' : 'audio';
        const callerName = item.u?.name || item.u?.username || '?';
        const ended = endedCallIds.has(gcCallId);
        return (
          <View>
            {showTime && (
              <View style={s.timeDivider}>
                <Text style={s.timeDividerText}>{formatTimeDivider(item.ts, t)}</Text>
              </View>
            )}
            {ended ? (
              <View style={[s.groupCallCard, { opacity: 0.6 }]}>
                <View style={s.groupCallCardIcon}>
                  <IconIon name={gcMode === 'video' ? 'videocam' : 'call'} size={24} color="#999" />
                </View>
                <View style={s.groupCallCardContent}>
                  <Text style={[s.groupCallCardTitle, { color: '#999' }]}>{t('im.groupCallEnded')}</Text>
                  <Text style={s.groupCallCardSub}>{callerName} {t('im.initiated')}</Text>
                </View>
              </View>
            ) : (
              <Pressable
                style={s.groupCallCard}
                onPress={() => handleJoinGroupCall(gcCallId, gcMode)}
              >
                <View style={s.groupCallCardIcon}>
                  <IconIon name={gcMode === 'video' ? 'videocam' : 'call'} size={24} color="#07c160" />
                </View>
                <View style={s.groupCallCardContent}>
                  <Text style={s.groupCallCardTitle}>
                    {gcMode === 'video' ? t('im.groupVideoCallInProgress') : t('im.groupCallInProgress')}
                  </Text>
                  <Text style={s.groupCallCardSub}>
                    {callerName} {t('im.initiated')}
                  </Text>
                </View>
                <IconIon name="chevron-forward" size={18} color="#999" />
              </Pressable>
            )}
          </View>
        );
      }
      if (item.t === 'group_call_ended') {
        return (
          <View>
            {showTime && (
              <View style={s.timeDivider}>
                <Text style={s.timeDividerText}>{formatTimeDivider(item.ts, t)}</Text>
              </View>
            )}
            <View style={s.systemMsgWrap}>
              <Text style={s.systemMsgText}>{t('im.groupCallEnded')}</Text>
            </View>
          </View>
        );
      }
      if (item.t === 'call_started') {
        const extra = item.extra;
        const callMode = extra?.mode === 'video' ? 'video' : 'audio';
        const callerName = item.u?.name || item.u?.username || '?';
        const callLabel = callMode === 'video' ? t('im.videoCallMsg') : t('im.voiceCallMsg');
        const cId = Number(extra?.callId ?? 0);
        const ended = endedCallIds.has(cId);
        return (
          <View>
            {showTime && (
              <View style={s.timeDivider}>
                <Text style={s.timeDividerText}>{formatTimeDivider(item.ts, t)}</Text>
              </View>
            )}
            <View style={[s.groupCallCard, ended && { opacity: 0.6 }]}>
              <View style={s.groupCallCardIcon}>
                <IconIon name={callMode === 'video' ? 'videocam' : 'call'} size={24} color={ended ? '#999' : '#07c160'} />
              </View>
              <View style={s.groupCallCardContent}>
                <Text style={[s.groupCallCardTitle, ended && { color: '#999' }]}>
                  {ended ? t('im.callEnded') : callLabel}
                </Text>
                <Text style={s.groupCallCardSub}>{callerName} {t('im.initiated')}</Text>
              </View>
            </View>
          </View>
        );
      }
      if (item.t === 'call_ended') {
        return null;
      }
      if (item.t === 'call_missed') {
        const extra = item.extra;
        const callMode = extra?.mode === 'video' ? 'video' : 'audio';
        const callerName = item.u?.name || item.u?.username || '?';
        return (
          <View>
            {showTime && (
              <View style={s.timeDivider}>
                <Text style={s.timeDividerText}>{formatTimeDivider(item.ts, t)}</Text>
              </View>
            )}
            <View style={[s.groupCallCard, { opacity: 0.6 }]}>
              <View style={s.groupCallCardIcon}>
                <IconIon name={callMode === 'video' ? 'videocam' : 'call'} size={24} color="#999" />
              </View>
              <View style={s.groupCallCardContent}>
                <Text style={[s.groupCallCardTitle, { color: '#999' }]}>{t('im.callMissed')}</Text>
                <Text style={s.groupCallCardSub}>{callerName} {t('im.initiated')}</Text>
              </View>
            </View>
          </View>
        );
      }
      if (item.t === 'meeting_invite') {
        const extra = item.extra;
        const meetingId = Number(extra?.meetingId ?? 0);
        const inviterName = (extra?.inviterName as string) || item.u?.name || item.u?.username || '?';
        const meetingTitle = (extra?.meetingTitle as string) || t('im.meeting');
        const inviterId = Number(extra?.inviterId ?? 0);
        return (
          <View>
            {showTime && (
              <View style={s.timeDivider}>
                <Text style={s.timeDividerText}>{formatTimeDivider(item.ts, t)}</Text>
              </View>
            )}
            <Pressable
              style={s.groupCallCard}
              onPress={() => {
                if (meetingId > 0) {
                  router.push({
                    pathname: '/meeting/online-detail',
                    params: { id: String(meetingId), invitedBy: inviterId > 0 ? String(inviterId) : undefined },
                  });
                }
              }}
            >
              <View style={s.groupCallCardIcon}>
                <IconIon name="videocam" size={24} color="#1890ff" />
              </View>
              <View style={s.groupCallCardContent}>
                <Text style={s.groupCallCardTitle}>{t('im.meetingInviteTitle')}</Text>
                <Text style={s.groupCallCardSub}>
                  {inviterName} {t('im.invitedToJoinMeetingShort', { title: meetingTitle })}
                </Text>
              </View>
              {meetingId > 0 && (
                <Text style={s.meetingInviteJoinText}>{t('im.joinMeeting')}</Text>
              )}
            </Pressable>
          </View>
        );
      }
      return null;
    }

    const self = isSelf(item);
    const senderName = item.u?.name || item.u?.username || '?';
    const color = avatarColor(senderName);
    const initial = senderName.charAt(0);

    const imageAtts = item.attachments?.filter((a) => a.image_url) ?? [];
    const audioAtts = item.attachments?.filter((a) => a.audio_url) ?? [];
    const fileAtts =
      item.attachments?.filter((a) => a.title_link && !a.image_url && !a.audio_url) ?? [];
    const hasAttachments = imageAtts.length > 0 || audioAtts.length > 0 || fileAtts.length > 0;
    const hasText = !!(item.msg && String(item.msg).trim()) && !hasAttachments;
    /** 空消息（无文本无附件）不渲染，避免显示空白气泡 */
    if (!hasText && !hasAttachments) return null;

    // 头像：有系统用户真实头像则显示，否则显示姓名首字
    const rcUsername = item.u?.username || '';
    const avatarUri = avatarMapRef.current[rcUsername] || null;
    const AvatarView = avatarUri ? (
      <Image source={{ uri: avatarUri }} style={s.avatarImg} />
    ) : (
      <View style={[s.avatar, { backgroundColor: color }]}>
        <Text style={s.avatarText}>{initial}</Text>
      </View>
    );
    // 头像可点击进入用户资料：对方仅芋道用户 yu_<id>，自己进自己的资料页
    const yudaoIdFromRc = rcUsername.startsWith('yu_') ? parseInt(rcUsername.slice(3), 10) : null;
    const myId = getUserId();
    const profileTargetId = self ? (myId ?? null) : (typeof yudaoIdFromRc === 'number' && !Number.isNaN(yudaoIdFromRc) ? yudaoIdFromRc : null);
    const canGoProfile = profileTargetId != null;
    const AvatarWrap = canGoProfile ? (
      <Pressable onPress={() => router.push({ pathname: `/contact-detail/${profileTargetId}`, params: effectiveRoomId && effectiveRoomId !== 'new' ? { fromRoomId: effectiveRoomId, fromRoomType: type, fromRoomName: headerName } : {} })}>{AvatarView}</Pressable>
    ) : (
      AvatarView
    );

    // 群聊：仅他人消息在头像上方显示昵称，与气泡上边对齐；自己发的不显示昵称
    const isGroup = type === 'p';
    const showSenderName = isGroup && !self;
    const displayName = showSenderName
      ? (nameMapRef.current[rcUsername] || item.u?.name || item.u?.username || '?')
      : '';
    // 群聊样式对齐微信：头像单独占一列，昵称显示在气泡上方
    const AvatarBlock = (
      <View style={s.avatarCol}>
        {AvatarWrap}
      </View>
    );

    const isSelected = multiSelectMode && selectedMsgIds.has(item._id);
    const handleMsgLongPress = (e?: { nativeEvent?: { pageX?: number; pageY?: number; locationX?: number; locationY?: number } }) => {
      if (multiSelectMode) return;
      setLongPressMsg(item);
      const pageX = e?.nativeEvent?.pageX;
      const pageY = e?.nativeEvent?.pageY;
      const locY = e?.nativeEvent?.locationY ?? 0;
      if (pageX != null && pageY != null && pageY > 0) {
        const bubbleTop = pageY - locY;
        setMenuPosition({ x: pageX, y: bubbleTop, w: 0, h: 0 });
      } else {
        setMenuPosition(null);
      }
    };
    const toggleSelect = () => {
      if (!multiSelectMode) return;
      setSelectedMsgIds((prev) => {
        const next = new Set(prev);
        if (next.has(item._id)) next.delete(item._id);
        else next.add(item._id);
        return next;
      });
    };

    return (
      <View>
        {/* 时间分割线 */}
        {showTime && (
          <View style={s.timeDivider}>
            <Text style={s.timeDividerText}>{formatTimeDivider(item.ts, t)}</Text>
          </View>
        )}

        {/* 消息行：群聊时昵称与气泡顶部对齐；多选模式下可点击切换选中 */}
        <Pressable
          style={[
            s.msgRow,
            self && s.msgRowSelf,
            isGroup && !self && s.msgRowGroupOther,
            isSelected && s.msgRowSelected,
            multiSelectMode && s.msgRowMultiSelect,
          ]}
          onPress={multiSelectMode ? toggleSelect : undefined}
        >
          {!self && AvatarBlock}

          <Pressable
            style={[s.msgContent, self && s.msgContentSelf]}
            onPress={multiSelectMode ? toggleSelect : undefined}
            onLongPress={handleMsgLongPress}
            delayLongPress={400}
          >
            {/* 群聊他人：昵称显示在气泡上方 */}
            {showSenderName && (
              <Text style={s.senderName} numberOfLines={1}>{displayName}</Text>
            )}
            {/* 文本气泡（作为首个内容时用于菜单定位测量） */}
            {hasText && (
              <View
                ref={(r) => { if (r) (msgMeasureRef.current as Record<string, unknown>)[item._id] = r; }}
                collapsable={false}
                style={[s.bubble, self ? s.bubbleSelf : s.bubbleOther]}
              >
                <Text style={s.bubbleText}>{item.msg}</Text>
              </View>
            )}

            {/* 图片（仅图片无文本时，首图用于菜单定位测量） */}
            {imageAtts.map((att, i) => {
              const src = getRcImageSource(att.image_url);
              if (!src) return null;
              const isFirst = !hasText && i === 0;
              return (
                <Pressable
                  key={`img-${i}`}
                  ref={isFirst ? (r) => { if (r) (msgMeasureRef.current as Record<string, unknown>)[item._id] = r; } : undefined}
                  {...(isFirst && { collapsable: false })}
                  onPress={multiSelectMode ? toggleSelect : () => setPreviewUrl(getRcFileUrl(att.image_url))}
                  onLongPress={handleMsgLongPress}
                  delayLongPress={400}
                  style={!isFirst && { marginTop: 4 }}
                >
                  <Image source={src} style={s.imgAtt} resizeMode="cover" />
                </Pressable>
              );
            })}

            {/* 语音（图二风格：浅绿气泡 + 时长 + 波形图标，右侧头像由 AvatarBlock 渲染） */}
            {audioAtts.map((att, i) => {
              const full = getAuthenticatedUrl(att.audio_url!);
              const playing = playingUrl === full;
              const isFirstContent = !hasText && imageAtts.length === 0 && i === 0;
              const transcription = voiceTranscriptionMap[item._id];
              const raw = (att.description?.trim() || item.msg?.trim() || '').trim();
              const fromDesc = (() => {
                if (!raw || raw === '语音消息') return null;
                const num = raw.replace(/["''秒s]/g, '').trim();
                const n = parseInt(num, 10);
                if (!Number.isNaN(n) && n >= 0) return `${n}"`;
                return null;
              })();
              const durationSec = voiceDurationMap[item._id] ?? (fromDesc != null ? parseInt(String(fromDesc).replace(/"/g, ''), 10) : 0);
              const durationLabel = fromDesc ?? (voiceDurationMap[item._id] != null ? `${voiceDurationMap[item._id]}"` : '0"');
              const cappedSec = Math.min(Number.isNaN(durationSec) ? 0 : Math.max(0, durationSec), 60);
              const bubbleWidth = 80 + cappedSec * 3;
              return (
                <View key={`aud-${i}`} style={!hasText && imageAtts.length === 0 && i === 0 ? undefined : { marginTop: 4 }}>
                  <Pressable
                    ref={isFirstContent ? (r) => { if (r) (msgMeasureRef.current as Record<string, unknown>)[item._id] = r; } : undefined}
                    {...(isFirstContent && { collapsable: false })}
                    style={[
                      s.audioBubble,
                      { backgroundColor: self ? VOICE_BUBBLE_SELF : VOICE_BUBBLE_OTHER },
                      { width: bubbleWidth, maxWidth: BUBBLE_MAX_W },
                    ]}
                    onPress={multiSelectMode ? toggleSelect : () => !playing && playAudio(att.audio_url!, item._id)}
                    onLongPress={handleMsgLongPress}
                    delayLongPress={400}
                  >
                    <Text style={s.audioDuration}>{durationLabel}</Text>
                    {playing ? (
                      <View style={s.audioWaveArcs}>
                        {voicePlayFrame === 0 && <View style={[s.audioArc, s.audioArcSm]} />}
                        {voicePlayFrame === 1 && (
                          <>
                            <View style={[s.audioArc, s.audioArcSm]} />
                            <View style={[s.audioArc, s.audioArcMd]} />
                          </>
                        )}
                        {voicePlayFrame === 2 && (
                          <>
                            <View style={[s.audioArc, s.audioArcSm]} />
                            <View style={[s.audioArc, s.audioArcMd]} />
                            <View style={[s.audioArc, s.audioArcLg]} />
                          </>
                        )}
                      </View>
                    ) : (
                      <View style={s.audioWaveArcs}>
                        <View style={[s.audioArc, s.audioArcSm]} />
                        <View style={[s.audioArc, s.audioArcMd]} />
                        <View style={[s.audioArc, s.audioArcLg]} />
                      </View>
                    )}
                  </Pressable>
                  {transcription && transcription !== 'loading' && (
                    <Text style={s.voiceTranscription}>{transcription}</Text>
                  )}
                  {transcription === 'loading' && (
                    <Text style={s.voiceTranscriptionLoading}>{t('im.transcribing')}</Text>
                  )}
                </View>
              );
            })}

            {/* 文件（仅文件无文本图片语音时，首条用于菜单定位测量） */}
            {fileAtts.map((att, i) => {
              const isFirstContent = !hasText && imageAtts.length === 0 && audioAtts.length === 0 && i === 0;
              return (
              <Pressable
                key={`f-${i}`}
                ref={isFirstContent ? (r) => { if (r) (msgMeasureRef.current as Record<string, unknown>)[item._id] = r; } : undefined}
                {...(isFirstContent && { collapsable: false })}
                style={[s.fileBubble, self ? s.bubbleSelf : s.bubbleOther]}
                onPress={multiSelectMode ? toggleSelect : () => Linking.openURL(getRcFileUrl(att.title_link))}
                onLongPress={handleMsgLongPress}
                delayLongPress={400}
              >
                <IconIon name="document-outline" size={20} color="#666" />
                <Text style={s.fileText} numberOfLines={2}>
                  {att.title || t('im.file')}
                </Text>
              </Pressable>
            );})}
            {/* 私聊自己的消息：已读/未读 */}
            {self && type === 'd' && (
              <Text
                style={[
                  s.readReceiptText,
                  readReceiptMap[item._id] ? s.readReceiptRead : s.readReceiptUnread,
                ]}
              >
                {readReceiptMap[item._id] ? t('common.read') : t('common.unread')}
              </Text>
            )}
          </Pressable>

          {self && AvatarBlock}
          {multiSelectMode && (
            <View style={s.msgCheckWrap}>
              <IconIon
                name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                size={22}
                color={isSelected ? '#07C160' : '#999'}
              />
            </View>
          )}
        </Pressable>
      </View>
    );
  };

  // ═══════════════════════════════════════════════════
  // 操作面板项
  // ═══════════════════════════════════════════════════

  const canStartCall = type === 'd' && !!otherUserId && !!effectiveRoomId && effectiveRoomId !== 'new';
  const canStartGroupCall = type === 'p' && !!effectiveRoomId && effectiveRoomId !== 'new';
  const canStartMeeting = !!effectiveRoomId && effectiveRoomId !== 'new';

  const [meetings, setMeetings] = useState<MeetingResp[]>([]);
  useEffect(() => {
    if (!effectiveRoomId || effectiveRoomId === 'new') return;
    getMeetingsByConversationRid(effectiveRoomId)
      .then(setMeetings)
      .catch(() => setMeetings([]));
  }, [effectiveRoomId]);

  const handleOpenCallTypeSheet = useCallback(() => {
    setShowPanel(false);
    setShowCallTypeSheet(true);
  }, []);

  const handleOpenGroupCallInvite = useCallback(
    (mode: 'audio' | 'video') => {
      setShowCallTypeSheet(false);
      if (!effectiveRoomId || effectiveRoomId === 'new') return;
      router.push({
        pathname: '/im/group-call-invite',
        params: {
          roomId: effectiveRoomId,
          roomName: headerName,
          mode,
        },
      });
    },
    [effectiveRoomId, headerName, router]
  );

  const handleStartMeeting = useCallback(() => {
    setShowPanel(false);
    router.push({
      pathname: '/meeting/online-create',
      params: { conversationRid: effectiveRoomId || '', conversationName: headerName },
    });
  }, [effectiveRoomId, headerName, router]);

  const actionItems: { icon: string; label: string; onPress: () => void }[] = [
    { icon: 'image-outline', label: t('im.photo'), onPress: handlePickImage },
    { icon: 'camera-outline', label: t('im.camera'), onPress: handleCamera },
    { icon: 'folder-outline', label: t('im.file'), onPress: handlePickFile },
    ...(canStartCall
      ? [{ icon: 'videocam-outline' as const, label: t('im.videoCall'), onPress: handleOpenCallTypeSheet }]
      : []),
    ...(canStartGroupCall
      ? [{ icon: 'call-outline' as const, label: t('im.voiceCall'), onPress: handleOpenCallTypeSheet }]
      : []),
    ...(canStartMeeting
      ? [{ icon: 'calendar-outline' as const, label: t('im.startMeeting'), onPress: handleStartMeeting }]
      : []),
  ];

  const handleStartCall = useCallback(
    async (mode: 'audio' | 'video') => {
      if (!effectiveRoomId || effectiveRoomId === 'new' || !otherUserId) return;
      setShowCallTypeSheet(false);
      setCallStarting(true);
      try {
        const resp = await startCall(effectiveRoomId, Number(otherUserId), mode);
        const profile = getCachedUserProfile();
        sendCustomMessage(effectiveRoomId, 'call_started', '', {
          callId: resp.callId,
          roomName: resp.roomName,
          mode: resp.mode,
          callerName: profile?.nickname || profile?.username || '',
          callerId: getUserId() ?? 0,
          serverUrl: resp.serverUrl,
        }).catch(() => {});
        const params = {
          type: 'call' as const,
          callId: String(resp.callId),
          roomName: resp.roomName,
          token: resp.token,
          serverUrl: resp.serverUrl,
          mode: (resp.mode === 'video' ? 'video' : 'audio') as 'audio' | 'video',
          otherName: headerName,
          conversationId: effectiveRoomId,
        };
        meetingCtx?.startMeeting(params);
      } catch (e) {
        const msg = e instanceof Error ? e.message : t('im.callStartFailed');
        Alert.alert(t('common.tip'), msg);
      } finally {
        setCallStarting(false);
      }
    },
    [effectiveRoomId, otherUserId, headerName, meetingCtx, t]
  );

  const [joiningGroupCall, setJoiningGroupCall] = useState(false);
  const handleJoinGroupCall = useCallback(
    async (callId: number, mode: 'audio' | 'video') => {
      if (callId <= 0 || joiningGroupCall) return;
      if (endedCallIds.has(callId)) {
        Alert.alert(t('common.tip'), t('im.groupCallAlreadyEnded'));
        return;
      }
      setJoiningGroupCall(true);
      try {
        const resp = await joinGroupCall(callId);
        const params = {
          type: 'call' as const,
          callId: String(resp.callId),
          roomName: resp.roomName,
          token: resp.token,
          serverUrl: resp.serverUrl,
          mode: (resp.mode === 'video' ? 'video' : 'audio') as 'audio' | 'video',
          otherName: headerName,
          isGroupCall: 'true',
          conversationId: effectiveRoomId || '',
        };
        meetingCtx?.startMeeting(params);
      } catch {
        Alert.alert(t('common.tip'), t('im.groupCallAlreadyEnded'));
      } finally {
        setJoiningGroupCall(false);
      }
    },
    [joiningGroupCall, headerName, meetingCtx, t, effectiveRoomId, endedCallIds]
  );

  // ═══════════════════════════════════════════════════
  // 主渲染
  // ═══════════════════════════════════════════════════

  if (!roomId) {
    return (
      <View style={s.centered}>
        <Text style={s.emptyText}>{t('im.invalidRoom')}</Text>
      </View>
    );
  }

  const hasText = input.trim().length > 0;

  return (
    <View style={s.page}>
      {/* 顶部安全区域（白色） */}
      <View style={{ height: insets.top, backgroundColor: '#fff' }} />
      {/* ========== 自定义 Header ========== */}
      <View style={s.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          activeOpacity={0.5}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={s.headerBack}
        >
          <Text style={s.headerBackIcon}>{'‹'}</Text>
        </TouchableOpacity>
        <Text style={s.headerTitle} numberOfLines={1}>
          {type === 'p' && groupMemberNames.length > 0 ? `${headerName}(${groupMemberNames.length})` : headerName}
        </Text>
        {type === 'p' ? (
          <TouchableOpacity
            onPress={() => router.push({ pathname: '/im/group/[roomId]', params: { roomId: roomId!, name: headerName } })}
            style={s.headerBack}
          >
            <IconIon name="ellipsis-horizontal-outline" size={22} color="#666" />
          </TouchableOpacity>
        ) : type === 'd' ? (
          <TouchableOpacity
            onPress={() =>
              router.push({
                pathname: '/im/room-detail',
                params: { roomId: roomId!, roomType: type, name: headerName, otherUserId: otherUserId || '' },
              } as any)
            }
            style={s.headerBack}
          >
            <IconIon name="ellipsis-horizontal-outline" size={22} color="#666" />
          </TouchableOpacity>
        ) : (
          <View style={s.headerBack} />
        )}
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top + 44 : 0}
      >
      {/* ========== 群聊参与人（固定顶部） ========== */}
      {!loading && type === 'p' && groupMemberNames.length > 0 && (
        <View style={s.membersBlockTop}>
          <Text style={s.systemMsgText}>{t('im.groupMembersFormat', { names: groupMemberNames.join('、') })}</Text>
        </View>
      )}

      {/* ========== 本会话关联会议 ========== */}
      {!loading && canStartMeeting && meetings.length > 0 && (
        <View style={s.membersBlockTop}>
          <Text style={s.systemMsgText}>{t('im.relatedMeetings')}:</Text>
          {meetings.slice(0, 3).map((m) => (
            <TouchableOpacity
              key={m.id}
              style={{ marginTop: 4, paddingVertical: 4, paddingHorizontal: 8, backgroundColor: 'rgba(64,158,255,0.15)', borderRadius: 6 }}
              onPress={() => router.push({ pathname: '/meeting/online-detail', params: { id: String(m.id) } })}
            >
              <Text style={[s.systemMsgText, { color: '#409eff', fontSize: 13 }]} numberOfLines={1}>
                {m.title} · {m.status}
              </Text>
            </TouchableOpacity>
          ))}
          {meetings.length > 3 && (
            <TouchableOpacity
              style={{ marginTop: 4 }}
              onPress={() => router.push({ pathname: '/meeting/online-list', params: { conversationRid: effectiveRoomId } })}
            >
              <Text style={[s.systemMsgText, { color: '#409eff', fontSize: 12 }]}>{t('im.viewAllMeetings')}</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* ========== 群通话来电横幅 ========== */}
      {incomingGroupCallData && (
        <Pressable style={s.groupCallBanner} onPress={handleJoinFromBanner}>
          <View style={s.groupCallBannerIcon}>
            <IconIon
              name={incomingGroupCallData.mode === 'video' ? 'videocam' : 'call'}
              size={20}
              color="#fff"
            />
          </View>
          <View style={s.groupCallBannerContent}>
            <Text style={s.groupCallBannerTitle}>
              {t('im.incomingGroupCallDesc', {
                name: incomingGroupCallData.callerName,
                mode: incomingGroupCallData.mode === 'video' ? t('im.videoCall') : t('im.voiceCall'),
              })}
            </Text>
            <Text style={s.groupCallBannerSub}>{t('im.tapToJoinGroupCall')}</Text>
          </View>
          <Pressable onPress={handleDismissGroupCallBanner} hitSlop={8}>
            <IconIon name="close" size={18} color="rgba(255,255,255,0.7)" />
          </Pressable>
        </Pressable>
      )}

      {/* ========== 消息列表 ========== */}
      {loading ? (
        <View style={s.skeletonWrap}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <View key={i} style={[s.skeletonRow, i % 2 === 0 ? s.skeletonRowRight : s.skeletonRowLeft]}>
              <View style={[s.skeletonBubble, i % 2 === 0 ? s.skeletonBubbleSelf : s.skeletonBubbleOther]} />
            </View>
          ))}
          <ActivityIndicator size="small" color="#ccc" style={{ marginTop: 12 }} />
        </View>
      ) : (
        <View style={s.flatListWrap}>
          {/* 选择到这里：多选时浮动在聊天区左下角 */}
          {multiSelectMode && (
            <TouchableOpacity
              style={[s.selectToHereFloating, { bottom: 16, left: 12 }, selectedMsgIds.size === 0 && s.multiSelectBtnDisabled]}
              onPress={handleSelectToHere}
              disabled={selectedMsgIds.size === 0}
            >
              <IconIon name="arrow-up" size={16} color="#fff" style={{ marginRight: 4 }} />
              <Text style={[s.multiSelectBtnText, { color: '#fff' }]}>{t('im.selectToHere')}</Text>
            </TouchableOpacity>
          )}
          <FlatList
            ref={flatListRef}
            style={s.flatList}
            inverted
            data={messages}
            keyExtractor={(m) => m._id}
            contentContainerStyle={s.listContent}
            renderItem={renderMessage}
            onMomentumScrollBegin={() => { onEndReachedCalledRef.current = false; }}
            onEndReached={() => {
              if (onEndReachedCalledRef.current) return;
              onEndReachedCalledRef.current = true;
              loadMoreHistory();
            }}
            onEndReachedThreshold={0.2}
            viewabilityConfig={viewabilityConfigRef.current}
            onViewableItemsChanged={onViewableItemsChanged}
            onMomentumScrollEnd={trimSelectionToVisibleRange}
            onScrollEndDrag={trimSelectionToVisibleRange}
            ListFooterComponent={
              loadingMore ? (
                <View style={s.loadMoreWrap}>
                  <ActivityIndicator size="small" color="#999" />
                  <Text style={s.loadMoreText}>{t('im.loadMore')}</Text>
                </View>
              ) : null
            }
            ListEmptyComponent={
              <View style={s.centered}>
                {loadFailed ? (
                  <TouchableOpacity onPress={() => loadHistory()} style={{ padding: 12 }}>
                    <Text style={s.emptyText}>{t('im.loadFailed')}</Text>
                    <Text style={[s.emptyText, { marginTop: 4, fontSize: 13, color: '#1890ff' }]}>{t('im.tapRetry')}</Text>
                  </TouchableOpacity>
                ) : (
                  <Text style={s.emptyText}>{t('im.noMessages')}</Text>
                )}
              </View>
            }
            keyboardShouldPersistTaps="handled"
            onScrollBeginDrag={() => {
              onEndReachedCalledRef.current = false; // 用户开始滑动，允许后续 onEndReached 生效
              Keyboard.dismiss();
              setShowPanel(false);
              setShowEmojiPanel(false);
              setLongPressMsg(null);
              setMenuPosition(null);
            }}
          />
          {/* 面板打开时：列表区域盖一层透明可点击层，点击即关闭面板 */}
          {(showPanel || showEmojiPanel) && (
            <Pressable
              style={s.panelOverlay}
              onPress={dismissPanels}
            />
          )}
        </View>
      )}

      {/* ========== 录音浮层 ========== */}
      {isRecording && (
        <View style={s.recordOverlay}>
          <View style={s.recordPanel}>
            <View style={s.recordMicCircle}>
              <IconIon name="mic" size={36} color="#fff" />
            </View>
            <Text style={s.recordTimer}>{recordDurationSec}″</Text>
            <Text style={s.recordHint}>{t('im.recordHint')}</Text>
          </View>
        </View>
      )}

      {/* ========== 图片全屏预览 ========== */}
      {!!previewUrl && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setPreviewUrl(null)}>
          <Pressable style={s.previewOverlay} onPress={() => setPreviewUrl(null)}>
            <Image
              source={{ uri: previewUrl }}
              style={s.previewImage}
              resizeMode="contain"
            />
            <Text style={s.previewHint}>{t('im.previewHint')}</Text>
          </Pressable>
        </Modal>
      )}

      {/* ========== 对方正在输入 ========== */}
      {typingUsername && (
        <View style={s.typingWrap}>
          <Text style={s.typingText}>{t('im.typingFormat', { name: typingUsername })}</Text>
        </View>
      )}
      {/* ========== 上传进度条 ========== */}
      {uploadProgress > 0 && uploadProgress < 100 && (
        <View style={s.uploadProgressWrap}>
          <View style={s.uploadProgressBar}>
            <View style={[s.uploadProgressFill, { width: `${uploadProgress}%` }]} />
          </View>
          <Text style={s.uploadProgressText}>{uploadProgress}%</Text>
        </View>
      )}
      {/* ========== 多选模式底部栏 ========== */}
      {multiSelectMode && (
        <View style={[s.multiSelectBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <TouchableOpacity style={s.multiSelectBtn} onPress={() => setMultiSelectMode(false)}>
            <Text style={s.multiSelectBtnText}>{t('common.cancel')}</Text>
          </TouchableOpacity>
          <Text style={s.multiSelectCount}>{t('im.selectedCount', { n: selectedMsgIds.size })}</Text>
          <TouchableOpacity
            style={[s.multiSelectBtn, s.multiSelectBtnPrimary]}
            onPress={async () => {
              if (selectedMsgIds.size === 0) return;
              const ids = Array.from(selectedMsgIds);
              const self = ids.every((id) => {
                const m = messages.find((mm) => mm._id === id);
                return m?.u?._id === currentRcUserId;
              });
              if (!self) {
                Alert.alert(t('common.tip'), t('im.onlyDeleteOwn'));
                return;
              }
              if (!isOnline) {
                Alert.alert(t('common.tip'), t('im.networkUnavailable'));
                return;
              }
              if (!roomId || roomId === 'new') return;
              const deletedIds: string[] = [];
              let failureMsg: string | null = null;
              for (const id of ids) {
                try {
                  const ok = await deleteMessage(id, roomId);
                  if (ok) deletedIds.push(id);
                  else failureMsg = failureMsg ?? t('im.deleteFailed');
                } catch (e) {
                  failureMsg = e instanceof Error && e.message && e.message !== 'DELETE_FAILED' ? e.message : t('im.deleteFailed');
                }
              }
              setMessages((p) => p.filter((m) => !deletedIds.includes(m._id)));
              setMultiSelectMode(false);
              setSelectedMsgIds(new Set());
              if (failureMsg) Alert.alert(t('common.tip'), failureMsg);
            }}
          >
            <Text style={[s.multiSelectBtnText, { color: '#fff' }]}>{t('im.delete')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.multiSelectBtn, s.multiSelectBtnPrimary]}
            onPress={() => {
              const toForward = messages.filter((m) => selectedMsgIds.has(m._id));
              if (toForward.length === 0) return;
              setPendingForwardPayload({
                messages: toForward.map((m) => {
                  const rcUsername = m.u?.username ?? '';
                  return {
                    msg: extractForwardText(m),
                    attachments: m.attachments,
                    u: m.u,
                    avatar: avatarMapRef.current[rcUsername] || undefined,
                  };
                }),
              });
              setMultiSelectMode(false);
              setSelectedMsgIds(new Set());
              router.push('/im/forward');
            }}
          >
            <Text style={[s.multiSelectBtnText, { color: '#fff' }]}>{t('im.forward')}</Text>
          </TouchableOpacity>
        </View>
      )}
      {/* ========== 引用消息栏（多选模式下隐藏）========== */}
      {quotedMsg && !multiSelectMode && (
        <View style={s.quotedBar}>
          <View style={s.quotedContent}>
            <Text style={s.quotedLabel}>{t('im.quote')}</Text>
            <Text style={s.quotedText} numberOfLines={1}>
              {quotedMsg.msg || (quotedMsg.attachments?.length ? '[图片/文件]' : '')}
            </Text>
          </View>
          <TouchableOpacity onPress={() => setQuotedMsg(null)} style={s.quotedClose}>
            <IconIon name="close-circle" size={22} color="#999" />
          </TouchableOpacity>
        </View>
      )}
      {/* ========== 输入栏（多选模式下隐藏）========== */}
      {!multiSelectMode && (
      <>
      <View style={s.inputBar}>
        {/* 语音/键盘切换 */}
        <Pressable style={s.inputIcon} onPress={handleVoiceToggle}>
          <IconIon
            name={voiceMode ? 'keypad-outline' : 'mic-outline'}
            size={26}
            color="#333"
          />
        </Pressable>

        {/* 中间区域：文本输入 或 按住说话 */}
        {voiceMode ? (
          <Pressable
            style={({ pressed }) => [s.holdToTalk, pressed && s.holdToTalkActive]}
            onPressIn={handleVoicePressIn}
            onPressOut={handleVoicePressOut}
          >
            <Text style={s.holdToTalkText}>
              {isRecording ? t('im.releaseToSend') : t('im.holdToTalk')}
            </Text>
          </Pressable>
        ) : (
          <SafeTextInput
            ref={inputRef}
            style={s.textInput}
            placeholder={t('im.inputPlaceholder')}
            placeholderTextColor="#bbb"
            value={input}
            onChangeText={setInput}
            multiline
            maxLength={2000}
            editable={!sending}
            onFocus={() => { setShowPanel(false); setShowEmojiPanel(false); }}
          />
        )}

        {/* 表情：TouchableOpacity + hitSlop 确保点击有反应 */}
        <TouchableOpacity
          style={s.inputIcon}
          onPress={handleEmojiToggle}
          activeOpacity={0.6}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <IconIon
            name="happy-outline"
            size={26}
            color={showEmojiPanel ? '#1aad19' : '#333'}
          />
        </TouchableOpacity>

        {/* +  / 发送 */}
        {hasText && !voiceMode ? (
          <Pressable
            style={[s.sendBtn, sending && s.sendBtnDisabled]}
            onPress={handleSend}
            disabled={sending}
          >
            <Text style={s.sendBtnText}>{t('im.send')}</Text>
          </Pressable>
        ) : (
          <Pressable style={s.inputIcon} onPress={handlePlusPress}>
            <IconIon name="add-circle-outline" size={28} color="#333" />
          </Pressable>
        )}
      </View>

      {/* ========== 操作面板 ========== */}
      {showPanel && (
        <View style={[s.actionPanel, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={s.actionGrid}>
            {actionItems.map((item) => (
              <Pressable key={item.label} style={s.actionItem} onPress={item.onPress}>
                <View style={s.actionIconWrap}>
                  <IconIon name={item.icon} size={28} color="#333" />
                </View>
                <Text style={s.actionLabel}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {/* ========== 视频/语音通话选择弹窗 ========== */}
      <Modal visible={showCallTypeSheet} transparent animationType="none">
        <Pressable style={s.callSheetOverlay} onPress={() => setShowCallTypeSheet(false)} />
        <View style={[s.callSheetPanel, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <TouchableOpacity
            style={s.callSheetItem}
            onPress={() => canStartGroupCall ? handleOpenGroupCallInvite('video') : handleStartCall('video')}
            disabled={callStarting}
          >
            <IconIon name="videocam-outline" size={24} color="#000" style={s.callSheetIcon} />
            <Text style={s.callSheetLabel}>{t('im.videoCall')}</Text>
          </TouchableOpacity>
          <View style={s.callSheetDivider} />
          <TouchableOpacity
            style={s.callSheetItem}
            onPress={() => canStartGroupCall ? handleOpenGroupCallInvite('audio') : handleStartCall('audio')}
            disabled={callStarting}
          >
            <IconIon name="call-outline" size={24} color="#000" style={s.callSheetIcon} />
            <Text style={s.callSheetLabel}>{t('im.voiceCall')}</Text>
          </TouchableOpacity>
          <View style={s.callSheetDivider} />
          <TouchableOpacity style={s.callSheetItem} onPress={() => setShowCallTypeSheet(false)} disabled={callStarting}>
            <Text style={[s.callSheetLabel, s.callSheetCancel]}>{t('im.callTypeSheetCancel')}</Text>
          </TouchableOpacity>
        </View>
      </Modal>

      {/* ========== 表情面板 ========== */}
      {showEmojiPanel && (
        <View style={[s.emojiPanel, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <ScrollView
            style={s.emojiScroll}
            contentContainerStyle={s.emojiGrid}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {EMOJI_LIST.map((emoji, index) => (
              <TouchableOpacity
                key={`${emoji}-${index}`}
                style={s.emojiItem}
                onPress={() => onEmojiPress(emoji)}
                activeOpacity={0.5}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={s.emojiChar}>{emoji}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* ========== 消息长按菜单（气泡上方，微信风格）========== */}
      {longPressMsg && (
        <Modal visible transparent animationType="fade">
          <Pressable style={s.actionMenuOverlay} onPress={closeMenu}>
            {menuPosition && (() => {
              const menuWidth = 280;
              const gap = 6;
              let top = menuPosition.y - menuRenderedHeight - gap;
              const minTop = insets.top + 12;
              const maxTop = winH - menuRenderedHeight - insets.bottom - 20;
              top = Math.max(minTop, Math.min(top, maxTop));
              const leftRaw = menuPosition.w > 0
                ? menuPosition.x + menuPosition.w / 2 - menuWidth / 2
                : menuPosition.x - menuWidth / 2;
              const left = Math.max(12, Math.min(leftRaw, winW - menuWidth - 12));
              return (
              <Pressable
                style={[
                  s.msgActionMenuWrap,
                  { top, left },
                ]}
                onPress={() => {}}
                onLayout={(e) => {
                  const { height } = e.nativeEvent.layout;
                  if (height > 0 && Math.abs(height - menuRenderedHeight) > 1) setMenuRenderedHeight(height);
                }}
              >
                <View style={s.msgActionMenu}>
                  <View style={s.msgActionRow}>
                    <TouchableOpacity style={s.msgActionItem} onPress={handleCopy} activeOpacity={0.6}>
                      <IconIon name="copy-outline" size={20} color="#fff" />
                      <Text style={s.msgActionLabel}>{t('im.copy')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={s.msgActionItem} onPress={handleForward} activeOpacity={0.6}>
                      <IconIon name="arrow-redo-outline" size={20} color="#fff" />
                      <Text style={s.msgActionLabel}>{t('im.forward')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={s.msgActionItem} onPress={handleDelete} activeOpacity={0.6}>
                      <IconIon name="trash-outline" size={20} color="#fff" />
                      <Text style={s.msgActionLabel}>{t('im.delete')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={s.msgActionItem} onPress={handleQuote} activeOpacity={0.6}>
                      <IconIon name="chatbubble-outline" size={20} color="#fff" />
                      <Text style={s.msgActionLabel}>{t('im.quote')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={s.msgActionItem} onPress={handleMultiSelect} activeOpacity={0.6}>
                      <IconIon name="checkbox-outline" size={20} color="#fff" />
                      <Text style={s.msgActionLabel}>{t('im.multiSelect')}</Text>
                    </TouchableOpacity>
                    {longPressMsg && longPressMsg.u?._id === currentRcUserId && canRecallOrEdit(longPressMsg) && (
                      <TouchableOpacity style={s.msgActionItem} onPress={handleRecall} activeOpacity={0.6}>
                        <IconIon name="arrow-undo-outline" size={20} color="#fff" />
                        <Text style={s.msgActionLabel}>{t('im.recall')}</Text>
                      </TouchableOpacity>
                    )}
                    {longPressMsg?.attachments?.some((a) => a.audio_url) && (
                      <>
                        <TouchableOpacity style={s.msgActionItem} onPress={handleVoiceToText} activeOpacity={0.6}>
                          <IconIon name="text-outline" size={20} color="#fff" />
                          <Text style={s.msgActionLabel}>{t('im.toText')}</Text>
                        </TouchableOpacity>
                        {longPressMsg?._id && voiceTranscriptionMap[longPressMsg._id] && voiceTranscriptionMap[longPressMsg._id] !== 'loading' && (
                          <TouchableOpacity style={s.msgActionItem} onPress={handleCancelVoiceToText} activeOpacity={0.6}>
                            <IconIon name="close-circle-outline" size={20} color="#fff" />
                            <Text style={s.msgActionLabel}>{t('im.cancelToText')}</Text>
                          </TouchableOpacity>
                        )}
                      </>
                    )}
                  </View>
                </View>
                <View style={s.msgActionArrow} />
              </Pressable>
            );})()}
            {!menuPosition && (
              <View style={[s.msgActionMenuWrap, s.msgActionMenuFallback]}>
                <View style={s.msgActionMenu}>
                  <View style={s.msgActionRow}>
                    <TouchableOpacity style={s.msgActionItem} onPress={handleCopy} activeOpacity={0.6}>
                      <IconIon name="copy-outline" size={20} color="#fff" />
                      <Text style={s.msgActionLabel}>{t('im.copy')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={s.msgActionItem} onPress={handleForward} activeOpacity={0.6}>
                      <IconIon name="arrow-redo-outline" size={20} color="#fff" />
                      <Text style={s.msgActionLabel}>{t('im.forward')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={s.msgActionItem} onPress={handleDelete} activeOpacity={0.6}>
                      <IconIon name="trash-outline" size={20} color="#fff" />
                      <Text style={s.msgActionLabel}>{t('im.delete')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={s.msgActionItem} onPress={handleQuote} activeOpacity={0.6}>
                      <IconIon name="chatbubble-outline" size={20} color="#fff" />
                      <Text style={s.msgActionLabel}>{t('im.quote')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={s.msgActionItem} onPress={handleMultiSelect} activeOpacity={0.6}>
                      <IconIon name="checkbox-outline" size={20} color="#fff" />
                      <Text style={s.msgActionLabel}>{t('im.multiSelect')}</Text>
                    </TouchableOpacity>
                    {longPressMsg && longPressMsg.u?._id === currentRcUserId && canRecallOrEdit(longPressMsg) && (
                      <TouchableOpacity style={s.msgActionItem} onPress={handleRecall} activeOpacity={0.6}>
                        <IconIon name="arrow-undo-outline" size={20} color="#fff" />
                        <Text style={s.msgActionLabel}>{t('im.recall')}</Text>
                      </TouchableOpacity>
                    )}
                    {longPressMsg?.attachments?.some((a) => a.audio_url) && (
                      <>
                        <TouchableOpacity style={s.msgActionItem} onPress={handleVoiceToText} activeOpacity={0.6}>
                          <IconIon name="text-outline" size={20} color="#fff" />
                          <Text style={s.msgActionLabel}>{t('im.toText')}</Text>
                        </TouchableOpacity>
                        {longPressMsg?._id && voiceTranscriptionMap[longPressMsg._id] && voiceTranscriptionMap[longPressMsg._id] !== 'loading' && (
                          <TouchableOpacity style={s.msgActionItem} onPress={handleCancelVoiceToText} activeOpacity={0.6}>
                            <IconIon name="close-circle-outline" size={20} color="#fff" />
                            <Text style={s.msgActionLabel}>{t('im.cancelToText')}</Text>
                          </TouchableOpacity>
                        )}
                      </>
                    )}
                  </View>
                </View>
                <View style={s.msgActionArrow} />
              </View>
            )}
          </Pressable>
        </Modal>
      )}

      {/* 没有面板时的底部安全区留白 */}
      {!showPanel && !showEmojiPanel && insets.bottom > 0 && (
        <View style={{ height: insets.bottom, backgroundColor: INPUT_BAR_BG }} />
      )}
      </>
      )}

      {/* ========== 编辑消息弹窗 ========== */}
      {editMsg && (
        <Modal visible transparent animationType="slide">
          <View style={s.editOverlay}>
            <Pressable style={StyleSheet.absoluteFill} onPress={() => { setEditMsg(null); setEditText(''); }} />
            <Pressable style={[s.editBox, { paddingBottom: insets.bottom + 16 }]} onPress={() => {}}>
              <Text style={s.editTitle}>{t('im.editMessage')}</Text>
              <SafeTextInput
                style={s.editInput}
                value={editText}
                onChangeText={setEditText}
                multiline
                maxLength={2000}
                placeholder={t('im.editPlaceholder')}
                placeholderTextColor="#999"
                autoFocus={resolveAutoFocus(true)}
              />
              <View style={s.editActions}>
                <TouchableOpacity style={s.editBtnCancel} onPress={() => { setEditMsg(null); setEditText(''); }}>
                  <Text style={s.editBtnCancelText}>{t('common.cancel')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.editBtnOk, !editText.trim() && s.editBtnDisabled]}
                  onPress={handleEditConfirm}
                  disabled={!editText.trim()}
                >
                  <Text style={s.editBtnOkText}>{t('common.confirm')}</Text>
                </TouchableOpacity>
              </View>
            </Pressable>
          </View>
        </Modal>
      )}
      </KeyboardAvoidingView>
    </View>
  );
}

// ═══════════════════════════════════════════════════
// 样式
// ═══════════════════════════════════════════════════

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: PAGE_BG },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  /** 骨架屏：仿聊天气泡，减轻等待焦虑（主流 IM 方案） */
  skeletonWrap: { flex: 1, paddingHorizontal: 12, paddingTop: 16, justifyContent: 'center', alignItems: 'center' },
  skeletonRow: { flexDirection: 'row', width: '100%', marginBottom: 12 },
  skeletonRowLeft: { justifyContent: 'flex-start' },
  skeletonRowRight: { justifyContent: 'flex-end' },
  skeletonBubble: { height: 36, borderRadius: 8 },
  skeletonBubbleSelf: { width: SCREEN_W * 0.35, backgroundColor: '#d0e8c4' },
  skeletonBubbleOther: { width: SCREEN_W * 0.5, backgroundColor: '#e8e8e8' },
  emptyText: { fontSize: 14, color: '#999' },
  membersBlockTop: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    backgroundColor: PAGE_BG,
  },
  listContent: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 8 },
  loadMoreWrap: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 8,
  },
  loadMoreText: { fontSize: 12, color: '#999' },
  flatListWrap: { flex: 1, position: 'relative' },
  flatList: { flex: 1 },
  /** 表情/加号面板打开时覆盖在列表上的透明层，点击即关闭面板 */
  panelOverlay: {
    ...StyleSheet.absoluteFillObject,
  },

  // -------- 自定义 Header --------
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E0E0E0',
  },
  headerBack: {
    width: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerBackIcon: {
    fontSize: 32,
    lineHeight: 34,
    color: '#333',
    fontWeight: '300',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '600',
    color: '#333',
  },

  // -------- 时间分割 --------
  timeDivider: { alignItems: 'center', marginVertical: 12 },
  timeDividerText: {
    fontSize: 12,
    color: '#BBBBBB',
    backgroundColor: '#DEDEDE',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 3,
    overflow: 'hidden',
  },

  systemMsgWrap: { alignItems: 'center', marginVertical: 10, paddingHorizontal: 16 },
  systemMsgText: { fontSize: 12, color: '#999', textAlign: 'center' },
  recallReEditText: { fontSize: 12, color: '#576B95' },

  groupCallCard: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: '#fff',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginVertical: 10,
    marginHorizontal: 40,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  groupCallCardIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#e8f8ef',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  groupCallCardContent: {
    flex: 1,
  },
  groupCallCardTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  groupCallCardSub: {
    fontSize: 12,
    color: '#999',
  },
  meetingInviteJoinText: {
    fontSize: 13,
    color: '#1890ff',
    fontWeight: '600',
    marginLeft: 8,
  },

  groupCallBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#07c160',
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginHorizontal: 12,
    marginVertical: 6,
    borderRadius: 10,
  },
  groupCallBannerIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  groupCallBannerContent: {
    flex: 1,
  },
  groupCallBannerTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 2,
  },
  groupCallBannerSub: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.8)',
  },

  // -------- 消息行 --------
  msgRow: {
    flexDirection: 'row',
    // 顶部对齐：头像顶与昵称/气泡顶齐
    alignItems: 'flex-start',
    marginBottom: 16,
    position: 'relative',
  },
  msgRowSelf: { justifyContent: 'flex-end' },
  // 群聊左侧他人消息：行间距稍大一些，避免头像+昵称+气泡显得太挤
  msgRowGroupOther: {
    marginBottom: 20,
  },
  msgRowSelected: { backgroundColor: 'rgba(7,193,96,0.08)', borderRadius: 4 },
  msgRowMultiSelect: { paddingLeft: 32 },
  msgCheckWrap: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  msgContent: { marginHorizontal: 8, maxWidth: BUBBLE_MAX_W, alignSelf: 'flex-start' },
  msgContentSelf: { alignItems: 'flex-end' },

  // -------- 头像（群聊时外包一层：昵称 + 头像）--------
  avatarCol: {
    width: AVATAR_SIZE,
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
  senderName: {
    fontSize: 11,
    color: '#888',
    // 再往上提一些，让昵称+气泡顶部与头像顶部更齐
    marginTop: -12,
    marginBottom: 2,
    textAlign: 'center',
    maxWidth: AVATAR_SIZE,
  },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarImg: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: 6,
  },
  avatarText: { color: '#fff', fontSize: 18, fontWeight: '600' },

  // -------- 气泡 --------
  bubble: {
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 6,
    maxWidth: '100%',
  },
  bubbleSelf: { backgroundColor: SELF_BUBBLE },
  bubbleOther: { backgroundColor: OTHER_BUBBLE },
  bubbleText: { fontSize: 16, color: '#111', lineHeight: 22 },

  readReceiptText: {
    fontSize: 11,
    marginTop: 2,
    alignSelf: 'flex-end',
  },
  readReceiptRead: { color: '#07C160' },
  readReceiptUnread: { color: '#999' },

  quotedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#f5f5f5',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#e0e0e0',
  },
  quotedContent: { flex: 1 },
  quotedLabel: { fontSize: 12, color: '#07C160', marginBottom: 2 },
  quotedText: { fontSize: 14, color: '#333' },
  quotedClose: { padding: 8 },

  multiSelectBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#e0e0e0',
    gap: 12,
  },
  multiSelectBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 6,
    backgroundColor: '#eee',
  },
  multiSelectBtnPrimary: { backgroundColor: '#07C160' },
  selectToHereFloating: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    backgroundColor: '#FF9A3C',
    zIndex: 10,
  },
  multiSelectBtnSelectToHere: {
    backgroundColor: '#FF9A3C',
    flexDirection: 'row',
    alignItems: 'center',
  },
  multiSelectBtnDisabled: { opacity: 0.5 },
  multiSelectBtnText: { fontSize: 15, color: '#333', fontWeight: '500' },
  multiSelectCount: { flex: 1, fontSize: 14, color: '#666', textAlign: 'center' },

  editOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
  },
  editBox: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    padding: 20,
  },
  editTitle: { fontSize: 17, fontWeight: '600', color: '#333', marginBottom: 12 },
  editInput: {
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    color: '#111',
    minHeight: 80,
    maxHeight: 150,
    textAlignVertical: 'top',
  },
  editActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 16,
    gap: 12,
  },
  editBtnCancel: {
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  editBtnCancelText: { fontSize: 16, color: '#666' },
  editBtnOk: {
    paddingVertical: 10,
    paddingHorizontal: 24,
    backgroundColor: '#07C160',
    borderRadius: 8,
  },
  editBtnDisabled: { opacity: 0.5 },
  editBtnOkText: { fontSize: 16, color: '#fff', fontWeight: '600' },

  // -------- 图片附件 --------
  imgAtt: {
    width: 180,
    height: 180,
    borderRadius: 4,
    backgroundColor: '#ddd',
  },

  // -------- 语音气泡（图二：浅绿圆角 + 时长+波形靠右，宽度随 0–60s 变化） --------
  audioBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    gap: 8,
    minWidth: 80,
  },
  audioDuration: { fontSize: 15, color: '#111', fontWeight: '500' },
  audioWaveArcs: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
    height: 14,
    width: 18,
  },
  audioArc: {
    width: 3,
    backgroundColor: '#111',
    borderTopLeftRadius: 2,
    borderBottomLeftRadius: 2,
  },
  audioArcSm: { height: 6 },
  audioArcMd: { height: 10 },
  audioArcLg: { height: 14 },
  voiceTranscription: { marginTop: 6, fontSize: 14, color: '#666', lineHeight: 20 },
  voiceTranscriptionLoading: { marginTop: 6, fontSize: 14, color: '#999' },

  // -------- 文件气泡 --------
  fileBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 4,
    gap: 8,
    maxWidth: '100%',
  },
  fileText: { fontSize: 14, color: '#333', flex: 1 },

  // -------- 录音浮层 --------
  recordOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
    zIndex: 100,
  },
  recordPanel: {
    width: 160,
    height: 160,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  recordMicCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  recordTimer: { color: '#fff', fontSize: 22, fontWeight: '600' },
  recordHint: { color: 'rgba(255,255,255,0.65)', fontSize: 13 },

  // -------- 图片预览 --------
  previewOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.93)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewImage: {
    width: SCREEN_W,
    height: Dimensions.get('window').height * 0.75,
  },
  previewHint: {
    position: 'absolute',
    bottom: 60,
    color: 'rgba(255,255,255,0.5)',
    fontSize: 13,
  },

  // -------- 打字状态 --------
  typingWrap: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    backgroundColor: INPUT_BAR_BG,
  },
  typingText: {
    fontSize: 12,
    color: '#07C160',
  },
  // -------- 上传进度 --------
  uploadProgressWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: INPUT_BAR_BG,
    gap: 8,
  },
  uploadProgressBar: {
    flex: 1,
    height: 4,
    backgroundColor: '#ddd',
    borderRadius: 2,
    overflow: 'hidden',
  },
  uploadProgressFill: {
    height: '100%',
    backgroundColor: '#07C160',
    borderRadius: 2,
  },
  uploadProgressText: {
    fontSize: 12,
    color: '#666',
    minWidth: 36,
  },
  // -------- 输入栏 --------
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 6,
    paddingVertical: 8,
    backgroundColor: INPUT_BAR_BG,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#D9D9D9',
    zIndex: 10,
    ...(Platform.OS === 'android' ? { elevation: 4 } : {}),
  },
  inputIcon: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textInput: {
    flex: 1,
    minHeight: 36,
    maxHeight: 100,
    backgroundColor: '#fff',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 16,
    color: '#111',
    lineHeight: 22,
  },
  holdToTalk: {
    flex: 1,
    height: 36,
    backgroundColor: '#fff',
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#D9D9D9',
  },
  holdToTalkActive: {
    backgroundColor: '#C8C8C8',
  },
  holdToTalkText: { fontSize: 16, color: '#333', fontWeight: '500' },
  sendBtn: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 6,
    backgroundColor: '#07C160',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 4,
  },
  sendBtnDisabled: { opacity: 0.5 },
  sendBtnText: { color: '#fff', fontSize: 16, fontWeight: '600' },

  // -------- 操作面板 --------
  actionPanel: {
    backgroundColor: ACTION_PANEL_BG,
    paddingVertical: 20,
    paddingHorizontal: 24,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#D9D9D9',
  },
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 20,
  },
  actionItem: {
    width: (SCREEN_W - 48 - 60) / 4,
    alignItems: 'center',
    gap: 8,
  },
  actionIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionLabel: { fontSize: 12, color: '#666' },

  // -------- 视频/语音通话选择弹窗 --------
  callSheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  callSheetPanel: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    paddingTop: 12,
    paddingHorizontal: 24,
    paddingBottom: 12,
  },
  callSheetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
  },
  callSheetIcon: {
    marginRight: 10,
  },
  callSheetLabel: {
    fontSize: 17,
    color: '#000',
  },
  callSheetDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#E5E5E5',
  },
  callSheetCancel: {
    textAlign: 'center',
    width: '100%',
  },

  // -------- 表情面板 --------
  emojiPanel: {
    height: 260,
    backgroundColor: ACTION_PANEL_BG,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#D9D9D9',
  },
  emojiScroll: { flex: 1, minHeight: 0 },
  emojiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 10,
    paddingVertical: 12,
    gap: 4,
  },
  emojiItem: {
    width: 48,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emojiChar: { fontSize: 30 },

  // -------- 消息操作菜单（长按，气泡正上方，无蒙版）--------
  actionMenuOverlay: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  msgActionMenuWrap: {
    position: 'absolute',
    alignItems: 'center',
    alignSelf: 'center',
  },
  msgActionMenuFallback: {
    top: '30%',
    left: (SCREEN_W - 280) / 2,
  },
  msgActionMenu: {
    backgroundColor: 'rgba(55,55,55,0.96)',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    width: 280,
  },
  msgActionRow: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  msgActionItem: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    minWidth: 36,
    paddingHorizontal: 2,
  },
  msgActionLabel: {
    fontSize: 12,
    color: '#fff',
    marginTop: 4,
  },
  msgActionArrow: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 6,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: 'rgba(55,55,55,0.96)',
    marginTop: -1,
  },

});
