/**
 * 通讯录（参照企业微信）
 * - 按人员姓/名首字母分组排序（A-Z、#）
 * - 右侧首字母滑动检索条，点击/滑动联动列表
 * - 点击人员进入详情
 */
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  Image,
  SectionList,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  RefreshControl,
  LayoutChangeEvent,
  GestureResponderEvent,
  NativeTouchEvent,
  Platform,
  StatusBar,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { pinyin } from 'pinyin-pro';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { IconFA } from '@/src/platform/IconFA';
import { Theme, rpx } from '@/constants/theme';
import { isUnauthorizedError } from '@/src/services/api';
import { getUserPage, type SystemUserVO } from '@/src/services/systemUser';
import { getSimplePostList } from '@/src/services/post';

interface LetterSection {
  letter: string;
  data: SystemUserVO[];
}

/** 首字母（A-Z、#），# 放最下面 */
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', '#'];

const ACCENT = '#1890ff'; // 商业蓝

/** 拼音检索条整体下移距离，避免压住顶部列表内容 */
const LETTER_INDEX_TOP_OFFSET = rpx(180);

/** 取姓名首字母：英文取首字，数字为 #，中文取拼音首字母（含零声母如 阿→A、欧→O） */
function getInitial(name: string): string {
  const s = (name || '').trim()[0];
  if (!s) return '#';
  const code = s.charCodeAt(0);
  if (code >= 65 && code <= 90) return s;
  if (code >= 97 && code <= 122) return s.toUpperCase();
  if (code >= 48 && code <= 57) return '#';
  try {
    // 先取声母（阿、欧等零声母会得到空）
    const initial = pinyin(s, { pattern: 'initial' });
    let first = (initial || '').trim()[0];
    if (first) {
      const upper = first.toUpperCase();
      if (upper >= 'A' && upper <= 'Z') return upper;
    }
    // 声母为空时取完整拼音首字（零声母如 阿ā、欧ōu、伊yī → A、O、Y）
    const full = pinyin(s, { toneType: 'none' });
    first = (full || '').trim()[0];
    if (first) {
      const upper = first.toUpperCase();
      if (upper >= 'A' && upper <= 'Z') return upper;
    }
  } catch {
    // ignore
  }
  return '#';
}

/** 岗位 id → 名称，支持 number/string 两种 key（后端可能返回数字或字符串） */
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

export default function ContactsScreen() {
  const navigation = useNavigation<any>();
  const { t, i18n } = useTranslation();
  const router = useAppRouter();
  useEffect(() => {
    navigation.setOptions({ title: t('tabs.contacts'), tabBarLabel: t('tabs.contacts') });
  }, [navigation, t, i18n.language]);
  const [allUsers, setAllUsers] = useState<SystemUserVO[]>([]);
  const [postMap, setPostMap] = useState<Map<number | string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const sectionListRef = useRef<SectionList>(null);
  /** 字母块在窗口中的位置，用于触摸映射 */
  const letterBlockWindow = useRef<{ top: number; height: number; measured: boolean }>({ top: 0, height: 1, measured: false });
  /** letterBlock 在 letterIndex 父容器中的 Y 偏移（用于 locationY 计算） */
  const letterBlockLayoutY = useRef(0);
  const letterBlockRef = useRef<View>(null);
  const [activeLetter, setActiveLetter] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const posts = await loadPostsMap();
      setPostMap(posts);
      // 分页接口含 postIds，后端每页最多 100 条，分页拉全量
      const list: SystemUserVO[] = [];
      let pageNo = 1;
      const pageSize = 100;
      while (true) {
        const res = await getUserPage({ pageNo, pageSize, status: 0 });
        const pageList = res?.list ?? [];
        list.push(...pageList.filter((u) => u.status === undefined || u.status === 0));
        if (pageList.length < pageSize) break;
        pageNo += 1;
      }
      setAllUsers(list);
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      Alert.alert(t('settings.tip'), e instanceof Error ? e.message : t('contacts.loadFailed'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const onRefresh = () => { setRefreshing(true); loadData(); };

  /* ---- 按姓名首字母分组排序 ---- */
  const sections: LetterSection[] = useMemo(() => {
    const byLetter = new Map<string, SystemUserVO[]>();
    allUsers.forEach((u) => {
      const displayName = u.nickname || u.username || '';
      const letter = getInitial(displayName);
      if (!byLetter.has(letter)) byLetter.set(letter, []);
      byLetter.get(letter)!.push(u);
    });
    const result: LetterSection[] = [];
    LETTERS.forEach((letter) => {
      const list = byLetter.get(letter);
      if (list && list.length > 0) {
        result.push({
          letter,
          data: list.sort((a, b) =>
            (a.nickname || a.username || '').localeCompare(b.nickname || b.username || '', 'zh-Hans')
          ),
        });
      }
    });
    return result;
  }, [allUsers]);

  const handleUserPress = (user: SystemUserVO) => {
    router.push(`/contact-detail/${user.id}` as any);
  };

  const getPostName = (postIds?: number[] | string[]) => {
    if (!postIds || postIds.length === 0) return t('common.employee');
    const first = postIds[0];
    return postMap.get(first) ?? postMap.get(Number(first)) ?? postMap.get(String(first)) ?? t('common.employee');
  };

  /* 首字母 -> section 索引（按字母分组后一一对应） */
  const letterToSectionIdx = useMemo(() => {
    const map: Record<string, number> = {};
    sections.forEach((sec, idx) => {
      map[sec.letter] = idx;
    });
    return map;
  }, [sections]);

  /* 获取字母对应的 section 索引（无联系人时取最近有联系人的字母） */
  const getSectionIndexForLetter = useCallback(
    (letter: string): number | undefined => {
      let idx = letterToSectionIdx[letter];
      if (idx !== undefined) return idx;
      const letterIdx = LETTERS.indexOf(letter);
      if (letterIdx < 0) return undefined;
      for (let i = letterIdx + 1; i < LETTERS.length; i++) {
        const ii = letterToSectionIdx[LETTERS[i]];
        if (ii !== undefined) return ii;
      }
      for (let i = letterIdx - 1; i >= 0; i--) {
        const ii = letterToSectionIdx[LETTERS[i]];
        if (ii !== undefined) return ii;
      }
      return undefined;
    },
    [letterToSectionIdx]
  );

  const scrollToLetter = useCallback(
    (letter: string) => {
      const sectionIndex = getSectionIndexForLetter(letter);
      if (sectionIndex === undefined || !sectionListRef.current) return;
      sectionListRef.current.scrollToLocation({
        sectionIndex,
        itemIndex: 0,
        viewPosition: 0,
        animated: false,
      });
    },
    [getSectionIndexForLetter]
  );

  /* 字母块布局：记录 letterBlock 在父容器中的 Y 偏移 + 窗口坐标 */
  const onLetterBlockLayout = useCallback((e: LayoutChangeEvent) => {
    letterBlockLayoutY.current = e.nativeEvent.layout.y;
    const doMeasure = () => {
      letterBlockRef.current?.measureInWindow((_x, top, _w, height) => {
        if (height > 0) {
          letterBlockWindow.current = { top, height, measured: true };
        }
      });
    };
    requestAnimationFrame(() => requestAnimationFrame(doMeasure));
  }, []);

  /* 根据触摸位置计算当前字母索引（27 个字母等分区域，兼容 iOS/Android/鸿蒙） */
  const getLetterFromTouch = useCallback(
    (evt: GestureResponderEvent | { nativeEvent: NativeTouchEvent }) => {
      const nativeEvt = evt.nativeEvent as NativeTouchEvent & { pageY?: number; locationY?: number };
      const { top, height, measured } = letterBlockWindow.current;
      if (height <= 0) return LETTERS[0];

      let relativeYInBlock: number;
      const platformOS = (Platform as any).OS as string;

      // locationY：相对于 responder（letterIndex）的 Y，需减去 letterBlock 在父容器中的偏移
      const locationY = nativeEvt.locationY;
      if (typeof locationY === 'number') {
        relativeYInBlock = locationY - letterBlockLayoutY.current;
      } else if (measured && typeof nativeEvt.pageY === 'number') {
        let effectiveTop = top;
        if (platformOS === 'android' && typeof StatusBar.currentHeight === 'number') {
          effectiveTop = top + StatusBar.currentHeight;
        }
        relativeYInBlock = nativeEvt.pageY - effectiveTop;
      } else {
        relativeYInBlock = 0;
      }

      // 夹到 [0, height]，避免越界
      relativeYInBlock = Math.max(0, Math.min(height, relativeYInBlock));
      // 27 个字母等分：每格 height/27，用 floor 得到 0..26，边界处取 min 保证 # 可点到
      const rawIndex = (relativeYInBlock / height) * LETTERS.length;
      const index = Math.min(LETTERS.length - 1, Math.floor(rawIndex));
      return LETTERS[index];
    },
    []
  );

  /* 首字母条滑动：触摸/移动时按位置滚动到对应字母 */
  const onLetterIndexTouch = useCallback(
    (evt: GestureResponderEvent) => {
      const letter = getLetterFromTouch(evt);
      setActiveLetter(letter);
      scrollToLetter(letter);
    },
    [getLetterFromTouch, scrollToLetter]
  );

  const onLetterIndexRelease = useCallback(() => {
    setActiveLetter(null);
  }, []);

  if (loading) {
    return (
      <View style={styles.page}>
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={ACCENT} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <View style={styles.scrollRow}>
        <SectionList
          ref={sectionListRef}
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          sections={sections.map((s) => ({ title: s.letter, data: s.data }))}
          keyExtractor={(u) => String(u.id)}
          ListHeaderComponent={
            <View>
              <Pressable style={styles.orgRow} onPress={() => router.push('/saved-groups')}>
                <View style={styles.orgIconWrapColored}>
                  <IconFA name="comments" size={rpx(40)} color={ACCENT} />
                </View>
                <View style={styles.userInfo}>
                  <Text style={styles.userName}>{t('contacts.savedGroups')}</Text>
                  <Text style={styles.userMeta}>{t('contacts.savedGroupsHint')}</Text>
                </View>
              </Pressable>
              <Pressable style={styles.orgRow} onPress={() => router.push('/org-structure')}>
                <View style={styles.orgIconWrapColored}>
                  <IconFA name="sitemap" size={rpx(40)} color={ACCENT} />
                </View>
                <View style={styles.userInfo}>
                  <Text style={styles.userName}>{t('contacts.orgStructure')}</Text>
                  <Text style={styles.userMeta}>{t('contacts.orgStructureHint')}</Text>
                </View>
              </Pressable>
            </View>
          }
          renderItem={({ item: u }) => (
            <Pressable style={styles.userRow} onPress={() => handleUserPress(u)}>
              {u.avatar ? (
                <Image source={{ uri: u.avatar }} style={styles.userAvatar} />
              ) : (
                <View style={[styles.userAvatar, styles.userAvatarPlaceholder]}>
                  <Text style={styles.userAvatarText}>
                    {(u.nickname || u.username || '?')[0]}
                  </Text>
                </View>
              )}
              <View style={styles.userInfo}>
                <Text style={styles.userName}>{u.nickname || u.username}</Text>
                <Text style={styles.userMeta}>{getPostName(u.postIds)}</Text>
              </View>
            </Pressable>
          )}
          renderSectionHeader={({ section }) => (
            <View style={styles.letterHeader}>
              <Text style={styles.letterHeaderText}>{section.title}</Text>
            </View>
          )}
          stickySectionHeadersEnabled={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyText}>{t('contacts.noMembers')}</Text>
            </View>
          }
        />

        {/* 右侧首字母检索条（整体下移一些） */}
        {sections.length > 0 && (
          <View
            style={styles.letterIndex}
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderTerminationRequest={() => false}
            onResponderGrant={onLetterIndexTouch}
            onResponderMove={onLetterIndexTouch}
            onResponderRelease={onLetterIndexRelease}
          >
            <View ref={letterBlockRef} onLayout={onLetterBlockLayout} style={styles.letterBlock}>
              {LETTERS.map((letter) => {
                const hasLetter = letterToSectionIdx[letter] !== undefined;
                const isActive = activeLetter === letter;
                return (
                  <View key={letter} style={styles.letterItem} pointerEvents="none">
                    <Text style={[
                      styles.letterText,
                      !hasLetter && styles.letterTextInactive,
                      isActive && styles.letterTextActive,
                    ]}>
                      {letter}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f5f8fa' },
  scrollRow: { flex: 1, flexDirection: 'row' },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: rpx(60) },
  letterIndex: {
    position: 'absolute',
    right: 0,
    top: LETTER_INDEX_TOP_OFFSET,
    bottom: 0,
    justifyContent: 'center',
    paddingVertical: rpx(20),
    paddingRight: rpx(8),
    minWidth: rpx(36),
  },
  letterBlock: {
    alignItems: 'center',
  },
  letterItem: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 1,
  },
  letterText: {
    fontSize: 11,
    color: Theme.textSecondary,
    fontWeight: '500',
  },
  letterTextInactive: {
    color: Theme.textPlaceholder,
  },
  letterTextActive: {
    color: ACCENT,
  },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: rpx(200) },
  letterHeader: {
    backgroundColor: '#f5f8fa',
    paddingVertical: rpx(12),
    paddingHorizontal: rpx(24),
  },
  letterHeaderText: {
    fontSize: rpx(26),
    color: Theme.textSecondary,
    fontWeight: '600',
  },
  orgRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingVertical: rpx(12),
    paddingHorizontal: rpx(24),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  orgIconWrapHollow: {
    width: rpx(80),
    height: rpx(80),
    borderRadius: rpx(12),
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: rpx(20),
  },
  /** 组织架构：商业蓝风格 */
  orgIconWrapColored: {
    width: rpx(80),
    height: rpx(80),
    borderRadius: rpx(12),
    backgroundColor: '#1890ff18',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: rpx(20),
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingVertical: rpx(12),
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
    backgroundColor: ACCENT,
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
  emptyWrap: {
    paddingVertical: rpx(60),
    alignItems: 'center',
  },
  emptyText: { fontSize: rpx(28), color: Theme.textSecondary },
});
