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
} from 'react-native';
import { useRouter } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { pinyin } from 'pinyin-pro';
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
  const router = useRouter();
  const [allUsers, setAllUsers] = useState<SystemUserVO[]>([]);
  const [postMap, setPostMap] = useState<Map<number | string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const sectionListRef = useRef<SectionList>(null);
  const letterIndexLayout = useRef<{ top: number; height: number; measured: boolean }>({ top: 0, height: 1, measured: false });
  const letterBlockLayout = useRef<{ top: number; height: number }>({ top: 0, height: 1 }); // 字母块实际位置，用于触摸映射
  const letterIndexRef = useRef<View>(null);
  const [activeLetter, setActiveLetter] = useState<string | null>(null); // 仅在触摸时高亮，默认无选中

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
      Alert.alert('提示', e instanceof Error ? e.message : '加载失败');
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
    router.push(`/contact-detail/${user.id}`);
  };

  const getPostName = (postIds?: number[] | string[]) => {
    if (!postIds || postIds.length === 0) return '员工';
    const first = postIds[0];
    return postMap.get(first) ?? postMap.get(Number(first)) ?? postMap.get(String(first)) ?? '员工';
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

  /* 字母块布局（紧凑排列的字母区域），用于触摸映射 */
  const onLetterBlockLayout = useCallback((e: LayoutChangeEvent) => {
    const { y, height } = e.nativeEvent.layout;
    letterBlockLayout.current = { top: y, height };
  }, []);

  /* 根据触摸位置计算当前字母索引（按字母块实际区域映射，兼容模拟器鼠标） */
  const getLetterFromTouch = useCallback(
    (evt: GestureResponderEvent | { nativeEvent: NativeTouchEvent }) => {
      const nativeEvt = evt.nativeEvent as NativeTouchEvent & { pageY?: number; locationY?: number };
      const { top, height, measured } = letterIndexLayout.current;
      const block = letterBlockLayout.current;
      if (height <= 0 || block.height <= 0) return LETTERS[0];
      const pageY = nativeEvt.pageY;
      const relativeY = measured && typeof pageY === 'number' ? pageY - top : (nativeEvt.locationY ?? 0);
      // 按字母块实际区域映射
      const relativeYInBlock = relativeY - block.top;
      const index = Math.floor((relativeYInBlock / block.height) * LETTERS.length);
      const clamped = Math.max(0, Math.min(LETTERS.length - 1, index));
      return LETTERS[clamped];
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

  const onLetterIndexLayout = useCallback((e: LayoutChangeEvent) => {
    const { height } = e.nativeEvent.layout;
    letterIndexLayout.current.height = height;
    // 使用 measureInWindow 获取屏幕坐标，用于模拟器鼠标的 pageY 计算
    letterIndexRef.current?.measureInWindow((_x, top, _w, h) => {
      letterIndexLayout.current = { top, height: h, measured: true };
    });
  }, []);

  if (loading) {
    return (
      <View style={styles.page}>
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={Theme.primary} />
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
              <Text style={styles.emptyText}>暂无人员</Text>
            </View>
          }
        />

        {/* 右侧首字母检索条（整条响应触摸与滑动，点击/滑动联动列表） */}
        {sections.length > 0 && (
          <View
            ref={letterIndexRef}
            style={styles.letterIndex}
            onLayout={onLetterIndexLayout}
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderTerminationRequest={() => false}
            onResponderGrant={onLetterIndexTouch}
            onResponderMove={onLetterIndexTouch}
            onResponderRelease={onLetterIndexRelease}
          >
            <View onLayout={onLetterBlockLayout} style={styles.letterBlock}>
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
    top: 0,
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
    color: '#409EFF',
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
  emptyWrap: {
    paddingVertical: rpx(60),
    alignItems: 'center',
  },
  emptyText: { fontSize: rpx(28), color: Theme.textSecondary },
});
