/**
 * 消息 Tab — IM 会话列表（Rocket.Chat）+ 顶部「通知」入口（站内信）
 * 筛选：全部 / 未读 / @我 / 单聊 / 群聊
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  ActivityIndicator,
  RefreshControl,
  Alert,
  useWindowDimensions,
  Animated,
  PanResponder,
  Easing,
  Image,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PopoverOrModal } from '@/src/platform/PopoverOrModal';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useAppFocusEffect } from '@/src/platform/useFocusEffect';
import { IconFA } from '@/src/platform/IconFA';
import { IconIon } from '@/src/platform/IconIon';
import { Theme, rpx } from '@/constants/theme';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  getRcToken,
  getImInit,
  updateTokenFromInit,
  getSubscriptions,
  getGroupDisplayNames,
  getGroupMembers,
  leaveRoom,
  markRoomRead,
  getBatchUserSettings,
  getRoomSettingsOverrides,
  getRoomLastMessage,
  getHiddenRoomIds,
  setHiddenRoomIds,
  type RcSubscription,
} from '@/src/services/im/rocketChat';
import { getSimpleUserList, type SystemUserVO } from '@/src/services/systemUser';
import { getUnreadNotifyMessageList } from '@/src/services/notify';
import { useRcRealtime } from '@/src/hooks/useRcRealtime';
import { getUserId } from '@/src/store/auth';
import { getDraftMap, clearDraft, type DraftMap } from '@/src/utils/imDrafts';
import { getRecentSentMap, clearRecentSentForRids, clearRecentSent } from '@/src/utils/imRecentSent';
import { onMessageRecalled, consumePendingRecalledRids } from '@/src/utils/imRecallNotify';
import {
  getCachedList,
  setCachedList,
  getCachedLastMsg,
  setCachedLastMsg,
  getCachedGroupAvatars,
  setCachedGroupAvatars,
  getCachedRoomSettings,
  setCachedRoomSettings,
  getCachedGroupDisplayNames,
  setCachedGroupDisplayNames,
} from '@/src/services/im/imCache';
import { prefetchRoomHistories, prefetchRoomHistoryLazy } from '@/src/services/im/prefetchRoomHistories';
import { useRegisterSwipeMenuClose } from '@/src/contexts/SwipeMenuContext';

const IM_HIDDEN_RIDS_KEY = 'im_hidden_rids';

/** 判断会话项是否实质未变（用于合并时保留引用，减少列表重排） */
function isSubscriptionSame(a: RcSubscription, b: RcSubscription): boolean {
  if (a.rid !== b.rid) return false;
  if ((a.unread ?? 0) !== (b.unread ?? 0)) return false;
  if (a.ts !== b.ts) return false;
  const am = a.lastMessage as { ts?: string } | undefined;
  const bm = b.lastMessage as { ts?: string } | undefined;
  return (am?.ts ?? '') === (bm?.ts ?? '');
}

/** 合并 lastMessage 映射：新数据有有效预览则覆盖，否则保留旧值，避免用空数据覆盖导致「暂无消息」 */
function mergeLastMsgMap(
  prev: Record<string, { msg: string; ts?: string }>,
  next: Record<string, { msg: string; ts?: string }>
): Record<string, { msg: string; ts?: string }> {
  const out = { ...next };
  for (const [rid, v] of Object.entries(prev)) {
    const newVal = next[rid];
    if (!newVal?.msg?.trim() && v?.msg?.trim()) {
      out[rid] = v;
    }
  }
  return out;
}

/** 新数据中有效预览占比过低时不写缓存，避免把异常响应（全空/大量空）持久化 */
function shouldCacheLastMsg(
  lastMsgMap: Record<string, { msg: string; ts?: string }>,
  listLength: number
): boolean {
  if (listLength === 0) return false;
  const nonEmpty = Object.values(lastMsgMap).filter((v) => v?.msg?.trim()).length;
  return nonEmpty >= Math.max(1, listLength * 0.15);
}

/** 自定义消息类型 → 预览文案（统一用于列表预览和懒加载补齐） */
function customMsgPreview(msgType: string | undefined, tr: (key: string) => string): string {
  if (!msgType) return '';
  const map: Record<string, string> = {
    group_call_started: tr('im.groupCallInProgress'),
    group_call_ended: tr('im.groupCallEnded'),
    call_started: tr('im.voiceCallMsg'),
    call_ended: tr('im.callEnded'),
    call_missed: tr('im.callMissed'),
    recalled: tr('im.recallMessage'),
  };
  return map[msgType] || '';
}

/** 从 lastMessage 对象提取预览文案（兼容 msg/message/text/content 及附件类型；RC 与后端多种结构） */
function extractLastMessagePreview(
  lm: Record<string, unknown> | undefined,
  t: (key: string) => string
): string {
  if (!lm || typeof lm !== 'object') return '';

  const preview = customMsgPreview(lm.t as string | undefined, t);
  if (preview) return preview;

  const raw = (lm.msg ?? lm.message ?? lm.text ?? lm.content) as string | undefined;
  const text = typeof raw === 'string' ? raw.trim() : String(raw ?? '').trim();
  if (text) return text;

  const atts = lm.attachments as Array<Record<string, unknown> | undefined> | undefined;
  if (Array.isArray(atts) && atts.length > 0) {
    const hasImg = atts.some((a) => a && (a.image_url || a.image_type));
    const hasAud = atts.some((a) => a && (a.audio_url || a.audio_type));
    const hasFile = atts.some(
      (a) => a && (a.title_link || a.title) && !a.image_url && !a.audio_url
    );
    if (hasImg) return t('im.imageLabel');
    if (hasAud) return t('im.voiceLabel');
    if (hasFile) return t('im.fileLabel');
    return t('im.attachmentLabel');
  }
  return '';
}

/** 微信风格时间：今天/昨天 HH:mm，本周显示星期X，更早显示日期 */
function formatTimeWeChat(ts: string | undefined, t: (key: string) => string): string {
  if (!ts) return '';
  try {
    const d = new Date(ts);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today.getTime() - 86400000);
    const msgDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const hh = d.getHours();
    const mm = d.getMinutes();
    const timeStr = (hh < 10 ? '0' + hh : hh) + ':' + (mm < 10 ? '0' + mm : mm);
    if (msgDay.getTime() === today.getTime()) return timeStr;
    if (msgDay.getTime() === yesterday.getTime()) return `${t('im.yesterday')} ${timeStr}`;
    const diffDays = Math.floor((today.getTime() - msgDay.getTime()) / 86400000);
    if (diffDays < 7 && d.getDay() !== now.getDay()) {
      return t(`im.weekday${d.getDay()}`);
    }
    if (d.getFullYear() === now.getFullYear()) {
      return `${d.getMonth() + 1}/${d.getDate()}`;
    }
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
  } catch {
    return '';
  }
}

const SELECTED_BG = '#ecf5ff';
const SELECTED_COLOR = '#409eff';
const TRIGGER_TEXT_COLOR = '#909399';
const PAGE_BG_NEAR_WHITE = '#f7f8fa';
const FILTER_BORDER_COLOR = '#e8e9eb';

const FILTER_OPTION_KEYS: { key: string; i18nKey: string; icon: string; badge?: boolean }[] = [
  { key: 'all', i18nKey: 'filterAll', icon: 'comments-o', badge: true },
  { key: 'unread', i18nKey: 'filterUnread', icon: 'square-o', badge: true },
  { key: 'at', i18nKey: 'filterAt', icon: 'at' },
  { key: 'single', i18nKey: 'filterSingle', icon: 'user-o' },
  { key: 'group', i18nKey: 'filterGroup', icon: 'users' },
];

function getDropdownWidth(screenWidth: number) {
  const base = rpx(280);
  const maxByScreen = Math.min(screenWidth * 0.44, 260);
  return Math.round(Math.min(base, Math.max(160, maxByScreen)));
}

/** 左滑露出三个操作的宽度：蓝色「标为未读」最宽，其次不显示，删除稍窄 */
const SWIPE_ACTION_WIDTH = rpx(320);
const SWIPE_BTN_WIDTHS = [rpx(120), rpx(110), rpx(90)] as const; // 标为未读、不显示、删除

const SWIPE_ACTION_COLORS = ['#409eff', '#e6a23c', '#f56c6c'] as const; // 第一个按钮颜色随状态，后两个固定

const SWIPE_ANIM_DURATION = 200;
const SWIPE_EASING = Easing.out(Easing.cubic);

interface SwipeableRowProps {
  rowId: string;
  openRowRid: string | null;
  onOpenChange: (rid: string | null) => void;
  children: React.ReactNode;
  hasUnread: boolean;
  onMarkUnread: () => void;
  onMarkRead: () => void;
  onHide: () => void;
  onDelete: () => void;
}

const SWIPE_OPEN_THRESHOLD = 0.4; // 超过总宽 40% 或快速左滑即视为打开

function SwipeableRow({
  rowId,
  openRowRid,
  onOpenChange,
  children,
  hasUnread,
  onMarkUnread,
  onMarkRead,
  onHide,
  onDelete,
}: SwipeableRowProps) {
  const translateX = useRef(new Animated.Value(0)).current;
  const lastOffset = useRef(0);
  const currentXRef = useRef(0); // 与 translateX 同步，用于松手/终止时准确判断

  React.useEffect(() => {
    const id = translateX.addListener(({ value }) => {
      currentXRef.current = value;
    });
    return () => translateX.removeListener(id);
  }, [translateX]);

  const runTo = useCallback(
    (toValue: number, onDone?: () => void) => {
      lastOffset.current = toValue;
      currentXRef.current = toValue;
      const isClosing = toValue === 0;
      if (isClosing) {
        // 右滑关闭：不先 stopAnimation，直接从当前值 timing 到 0，减少一帧延迟；用 ease-out 曲线更顺滑
        Animated.timing(translateX, {
          toValue: 0,
          duration: 200,
          easing: Easing.bezier(0.33, 0.01, 0.2, 1),
          useNativeDriver: true,
        }).start(({ finished }) => {
          if (finished) onDone?.();
        });
      } else {
        translateX.stopAnimation(() => {
          Animated.timing(translateX, {
            toValue,
            duration: SWIPE_ANIM_DURATION,
            easing: SWIPE_EASING,
            useNativeDriver: true,
          }).start(onDone ?? undefined);
        });
      }
    },
    [translateX]
  );

  /** 根据当前位移或手势参数决定打开/关闭，并动画到终点，避免卡在一半 */
  const snapToEnd = useCallback(
    (gestureDx: number, vx: number) => {
      const threshold = SWIPE_ACTION_WIDTH * SWIPE_OPEN_THRESHOLD;
      // 明显往右滑（关闭手势）时一律关闭
      const isClosingGesture = gestureDx > 12 || vx > 0.12;
      if (isClosingGesture) {
        runTo(0);
        return;
      }
      // 明显往左滑（打开手势）时一律打开，避免误判成“关闭”导致卡在中间
      const isOpeningGesture = gestureDx < -12 || vx < -0.12;
      if (isOpeningGesture) {
        onOpenChange(rowId);
        runTo(-SWIPE_ACTION_WIDTH);
        return;
      }
      const fromGesture = lastOffset.current + gestureDx;
      const fromValue = currentXRef.current;
      const open =
        fromGesture < -threshold ||
        fromValue < -threshold ||
        vx < -0.25;
      if (open) {
        onOpenChange(rowId);
      }
      runTo(open ? -SWIPE_ACTION_WIDTH : 0);
    },
    [runTo, rowId, onOpenChange]
  );

  // 非当前打开行：立即收起；rowId 变化时（如 FlatList 复用）也强制同步
  React.useEffect(() => {
    if (openRowRid !== rowId) {
      lastOffset.current = 0;
      currentXRef.current = 0;
      translateX.setValue(0);
    }
  }, [openRowRid, rowId, translateX]);

  const prevRowIdRef = React.useRef(rowId);
  React.useEffect(() => {
    if (prevRowIdRef.current !== rowId) {
      prevRowIdRef.current = rowId;
      lastOffset.current = 0;
      currentXRef.current = 0;
      translateX.setValue(0);
    }
  }, [rowId, translateX]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6,
        onPanResponderGrant: () => {
          if (openRowRid !== rowId) onOpenChange(null);
        },
        onPanResponderMove: (_, g) => {
          const next = lastOffset.current + g.dx;
          const clamped = Math.min(0, Math.max(-SWIPE_ACTION_WIDTH, next));
          translateX.setValue(clamped);
        },
        onPanResponderRelease: (_, g) => {
          snapToEnd(g.dx, g.vx);
        },
        onPanResponderTerminate: (_, g) => {
          // 手势被系统打断（如列表滚动、来电）时也强制收尾，避免卡在一半
          snapToEnd(g.dx, g.vx);
        },
      }),
    [translateX, rowId, openRowRid, onOpenChange, snapToEnd]
  );

  const { t } = useTranslation();
  const firstLabel = hasUnread ? t('message.markRead') : t('message.markUnread');
  const firstHandler = hasUnread ? onMarkRead : onMarkUnread;
  const actionLabels = [firstLabel, t('message.hide'), t('message.delete')] as const;
  const handlers = [firstHandler, onHide, onDelete];

  return (
    <View style={styles.swipeRowWrap}>
      <View style={styles.swipeActions}>
        {actionLabels.map((label, i) => (
          <Pressable
            key={label + i}
            style={[
              styles.swipeBtn,
              {
                width: SWIPE_BTN_WIDTHS[i],
                backgroundColor: SWIPE_ACTION_COLORS[i],
                borderRightWidth: i < actionLabels.length - 1 ? StyleSheet.hairlineWidth : 0,
                borderRightColor: 'rgba(255,255,255,0.45)',
              },
            ]}
            onPress={() => {
              runTo(0, () => onOpenChange(null));
              handlers[i]();
            }}
          >
            <Text style={styles.swipeBtnText}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {/* 不在触摸/滑动开始时关掉其它行，松手打开本条时由 openRowRid 变化触发其它行关闭，实现一次滑动完成「关上一条+打开本条」 */}
      <Animated.View
        style={[styles.swipeContent, { transform: [{ translateX }] }]}
        {...panResponder.panHandlers}
      >
        {children}
      </Animated.View>
    </View>
  );
}

/** Tab 栏高度（不含 safe area），与 React Navigation 默认一致 */
const TAB_BAR_HEIGHT = 49;

export default function MessageScreen() {
  const navigation = useNavigation<any>();
  const { t, i18n } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  useEffect(() => {
    navigation.setOptions({ title: t('tabs.message'), tabBarLabel: t('tabs.message') });
  }, [navigation, t, i18n.language]);
  const { client, isConnected } = useRcRealtime();
  const { width: screenWidth } = useWindowDimensions();
  const listContentPaddingBottom = 0;
  const dropdownWidth = useMemo(() => getDropdownWidth(screenWidth), [screenWidth]);
  const filterBarPaddingH = useMemo(
    () => Math.min(rpx(24), screenWidth * 0.065),
    [screenWidth]
  );
  const filterOptions = useMemo(
    () => FILTER_OPTION_KEYS.map(({ i18nKey, ...rest }) => ({ ...rest, label: t(`message.${i18nKey}`) })),
    [t]
  );
  const [list, setList] = useState<RcSubscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filterKey, setFilterKey] = useState('all');
  const [dropdownVisible, setDropdownVisible] = useState(false);
  const [rcUnavailable, setRcUnavailable] = useState(false);
  const [groupDisplayNames, setGroupDisplayNames] = useState<Record<string, string>>({});
  const [hiddenRids, setHiddenRids] = useState<Set<string>>(new Set());
  const hiddenRidsLoaded = useRef(false);
  const [openRowRid, setOpenRowRid] = useState<string | null>(null);
  /** 最近消息缓存：用于列表预览 & 判断房间是否真正有消息（防止误删有内容的会话） */
  const [lastMessageMap, setLastMessageMap] = useState<
    Record<string, { msg: string; ts?: string }>
  >({});
  /** 群聊（p/c）最多 9 个成员头像/首字，用于微信风格九宫格头像 */
  const [groupAvatarListMap, setGroupAvatarListMap] = useState<
    Record<string, Array<{ uri?: string; letter: string }>>
  >({});
  /** 房间设置（置顶/免打扰），用于列表排序与免打扰图标 */
  const [roomSettingsMap, setRoomSettingsMap] = useState<
    Record<string, { mute?: boolean; pin?: boolean }>
  >({});
  /** 工作通知最新一条消息时间（用于工作通知行右侧展示） */
  const [notifyLatestTime, setNotifyLatestTime] = useState<string>('');
  /** 工作通知未读数量（列表长度；进入工作通知页并查看后会调全部已读，数量清空） */
  const [notifyUnreadCount, setNotifyUnreadCount] = useState(0);
  /** 是否有未读工作通知（用于「未读」筛选下是否显示工作通知行） */
  const [hasUnreadNotify, setHasUnreadNotify] = useState(false);
  /** 草稿 Map（roomId -> 未发送文本），微信风格：列表预览显示红色 */
  const [draftMap, setDraftMap] = useState<DraftMap>({});
  /** 刚发送的消息（乐观更新），返回列表时优先展示 */
  const [recentSentMap, setRecentSentMap] = useState<Record<string, { msg: string; ts: string }>>({});
  const triggerRef = useRef<View>(null);
  const userMapRef = useRef<Map<number, SystemUserVO>>(new Map());
  const lastLoadTsRef = useRef(0);
  const loadingAvatarRidsRef = useRef<Set<string>>(new Set());
  const loadingLastMsgRidsRef = useRef<Set<string>>(new Set()); // 懒加载 lastMessage 时防重复请求
  const recalledRidsRef = useRef<Set<string>>(new Set()); // 本会话已撤回的房间，load/刷新后保留「你撤回了一条消息」
  const loadRetryCountRef = useRef(0); // token 为空时重试次数（跨端一致：Android 登录后 token 可能稍晚就绪）
  const loadRetryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const MIN_LOAD_INTERVAL_MS = 15000; // 15 秒内不重复全量拉取（限流）
  const LOAD_RETRY_DELAYS_MS = [600, 1600]; // token 为空时两次重试延迟

  /** 有内容/未读的会话应当重新出现在列表中（即使之前被「不显示」过） */
  const shouldUnhide = useCallback(
    (sub: RcSubscription): boolean => {
      const unread = sub.unread ?? 0;
      if (unread > 0) return true;
      const lm = sub.lastMessage as Record<string, unknown> | undefined;
      const preview = extractLastMessagePreview(lm, t);
      return !!preview && preview.trim().length > 0;
    },
    [t]
  );

  /** 根据最新订阅列表，把已经有内容/未读的房间从 hiddenRids 中移除（含持久化），用于「再次发消息后自动恢复到列表」 */
  const unhideRoomsWithContent = useCallback((subs: RcSubscription[]) => {
    if (!hiddenRidsLoaded.current) return;
    const unhideSet = new Set<string>();
    subs.forEach((s) => {
      if (shouldUnhide(s) && hiddenRids.has(s.rid)) {
        unhideSet.add(s.rid);
      }
    });
    if (unhideSet.size === 0) return;
    setHiddenRids((prev) => {
      let changed = false;
      const next = new Set(prev);
      unhideSet.forEach((rid) => {
        if (next.delete(rid)) changed = true;
      });
      if (changed) {
        const arr = [...next];
        AsyncStorage.setItem(IM_HIDDEN_RIDS_KEY, JSON.stringify(arr)).catch(() => {});
        setHiddenRoomIds(arr).catch(() => {});
      }
      return changed ? next : prev;
    });
  }, [hiddenRids, shouldUnhide]);

  const registerSwipeMenuClose = useRegisterSwipeMenuClose();
  useEffect(() => {
    if (!registerSwipeMenuClose) return;
    return registerSwipeMenuClose(() => setOpenRowRid(null));
  }, [registerSwipeMenuClose]);

  const mergeRecalledIntoLastMsg = useCallback(
    (map: Record<string, { msg: string; ts?: string }>) => {
      const r = recalledRidsRef.current;
      if (r.size === 0) return map;
      const next = { ...map };
      for (const rid of r) next[rid] = { msg: t('im.recallMessage') };
      return next;
    },
    [t]
  );

  // 从本地加载「不显示」列表
  useEffect(() => {
    AsyncStorage.getItem(IM_HIDDEN_RIDS_KEY)
      .then((raw) => {
        if (raw) {
          try {
            const arr = JSON.parse(raw) as string[];
            if (Array.isArray(arr)) setHiddenRids(new Set(arr));
          } catch {
            // 忽略解析错误
          }
        }
        hiddenRidsLoaded.current = true;
      })
      .catch(() => { hiddenRidsLoaded.current = true; });
  }, []);

  // 持久化「不显示」列表到本地
  useEffect(() => {
    if (!hiddenRidsLoaded.current) return;
    AsyncStorage.setItem(IM_HIDDEN_RIDS_KEY, JSON.stringify([...hiddenRids]));
  }, [hiddenRids]);

  // 加载系统用户列表（用于将 RC 用户名映射回真实姓名）
  const loadUserMap = useCallback(async () => {
    try {
      const users = await getSimpleUserList();
      const map = new Map<number, SystemUserVO>();
      users.forEach((u) => map.set(u.id, u));
      userMapRef.current = map;
    } catch {
      // 忽略
    }
  }, []);

  /** 会话展示名：群组优先用后端存储的展示名，否则用 RC 的 fname/name（你改过的群名在后端或 RC 里）；单聊用 yu_ 映射真实姓名 */
  const resolveDisplayName = useCallback((sub: RcSubscription): string => {
    if (sub.t === 'p' || sub.t === 'c') {
      const stored = groupDisplayNames[sub.rid];
      if (stored) return stored;
      return sub.fname || sub.name || t('message.groupChat');
    }
    const name = sub.fname || sub.name;
    if (name?.startsWith('yu_')) {
      const yudaoId = parseInt(name.substring(3), 10);
      if (!isNaN(yudaoId)) {
        const user = userMapRef.current.get(yudaoId);
        if (user) return user.nickname || user.username || name;
      }
    }
    return name || sub.rid;
  }, [groupDisplayNames]);

  /** 最近一条消息的预览文案；优先：草稿(红) > 刚发送(乐观) > lastMessageMap > sub.lastMessage */
  const getLastMessagePreview = useCallback(
    (sub: RcSubscription): string => {
      const recent = recentSentMap[sub.rid]?.msg;
      if (recent != null && String(recent).trim() !== '') return String(recent).trim();
      const fromMap = lastMessageMap[sub.rid]?.msg;
      if (fromMap != null && String(fromMap).trim() !== '') return String(fromMap).trim();
      const preview = extractLastMessagePreview(sub.lastMessage as Record<string, unknown> | undefined, t);
      return preview || t('message.noMessage');
    },
    [lastMessageMap, recentSentMap, t]
  );

  /** 列表项预览：有草稿显示草稿（红色），否则显示最后一条消息 */
  const getItemPreview = useCallback(
    (item: RcSubscription): { text: string; isDraft: boolean } => {
      const draft = draftMap[item.rid];
      if (draft) return { text: draft, isDraft: true };
      return { text: getLastMessagePreview(item), isDraft: false };
    },
    [draftMap, getLastMessagePreview]
  );

  /** 懒加载 lastMessage：当预览为「暂无消息」时按需拉取，弥补后端仅补齐前 50 个的边界情况 */
  const supplementLastMessageLazy = useCallback(
    (sub: RcSubscription) => {
      const rid = sub.rid;
      if (!rid || rid.startsWith('new:')) return;
      if (loadingLastMsgRidsRef.current.has(rid)) return;
      if (draftMap[rid]) return;
      if (recentSentMap[rid]?.msg) return;
      if (lastMessageMap[rid]?.msg) return;
      if (extractLastMessagePreview(sub.lastMessage as Record<string, unknown> | undefined, t)) return;
      loadingLastMsgRidsRef.current.add(rid);
      const roomType = sub.t || 'd';
      getRoomLastMessage(rid, roomType)
        .then((msg) => {
          if (!msg) return;
          let text = customMsgPreview(msg.t, t);
          if (!text) text = (msg.msg ?? '').trim();
          if (!text && msg.attachments?.length) {
            const a = msg.attachments[0];
            if (a?.image_url || a?.image_type) text = t('im.imageLabel');
            else if (a?.audio_url || a?.audio_type) text = t('im.voiceLabel');
            else if (a?.title_link || a?.title || msg.file) text = t('im.fileLabel');
            else text = t('im.attachmentLabel');
          }
          if (text) {
            setLastMessageMap((prev) => {
              const next = { ...prev, [rid]: { msg: text, ts: msg.ts } };
              setCachedLastMsg(next);
              return next;
            });
          }
        })
        .catch(() => {})
        .finally(() => loadingLastMsgRidsRef.current.delete(rid));
    },
    [draftMap, recentSentMap, lastMessageMap, t]
  );

  /** 群头像懒加载：进入可视区时再拉 members，避免首屏批量请求 */
  const loadGroupAvatarLazy = useCallback((rid: string, roomType?: 'p' | 'c') => {
    if (!rid || rid.startsWith('new:')) return;
    if (loadingAvatarRidsRef.current.has(rid)) return;
    if (groupAvatarListMap[rid]?.length) return;
    loadingAvatarRidsRef.current.add(rid);
    getGroupMembers(rid, roomType)
      .then((res) => {
        const members = (res?.members as Array<{ username?: string; name?: string }>) ?? [];
        const avatarList: Array<{ uri?: string; letter: string }> = [];
        for (let i = 0; i < Math.min(9, members.length); i++) {
          const m = members[i];
          const username = m?.username ?? m?.name ?? '';
          let uri: string | undefined;
          let letter = '?';
          if (username.startsWith('yu_')) {
            const id = parseInt(username.substring(3), 10);
            if (!isNaN(id)) {
              const user = userMapRef.current.get(id);
              if (user) {
                uri = user.avatar;
                letter = (user.nickname || user.username || username).charAt(0);
              }
            }
          }
          if (letter === '?') letter = (username || '?').charAt(0);
          avatarList.push({ uri, letter });
        }
        if (avatarList.length) {
          setGroupAvatarListMap((prev) => {
            const next = { ...prev, [rid]: avatarList };
            setCachedGroupAvatars(next);
            return next;
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        loadingAvatarRidsRef.current.delete(rid);
      });
  }, [groupAvatarListMap]);

  const onViewableItemsChangedRef = useRef(
    ({ viewableItems }: { viewableItems: Array<{ item: RcSubscription }> }) => {
      viewableItems.forEach(({ item }) => {
        if ((item.t === 'p' || item.t === 'c') && item.rid) {
          loadGroupAvatarLazy(item.rid, item.t as 'p' | 'c');
        }
        supplementLastMessageLazy(item);
        prefetchRoomHistoryLazy(item);
      });
    }
  );
  onViewableItemsChangedRef.current = ({ viewableItems }: { viewableItems: Array<{ item: RcSubscription }> }) => {
    viewableItems.forEach(({ item }) => {
      if ((item.t === 'p' || item.t === 'c') && item.rid) {
        loadGroupAvatarLazy(item.rid, item.t as 'p' | 'c');
      }
      supplementLastMessageLazy(item);
      prefetchRoomHistoryLazy(item);
    });
  };

  const onViewableItemsChanged = useCallback(
    (info: { viewableItems: Array<{ item: RcSubscription }> }) => {
      onViewableItemsChangedRef.current(info);
    },
    []
  );

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 25,
    minimumViewTime: 100,
  }).current;

  /** 私聊优先用系统用户头像，未设置则返回 undefined（列表项用首字占位） */
  const getItemAvatarUri = useCallback((sub: RcSubscription): string | undefined => {
    if (sub.t !== 'd') return undefined;
    const name = sub.fname || sub.name;
    if (!name?.startsWith('yu_')) return undefined;
    const id = parseInt(name.substring(3), 10);
    if (isNaN(id)) return undefined;
    return userMapRef.current.get(id)?.avatar;
  }, []);

  const load = useCallback(async (forceRefresh = false) => {
    const now = Date.now();
    const shouldThrottle = !forceRefresh && now - lastLoadTsRef.current < MIN_LOAD_INTERVAL_MS;
    let hasCache = false;

    try {
      const token = await getRcToken();
      if (!token) {
        const retryIndex = loadRetryCountRef.current;
        if (retryIndex < LOAD_RETRY_DELAYS_MS.length) {
          const delay = LOAD_RETRY_DELAYS_MS[retryIndex];
          loadRetryCountRef.current = retryIndex + 1;
          setLoading(true);
          setRefreshing(false);
          loadRetryTimeoutRef.current = setTimeout(() => {
            loadRetryTimeoutRef.current = null;
            load(forceRefresh);
          }, delay);
          return;
        }
        loadRetryCountRef.current = 0;
        setRcUnavailable(true);
        setList([]);
        setLoading(false);
        setRefreshing(false);
        return;
      }
      loadRetryCountRef.current = 0;
      setRcUnavailable(false);
      if (userMapRef.current.size === 0) await loadUserMap();

      // 0. 与服务端同步「不显示」列表，保证 iOS/Android 一致（接口未实现时保留本地）
      try {
        const serverHidden = await getHiddenRoomIds();
        if (serverHidden && Array.isArray(serverHidden) && serverHidden.length >= 0) {
          setHiddenRids(new Set(serverHidden));
          await AsyncStorage.setItem(IM_HIDDEN_RIDS_KEY, JSON.stringify(serverHidden));
        }
      } catch {
        // 忽略，继续用本地
      }

      // 1. 缓存优先：先读本地缓存并立即展示
      const [cachedList, cachedLastMsg, cachedAvatars, cachedSettings, cachedGroupNames] = await Promise.all([
        getCachedList(),
        getCachedLastMsg(),
        getCachedGroupAvatars(),
        getCachedRoomSettings(),
        getCachedGroupDisplayNames(),
      ]);
      hasCache = !!(cachedList && cachedList.length > 0);
      if (hasCache && cachedList) {
        setList(cachedList);
        if (cachedLastMsg) setLastMessageMap(mergeRecalledIntoLastMsg(cachedLastMsg));
        if (cachedAvatars) setGroupAvatarListMap(cachedAvatars);
        if (cachedSettings) setRoomSettingsMap(cachedSettings);
        if (cachedGroupNames) setGroupDisplayNames(cachedGroupNames);
        setLoading(false);
      }

      // 2. 限流：短时间重复 focus 不重复全量拉取
      if (shouldThrottle && hasCache) {
        setRefreshing(false);
        if (cachedList?.length) prefetchRoomHistories(cachedList);
        return;
      }

      if (!hasCache) setLoading(true);
      lastLoadTsRef.current = now;

      // 3. 静默刷新：优先用聚合接口一次拉全量，减少请求
      const init = await getImInit();
      if (init?.token && init?.subscriptions) {
        updateTokenFromInit(init);
        const data = init.subscriptions.filter((s) => s.rid && s.name);
        setList(data);
        // 如果用户在「我的群聊」等入口重新发了消息（会话已有内容/未读），则自动取消隐藏，让其重新回到消息列表
        unhideRoomsWithContent(data);
        const roomIds = data.map((s) => s.rid);
        const normalized: Record<string, { mute?: boolean; pin?: boolean }> = {};
        if (init.roomSettings && typeof init.roomSettings === 'object') {
          for (const [k, v] of Object.entries(init.roomSettings)) {
            if (v && typeof v === 'object') {
              normalized[String(k)] = { mute: !!v.mute, pin: !!v.pin };
            }
          }
        }
        try {
          const overrides = await getRoomSettingsOverrides();
          if (overrides && typeof overrides === 'object') {
            for (const [rid, s] of Object.entries(overrides)) {
              if (s && typeof s === 'object') {
                const key = String(rid);
                normalized[key] = { ...normalized[key], ...s };
              }
            }
          }
        } catch {
          // ignore
        }
        setRoomSettingsMap(normalized);
        setCachedRoomSettings(normalized);
        setGroupDisplayNames(init.groupDisplayNames ?? {});
        setCachedGroupDisplayNames(init.groupDisplayNames ?? {});
        const lastMsgMap: Record<string, { msg: string; ts?: string }> = {};
        data.forEach((s) => {
          const lm = s.lastMessage as Record<string, unknown> | undefined;
          const msg = extractLastMessagePreview(lm, t);
          const ts = (lm && typeof lm === 'object' ? (lm.ts as string) : undefined) ?? s.ts;
          lastMsgMap[s.rid] = { msg, ts };
        });
        const merged = mergeRecalledIntoLastMsg(lastMsgMap);
        setLastMessageMap((prev) => mergeLastMsgMap(prev, merged));
        setCachedList(data);
        if (shouldCacheLastMsg(merged, data.length)) setCachedLastMsg(merged);
        clearRecentSentForRids(data.map((s) => s.rid));
        prefetchRoomHistories(data); // 预取顶部会话历史，点开即显
        // 群头像改为懒加载，不在此处批量拉取
      } else {
        // 降级：聚合接口失败时走分散请求
        const token = await getRcToken();
        if (!token) {
          setRcUnavailable(true);
          setList([]);
          setLoading(false);
          setRefreshing(false);
          return;
        }
        const data = await getSubscriptions();
        setList(data);
        // 同上：有内容/未读的房间自动从隐藏列表恢复
        unhideRoomsWithContent(data);
        const roomIds = data.map((s) => s.rid);
        try {
          const [batch, overrides] = await Promise.all([
            getBatchUserSettings(roomIds),
            getRoomSettingsOverrides(),
          ]);
          const normalized: Record<string, { mute?: boolean; pin?: boolean }> = {};
          if (batch && typeof batch === 'object') {
            for (const [k, v] of Object.entries(batch)) {
              if (v && typeof v === 'object') {
                const entry = v as { mute?: boolean; pin?: boolean };
                normalized[String(k)] = { mute: !!entry.mute, pin: !!entry.pin };
              }
            }
          }
          if (overrides && typeof overrides === 'object') {
            for (const [rid, s] of Object.entries(overrides)) {
              if (s && typeof s === 'object') {
                const key = String(rid);
                normalized[key] = { ...normalized[key], ...s };
              }
            }
          }
          setRoomSettingsMap(normalized);
          setCachedRoomSettings(normalized);
        } catch {
          // 失败时保留原 roomSettingsMap
        }
        const groupRids = data.filter((s) => s.t === 'p' || s.t === 'c').map((s) => s.rid);
        let groupDisplayNamesMap: Record<string, string> = {};
        if (groupRids.length > 0) {
          groupDisplayNamesMap = await getGroupDisplayNames(groupRids);
          setGroupDisplayNames(groupDisplayNamesMap);
          setCachedGroupDisplayNames(groupDisplayNamesMap);
        } else {
          setGroupDisplayNames({});
        }
        const lastMsgMap: Record<string, { msg: string; ts?: string }> = {};
        data.forEach((s) => {
          const lm = s.lastMessage as Record<string, unknown> | undefined;
          const msg = extractLastMessagePreview(lm, t);
          const ts = (lm && typeof lm === 'object' ? (lm.ts as string) : undefined) ?? s.ts;
          lastMsgMap[s.rid] = { msg, ts };
        });
        const merged = mergeRecalledIntoLastMsg(lastMsgMap);
        setLastMessageMap((prev) => mergeLastMsgMap(prev, merged));
        setCachedList(data);
        if (shouldCacheLastMsg(merged, data.length)) setCachedLastMsg(merged);
        clearRecentSentForRids(data.map((s) => s.rid));
        prefetchRoomHistories(data); // 预取顶部会话历史，点开即显
        // 群头像改为懒加载
      }
      try {
        const notifyList = await getUnreadNotifyMessageList();
        const count = notifyList?.length ?? 0;
        const hasUnread = count > 0;
        setNotifyUnreadCount(count);
        setHasUnreadNotify(hasUnread);
        if (hasUnread) {
          const latest = notifyList!.reduce((a, b) =>
            (a.createTime && b.createTime && new Date(b.createTime) > new Date(a.createTime) ? b : a)
          );
          setNotifyLatestTime(formatTimeWeChat(latest.createTime, t));
        } else {
          setNotifyLatestTime('');
        }
      } catch {
        setNotifyLatestTime('');
        setNotifyUnreadCount(0);
        setHasUnreadNotify(false);
      }
    } catch {
      if (!hasCache) setList([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [loadUserMap, mergeRecalledIntoLastMsg, t]);

  const applyRecalledRids = useCallback((rids: string[]) => {
    if (rids.length === 0) return;
    for (const rid of rids) recalledRidsRef.current.add(rid);
    setLastMessageMap((prev) => {
      const next = { ...prev };
      for (const rid of rids) next[rid] = { msg: t('im.recallMessage') };
      return next;
    });
    setRecentSentMap((prev) => {
      const next = { ...prev };
      for (const rid of rids) delete next[rid];
      return next;
    });
    rids.forEach((rid) => clearRecentSent(rid));
  }, [t]);

  const isFocusedRef = useRef(true);

  useAppFocusEffect(
    useCallback(() => {
      isFocusedRef.current = true;
      // 切回消息 Tab 时强制全量刷新一次，保证新建/重新出现的会话立刻可见
      load(true).finally(() => {
        applyRecalledRids(consumePendingRecalledRids());
      });
      const loadDrafts = () => getDraftMap().then(setDraftMap);
      loadDrafts();
      getRecentSentMap().then(setRecentSentMap);
      const t = setTimeout(() => {
        loadDrafts();
        getRecentSentMap().then(setRecentSentMap);
      }, 250);
      return () => {
        isFocusedRef.current = false;
        clearTimeout(t);
        if (loadRetryTimeoutRef.current) {
          clearTimeout(loadRetryTimeoutRef.current);
          loadRetryTimeoutRef.current = null;
        }
      };
    }, [load, applyRecalledRids])
  );

  /** WebSocket 增量更新：仅当消息列表处于焦点时才刷新，避免在聊天页时覆盖为「暂无消息」 */
  const refreshDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshSubscriptionsOnly = useCallback(() => {
    if (!isFocusedRef.current) return;
    if (refreshDebounceRef.current) clearTimeout(refreshDebounceRef.current);
    refreshDebounceRef.current = setTimeout(async () => {
      refreshDebounceRef.current = null;
      if (!isFocusedRef.current) return;
      try {
        const data = await getSubscriptions(true);
        if (!isFocusedRef.current || !Array.isArray(data) || data.length === 0) return;
        const lastMsgMap: Record<string, { msg: string; ts?: string }> = {};
        data.forEach((s) => {
          const lm = s.lastMessage as Record<string, unknown> | undefined;
          const msg = extractLastMessagePreview(lm, t);
          const ts = (lm && typeof lm === 'object' ? (lm.ts as string) : undefined) ?? s.ts;
          lastMsgMap[s.rid] = { msg, ts };
        });
        const merged = mergeRecalledIntoLastMsg(lastMsgMap);
        setList((prev) => {
          const newMap = new Map(data.map((s) => [s.rid, s]));
          const result: RcSubscription[] = [];
          for (const item of prev) {
            const next = newMap.get(item.rid);
            if (next) {
              result.push(isSubscriptionSame(item, next) ? item : next);
              newMap.delete(item.rid);
            }
          }
          for (const s of newMap.values()) result.push(s);
          return result;
        });
        setLastMessageMap((prev) => mergeLastMsgMap(prev, merged));
        setCachedList(data);
        if (shouldCacheLastMsg(merged, data.length)) setCachedLastMsg(merged);
        clearRecentSentForRids(data.map((s) => s.rid));
        prefetchRoomHistories(data); // 增量刷新后也预取，保持顶部会话就绪
        // WebSocket 增量更新时，同步恢复有内容的隐藏会话
        unhideRoomsWithContent(data);
      } catch {
        // 忽略
      }
    }, 300);
  }, [mergeRecalledIntoLastMsg, t]);

  // 订阅 RC 实时：会话列表变更时刷新（仅焦点时生效）
  useEffect(() => {
    if (!isConnected) return;
    const unsub = client.subscribeUserSubscriptions(refreshSubscriptionsOnly);
    return () => {
      unsub();
      if (refreshDebounceRef.current) {
        clearTimeout(refreshDebounceRef.current);
        refreshDebounceRef.current = null;
      }
    };
  }, [refreshSubscriptionsOnly, isConnected, client]);

  // 全局来电监听：在消息列表页检测来电信号并跳转接听页
  useEffect(() => {
    if (!isConnected) return;
    const myUserId = getUserId();
    const unsub = client.onIncomingCall((payload) => {
      if (payload.callId <= 0) return;
      if (payload.callerId === myUserId) return;
      if (payload.isGroupCall) return;
      router.push({
        pathname: '/im/incoming-call',
        params: {
          callId: String(payload.callId),
          callerName: payload.callerName,
          callerId: String(payload.callerId),
          mode: payload.mode,
          conversationId: payload.conversationId,
        },
      } as any);
    });
    return unsub;
  }, [isConnected, client, router]);

  // 订阅撤回通知：聊天室撤回成功后更新列表预览为「你撤回了一条消息」
  useEffect(() => {
    const unsub = onMessageRecalled((rid) => applyRecalledRids([rid]));
    return unsub;
  }, [applyRecalledRids]);

  const unreadCount = list.reduce((sum, x) => sum + (x.unread ?? 0), 0);
  const atCount = list.reduce((sum, x) => sum + (x.userMentions ?? 0), 0);

  /**
   * 筛选逻辑：
   * - 筛选作用于 IM 会话列表 → displayList；同时决定是否显示「工作通知」行。
   * - 全部：显示工作通知 + 全部 IM 会话。
   * - 未读：仅当有未读工作通知时显示工作通知，下方为未读 IM 会话。
   * - @我 / 单聊 / 群聊：不显示工作通知，只显示对应类型的 IM 会话。
   */
  /** 取会话最后活动时间戳（用于排序：新消息排上） */
  const getLastActivityTs = useCallback(
    (item: RcSubscription): number => {
      const ts =
        recentSentMap[item.rid]?.ts ??
        lastMessageMap[item.rid]?.ts ??
        (item.lastMessage && typeof item.lastMessage === 'object' && 'ts' in item.lastMessage
          ? (item.lastMessage as { ts?: string }).ts
          : undefined) ??
        item.ts;
      if (typeof ts === 'number') return ts > 1e12 ? ts : ts * 1000;
      if (typeof ts === 'string') return new Date(ts).getTime() || 0;
      return 0;
    },
    [lastMessageMap, recentSentMap]
  );

  const displayList = useMemo(() => {
    let arr = list.filter((s) => !hiddenRids.has(s.rid));

    // 按筛选项过滤
    if (filterKey === 'unread') arr = arr.filter((x) => (x.unread ?? 0) > 0);
    else if (filterKey === 'at') arr = arr.filter((x) => (x.userMentions ?? 0) > 0);
    else if (filterKey === 'single') arr = arr.filter((x) => x.t === 'd');
    else if (filterKey === 'group') arr = arr.filter((x) => x.t === 'p' || x.t === 'c');

    // 新会话草稿：从通讯录进入、输入未发、返回后在此显示
    if (filterKey === 'all' || filterKey === 'single') {
      for (const key of Object.keys(draftMap)) {
        if (key.startsWith('new:')) {
          const userId = parseInt(key.slice(4), 10);
          if (!Number.isNaN(userId)) {
            const user = userMapRef.current.get(userId);
            const displayName = user?.nickname || user?.username || t('message.userDisplay', { id: userId });
            arr = [{ rid: key, t: 'd', name: `yu_${userId}`, fname: displayName, _id: key } as RcSubscription, ...arr];
          }
        }
      }
    }

    const map = roomSettingsMap;
    const isPinned = (rid: string) => !!map[String(rid)]?.pin;
    return [...arr].sort((a, b) => {
      const aPin = isPinned(a.rid);
      const bPin = isPinned(b.rid);
      if (aPin && !bPin) return -1;
      if (!aPin && bPin) return 1;
      // 同区域按最后活动时间倒序：有新消息的排在最上
      const ta = getLastActivityTs(a);
      const tb = getLastActivityTs(b);
      const diff = tb - ta;
      // 时间相同时按 rid 稳定排序，避免刷新时同时间会话乱窜
      if (diff !== 0) return diff;
      return (a.rid || '').localeCompare(b.rid || '');
    });
  }, [list, filterKey, hiddenRids, roomSettingsMap, draftMap, getLastActivityTs]);

  const showNotifyRow = filterKey === 'all' || (filterKey === 'unread' && hasUnreadNotify);

  const onMarkUnread = useCallback((item: RcSubscription) => {
    setList((prev) =>
      prev.map((s) => (s.rid === item.rid ? { ...s, unread: (s.unread ?? 0) + 1 } : s))
    );
  }, []);
  const onMarkRead = useCallback(async (item: RcSubscription) => {
    await markRoomRead(item.rid);
    setList((prev) =>
      prev.map((s) => (s.rid === item.rid ? { ...s, unread: 0 } : s))
    );
  }, []);
  const onHide = useCallback((rid: string) => {
    if (rid.startsWith('new:')) {
      clearDraft(rid).then(() => getDraftMap().then(setDraftMap));
      return;
    }
    Alert.alert(
      t('message.hideConfirmTitle'),
      t('message.hideConfirmMessage'),
      [
        {
          text: t('message.gotIt'),
          onPress: () => {
            setHiddenRids((prev) => {
              const next = new Set(prev).add(rid);
              setHiddenRoomIds([...next]).catch(() => {});
              return next;
            });
          },
        },
      ]
    );
  }, [t]);
  const onDelete = useCallback(async (item: RcSubscription) => {
    if (item.rid.startsWith('new:')) {
      await clearDraft(item.rid);
      getDraftMap().then(setDraftMap);
      return;
    }
    await leaveRoom(item.rid, item.t);
    setHiddenRids((prev) => {
      const next = new Set(prev).add(item.rid);
      setHiddenRoomIds([...next]).catch(() => {});
      return next;
    });
  }, []);

  const currentLabel = filterOptions.find((o) => o.key === filterKey)?.label ?? t('message.filterAll');
  const badgeVal = filterKey === 'all' ? unreadCount : filterKey === 'unread' ? unreadCount : undefined;

  const onItemPress = (item: RcSubscription) => {
    if (item.rid.startsWith('new:')) {
      const userId = item.rid.slice(4);
      router.push({
        pathname: '/im/room/new',
        params: { roomType: 'd', name: item.fname || item.name || t('message.session'), otherUserId: userId },
      });
      return;
    }
    // 点进聊天即标记已读，红圈未读数清空（服务端 + 本地列表立即更新）
    if ((item.unread ?? 0) > 0) {
      markRoomRead(item.rid);
      setList((prev) =>
        prev.map((s) => (s.rid === item.rid ? { ...s, unread: 0 } : s))
      );
    }
    prefetchRoomHistoryLazy(item); // 点击瞬间即预取，与跳转并行，提高命中率
    const displayName = resolveDisplayName(item);
    const rcName = item.name || item.fname || '';
    const targetUserId = rcName.startsWith('yu_') ? parseInt(rcName.slice(3), 10) : undefined;
    const params: Record<string, string> = { roomId: item.rid, roomType: item.t, name: displayName };
    if (item.t === 'd' && !Number.isNaN(targetUserId)) params.otherUserId = String(targetUserId);
    router.push({ pathname: '/im/room/[roomId]', params });
  };

  // 打开 / 关闭下拉框：再次点击按钮时直接切换状态；首次打开时测量按钮在窗口中的绝对位置
  const openDropdown = useCallback(() => {
    if (openRowRid != null) setOpenRowRid(null);
    else setDropdownVisible((visible) => !visible);
  }, [openRowRid]);

  if (loading && list.length === 0) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <View style={[styles.filterBar, { paddingHorizontal: filterBarPaddingH }]}>
        <PopoverOrModal
          visible={dropdownVisible}
          onRequestClose={() => setDropdownVisible(false)}
          trigger={(
            <Pressable ref={triggerRef} style={styles.filterCapsule} onPress={openDropdown}>
              <IconFA
                name="comments-o"
                size={15}
                color={filterKey === 'all' ? TRIGGER_TEXT_COLOR : SELECTED_COLOR}
                style={styles.capsuleIcon}
              />
              <Text style={[styles.filterTextTrigger, filterKey !== 'all' && styles.filterTextTriggerActive]}>
                {currentLabel}
              </Text>
              <IconFA
                name="angle-down"
                size={12}
                color={filterKey === 'all' ? TRIGGER_TEXT_COLOR : SELECTED_COLOR}
                style={styles.filterArrow}
              />
            </Pressable>
          )}
          popoverShift={{ x: 0, y: -rpx(8) }}
          animationConfig={{ duration: 0 }}
        >
          <View style={[styles.dropdown, { width: dropdownWidth }]}>
            {filterOptions.map((opt, index) => {
              const isActive = filterKey === opt.key;
              const iconColor = isActive ? SELECTED_COLOR : '#333';
              const badge = opt.badge ? (opt.key === 'unread' ? unreadCount : unreadCount) : undefined;
              return (
                <Pressable
                  key={opt.key}
                  style={[
                    styles.dropdownItem,
                    isActive && styles.dropdownItemActive,
                    index < filterOptions.length - 1 && styles.dropdownItemBorder,
                  ]}
                  onPress={() => {
                    setFilterKey(opt.key);
                    setDropdownVisible(false);
                  }}
                >
                  <View style={styles.dropdownItemLeft}>
                    {opt.key === 'group' ? (
                      <IconIon name="people-outline" size={16} color={iconColor} style={styles.dropdownItemIcon} />
                    ) : (
                      <IconFA name={opt.icon} size={16} color={iconColor} style={styles.dropdownItemIcon} />
                    )}
                    <Text style={[styles.dropdownItemText, isActive && styles.dropdownItemTextActive]}>
                      {opt.label}
                    </Text>
                  </View>
                  {badge != null && badge > 0 && (
                    <Text style={[styles.badgeText, isActive && styles.badgeTextActive]}>
                      {badge}
                    </Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        </PopoverOrModal>
      </View>

      {rcUnavailable ? (
        <View style={styles.centered}>
          <Text style={styles.emptyText}>{t('message.imNotReady')}</Text>
          <Text style={styles.emptyHint}>{t('message.imNotReadyHint')}</Text>
        </View>
      ) : (
        <View style={styles.listWrap}>
          <FlatList
            data={displayList}
            keyExtractor={(item) => item.rid}
            contentContainerStyle={{ flexGrow: 1, paddingBottom: listContentPaddingBottom }}
            onViewableItemsChanged={onViewableItemsChanged}
            viewabilityConfig={viewabilityConfig}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} />
            }
            onScrollBeginDrag={() => setOpenRowRid(null)}
            ListHeaderComponent={
              <>
                {showNotifyRow && (
                  <Pressable
                    style={styles.item}
                    onPress={() => {
                      if (openRowRid != null) setOpenRowRid(null);
                      else router.push('/notify');
                    }}
                  >
                    <View style={styles.itemInner}>
                      <View style={[styles.itemAvatar, styles.notifyAvatarColored]}>
                        <IconFA name="bell-o" size={rpx(36)} color="#FF9800" />
                      </View>
                      <View style={styles.itemBody}>
                        <View style={styles.itemHead}>
                          <Text style={styles.itemTitle} numberOfLines={1}>
                            {t('message.workNotify')}
                          </Text>
                          <View style={styles.itemRight}>
                            <View style={styles.itemRightTop}>
                              {notifyLatestTime ? (
                                <Text style={styles.itemTime}>{notifyLatestTime}</Text>
                              ) : null}
                            </View>
                            {notifyUnreadCount > 0 && (
                              <View style={styles.notifyBadgeWrap}>
                                <View style={styles.unreadBadge}>
                                  <Text style={styles.unreadText}>
                                    {notifyUnreadCount > 99 ? '99+' : notifyUnreadCount}
                                  </Text>
                                </View>
                              </View>
                            )}
                          </View>
                        </View>
                        <Text style={styles.itemPreview} numberOfLines={1}>
                          {t('message.workNotifySub')}
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                )}
                {displayList.length === 0 ? (
                  <Pressable
                    style={styles.listEmptyWrap}
                    onPress={() => { if (openRowRid != null) setOpenRowRid(null); }}
                  >
                    <Text style={styles.emptyText}>{t('message.noConversation')}</Text>
                  </Pressable>
                ) : null}
              </>
            }
            ListFooterComponent={
              <Pressable
                style={[
                  styles.swipeCloseArea,
                  { opacity: openRowRid != null ? 1 : 0 },
                  openRowRid != null && styles.swipeCloseAreaExpand,
                ]}
                onPress={() => setOpenRowRid(null)}
                pointerEvents={openRowRid != null ? 'auto' : 'none'}
              />
            }
            renderItem={({ item }) => {
              const preview = getItemPreview(item);
              return (
              <SwipeableRow
                rowId={item.rid}
                openRowRid={openRowRid}
                onOpenChange={setOpenRowRid}
                hasUnread={(item.unread ?? 0) > 0}
                onMarkUnread={() => onMarkUnread(item)}
                onMarkRead={() => onMarkRead(item)}
                onHide={() => onHide(item.rid)}
                onDelete={() => onDelete(item)}
              >
                <Pressable
                  style={[styles.item, roomSettingsMap[item.rid]?.pin && styles.itemPinned]}
                  onPress={() => {
                    if (openRowRid != null) {
                      setOpenRowRid(null);
                    } else {
                      onItemPress(item);
                    }
                  }}
                >
                  <View style={styles.itemInner}>
                    <View style={styles.itemAvatar}>
                      {(item.t === 'p' || item.t === 'c') && (groupAvatarListMap[item.rid]?.length ?? 0) > 0 ? (
                        <View style={styles.groupAvatarGrid}>
                          {groupAvatarListMap[item.rid].slice(0, 9).map((slot, idx) => (
                            <View key={idx} style={styles.groupAvatarSlot}>
                              {slot.uri ? (
                                <Image
                                  source={{ uri: slot.uri }}
                                  style={styles.groupAvatarSlotImg}
                                />
                              ) : (
                                <View style={styles.groupAvatarSlotLetter}>
                                  <Text style={styles.groupAvatarSlotLetterText}>{slot.letter}</Text>
                                </View>
                              )}
                            </View>
                          ))}
                        </View>
                      ) : getItemAvatarUri(item) ? (
                        <Image
                          source={{ uri: getItemAvatarUri(item)! }}
                          style={styles.itemAvatarImg}
                        />
                      ) : (
                        <Text style={styles.itemAvatarText}>
                          {(resolveDisplayName(item) || '?').charAt(0)}
                        </Text>
                      )}
                    </View>
                    <View style={styles.itemBody}>
                      <View style={styles.itemHead}>
                        <Text style={styles.itemTitle} numberOfLines={1} ellipsizeMode="tail">
                          {resolveDisplayName(item)}
                        </Text>
                        <View style={styles.itemRight}>
                          <View style={styles.itemRightTop}>
                            <Text style={styles.itemTime}>
                              {formatTimeWeChat(recentSentMap[item.rid]?.ts ?? lastMessageMap[item.rid]?.ts ?? item.lastMessage?.ts ?? item.ts, t)}
                            </Text>
                            {(item.unread ?? 0) > 0 && (
                              <View style={styles.unreadBadge}>
                                <Text style={styles.unreadText}>
                                  {(item.unread ?? 0) > 99 ? '99+' : String(item.unread ?? 0)}
                                </Text>
                              </View>
                            )}
                          </View>
                          {roomSettingsMap[item.rid]?.mute && (
                            <View style={styles.muteIconWrap}>
                              <IconIon
                                name="notifications-off-outline"
                                size={16}
                                color={Theme.textSecondary}
                                style={styles.muteIcon}
                              />
                            </View>
                          )}
                        </View>
                      </View>
                      {preview.isDraft ? (
                        <Text style={styles.itemPreview} numberOfLines={1} ellipsizeMode="tail">
                          <Text style={styles.itemPreviewDraftTag}>{t('message.draftTag')}</Text>
                          <Text style={styles.itemPreviewDraftContent}>{preview.text}</Text>
                        </Text>
                      ) : (
                        <Text
                          style={styles.itemPreview}
                          numberOfLines={1}
                          ellipsizeMode="tail"
                        >
                          {preview.text}
                        </Text>
                      )}
                    </View>
                  </View>
                </Pressable>
              </SwipeableRow>
            );
            }}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: PAGE_BG_NEAR_WHITE },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  emptyText: { fontSize: 16, color: Theme.textSecondary },
  emptyHint: { fontSize: 12, color: Theme.textSecondary, marginTop: 8 },
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: PAGE_BG_NEAR_WHITE,
    paddingHorizontal: rpx(24),
    paddingVertical: rpx(6),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: FILTER_BORDER_COLOR,
  },
  filterCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rpx(6),
    paddingHorizontal: rpx(18),
    minHeight: 32,
  },
  capsuleIcon: { marginRight: rpx(8) },
  filterTextTrigger: { fontSize: 12, color: TRIGGER_TEXT_COLOR, fontWeight: '500' },
  filterTextTriggerActive: { color: SELECTED_COLOR },
  filterArrow: { marginLeft: rpx(4) },
  notifyAvatar: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  /** 工作通知：与申请页一致的彩色圆角图标风格 */
  notifyAvatarColored: {
    backgroundColor: '#FF980018',
  },
  listWrap: { flex: 1, position: 'relative' },
  listEmptyWrap: { paddingVertical: rpx(40), alignItems: 'center' as const },
  /** 底部可点击关闭区：有滑出行时展开填充剩余空白，点击关闭 */
  swipeCloseArea: { height: 0 },
  swipeCloseAreaExpand: { flex: 1, minHeight: 80 },
  swipeRowWrap: {
    position: 'relative',
    overflow: 'hidden',
  },
  swipeActions: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: undefined,
    flexDirection: 'row',
    width: SWIPE_ACTION_WIDTH,
    borderRadius: 0,
  },
  swipeBtn: {
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 0,
  },
  swipeBtnText: { fontSize: 14, color: '#fff', fontWeight: '500' },
  swipeContent: {
    backgroundColor: Theme.bgWhite,
    zIndex: 1,
  },
  item: {
    paddingVertical: rpx(14),
    paddingHorizontal: rpx(24),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
    backgroundColor: Theme.bgWhite,
  },
  itemPinned: {
    backgroundColor: '#f5f5f5',
  },
  itemInner: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  itemAvatar: {
    width: rpx(84),
    height: rpx(84),
    borderRadius: rpx(8),
    backgroundColor: '#e8e8e8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  itemAvatarText: {
    fontSize: rpx(30),
    color: '#666',
    fontWeight: '600',
  },
  itemAvatarImg: {
    width: '100%',
    height: '100%',
    borderRadius: rpx(8),
  },
  groupAvatarGrid: {
    width: '100%',
    height: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  groupAvatarSlot: {
    width: '33.333%',
    height: '33.333%',
    padding: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  groupAvatarSlotImg: {
    width: '100%',
    height: '100%',
    borderRadius: rpx(4),
  },
  groupAvatarSlotLetter: {
    width: '100%',
    height: '100%',
    borderRadius: rpx(4),
    backgroundColor: '#d0d0d0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  groupAvatarSlotLetterText: {
    fontSize: 10,
    color: '#666',
    fontWeight: '600',
  },
  itemBody: {
    flex: 1,
    marginLeft: rpx(20),
    minWidth: 0,
  },
  itemHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: rpx(6),
  },
  itemTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
    color: '#333',
    marginRight: rpx(12),
  },
  itemRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rpx(6),
    minHeight: 20,
  },
  itemRightTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rpx(6),
  },
  muteIconWrap: {
    position: 'absolute',
    right: 0,
    top: '100%',
    marginTop: rpx(4),
  },
  /** 工作通知红圈：与铃铛同位置，绝对定位不撑高行 */
  notifyBadgeWrap: {
    position: 'absolute',
    right: 0,
    top: '100%',
    marginTop: rpx(4),
  },
  muteIcon: { marginRight: 0 },
  itemTime: { fontSize: 11, color: Theme.textSecondary },
  itemPreview: {
    fontSize: rpx(26),
    color: Theme.textSecondary,
    lineHeight: rpx(36),
  },
  /** [草稿] 标签：红色 */
  itemPreviewDraftTag: {
    color: '#E54C4C',
  },
  /** 草稿内容预览：灰色 */
  itemPreviewDraftContent: {
    color: '#888888',
  },
  unreadBadge: {
    backgroundColor: '#ee0a24',
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 5,
  },
  unreadText: { fontSize: 11, color: '#fff', fontWeight: '600' },
  dropdown: {
    backgroundColor: Theme.bgWhite,
    borderRadius: 8,
    paddingVertical: rpx(10),
    paddingHorizontal: 0,
    borderWidth: 1,
    borderColor: '#ebeef5',
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: rpx(18),
    paddingHorizontal: rpx(24),
    backgroundColor: 'transparent',
    borderRadius: 0,
    marginHorizontal: rpx(10),
  },
  dropdownItemBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e8e8e8',
  },
  dropdownItemActive: { backgroundColor: SELECTED_BG },
  dropdownItemLeft: { flexDirection: 'row', alignItems: 'center' },
  dropdownItemIcon: { marginRight: rpx(14) },
  dropdownItemText: { fontSize: 14, color: Theme.textPrimary },
  dropdownItemTextActive: { color: SELECTED_COLOR, fontWeight: '500' },
  badgeText: { fontSize: 12, color: Theme.textSecondary },
  badgeTextActive: { color: SELECTED_COLOR },
});
