/**
 * 消息 Tab — 站内通知列表，过滤栏（全部/未读/@我/单聊/群聊等）
 * 样式：胶囊「全部」按钮 + 下拉左对齐、白底圆角阴影，选中项浅蓝背景+蓝色字
 * 弹窗宽度与间距用 rpx/屏幕比例，兼容不同尺寸屏幕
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
  Modal,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Theme, rpx } from '@/constants/theme';
import {
  getUnreadNotifyMessageList,
  parseNotifyBpmParams,
  type NotifyMessageVO,
} from '@/src/services/notify';

function formatDate(s?: string): string {
  if (!s) return '';
  return new Date(s).toLocaleString('zh-CN');
}

/** 选中项高亮色（浅蓝底+蓝字） */
const SELECTED_BG = '#ecf5ff';
const SELECTED_COLOR = '#409eff';

/** 筛选按钮上「全部」文字与气泡图标用浅灰 + 镂空气泡 */
const TRIGGER_TEXT_COLOR = '#909399';

/** 红框内背景：接近白色的浅灰 */
const PAGE_BG_NEAR_WHITE = '#f7f8fa';
/** 筛选栏下方分隔线：稍深的浅灰 */
const FILTER_BORDER_COLOR = '#e8e9eb';

const FILTER_OPTIONS: { key: string; label: string; icon: React.ComponentProps<typeof FontAwesome>['name']; badge?: boolean }[] = [
  { key: 'all', label: '全部', icon: 'comment-o', badge: true },
  { key: 'unread', label: '未读', icon: 'square-o', badge: true },
  { key: 'at', label: '@我', icon: 'at' },
  { key: 'single', label: '单聊', icon: 'user-o' },
  { key: 'group', label: '群聊', icon: 'users' },
];

/** 下拉宽度基准（rpx），小屏约 160px，大屏按比例不超过屏宽 44% */
function getDropdownWidth(screenWidth: number) {
  const base = rpx(320);
  const maxByScreen = screenWidth * 0.44;
  return Math.round(Math.min(base, maxByScreen));
}

/** 触发按钮与下拉之间的间距（rpx 适配多屏） */
const DROPDOWN_GAP = rpx(8);

export default function MessageScreen() {
  const router = useRouter();
  const { width: screenWidth } = useWindowDimensions();
  const dropdownWidth = useMemo(() => getDropdownWidth(screenWidth), [screenWidth]);
  const [list, setList] = useState<NotifyMessageVO[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filterKey, setFilterKey] = useState('all');
  const [dropdownVisible, setDropdownVisible] = useState(false);
  const [triggerLayout, setTriggerLayout] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const triggerRef = useRef<View>(null);

  const load = useCallback(async () => {
    try {
      const data = await getUnreadNotifyMessageList();
      setList(data);
    } catch {
      setList([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const unreadCount = list.filter((x) => !x.readStatus).length;
  const displayList = filterKey === 'unread' ? list.filter((x) => !x.readStatus) : list;
  const currentLabel = FILTER_OPTIONS.find((o) => o.key === filterKey)?.label ?? '全部';

  const onItemPress = (item: NotifyMessageVO) => {
    const bpm = parseNotifyBpmParams(item);
    if (bpm) {
      router.push({
        pathname: '/approval/[id]',
        params: { id: bpm.processInstanceId, ...(bpm.taskId && { taskId: bpm.taskId }) },
      });
    }
  };

  const onTriggerLayout = useCallback(() => {
    triggerRef.current?.measureInWindow((x, y, width, height) => {
      setTriggerLayout({ x, y, width, height });
    });
  }, []);

  if (loading && list.length === 0) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={styles.page}>
      {/* 过滤栏：胶囊「全部」下拉 */}
      <View style={styles.filterBar}>
        <View ref={triggerRef} onLayout={onTriggerLayout} collapsable={false}>
          <Pressable
            style={styles.filterCapsule}
            onPress={() => {
              onTriggerLayout();
              setDropdownVisible(true);
            }}
          >
            <FontAwesome
              name="comment-o"
              size={18}
              color={filterKey === 'all' ? TRIGGER_TEXT_COLOR : SELECTED_COLOR}
              style={styles.capsuleIcon}
            />
            <Text
              style={[
                styles.filterTextTrigger,
                filterKey !== 'all' && styles.filterTextTriggerActive,
              ]}
            >
              {currentLabel}
            </Text>
            <FontAwesome
              name="angle-down"
              size={14}
              color={filterKey === 'all' ? TRIGGER_TEXT_COLOR : SELECTED_COLOR}
              style={styles.filterArrow}
            />
          </Pressable>
        </View>
      </View>

      {list.length === 0 ? (
        <View style={styles.centered}>
          <Text style={styles.emptyText}>暂无消息</Text>
        </View>
      ) : (
        <FlatList
          data={displayList}
          keyExtractor={(item) => String(item.id)}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />
          }
          renderItem={({ item }) => {
            const bpm = parseNotifyBpmParams(item);
            return (
              <Pressable style={styles.item} onPress={() => onItemPress(item)}>
                <Text style={styles.itemTitle} numberOfLines={2}>
                  {item.templateNickname}：{item.templateContent}
                </Text>
                <View style={styles.itemRow}>
                  <Text style={styles.itemTime}>{formatDate(item.createTime)}</Text>
                  {bpm && <Text style={styles.itemAction}>去审批</Text>}
                </View>
              </Pressable>
            );
          }}
        />
      )}

      {/* 下拉：与胶囊左边缘对齐，白底、四角圆角、阴影；选中项浅蓝底+蓝色字（无单选圈） */}
      <Modal visible={dropdownVisible} transparent animationType="fade">
        <Pressable style={styles.modalOverlay} onPress={() => setDropdownVisible(false)}>
          {triggerLayout && (
            <View
              style={[
                styles.dropdown,
                {
                  left: triggerLayout.x,
                  top: triggerLayout.y + triggerLayout.height + DROPDOWN_GAP,
                  width: dropdownWidth,
                },
              ]}
              onStartShouldSetResponder={() => true}
            >
              {FILTER_OPTIONS.map((opt) => {
                const isActive = filterKey === opt.key;
                const iconColor = isActive ? SELECTED_COLOR : Theme.textPrimary;
                const badgeVal = opt.badge ? unreadCount : undefined;
                return (
                  <Pressable
                    key={opt.key}
                    style={[styles.dropdownItem, isActive && styles.dropdownItemActive]}
                    onPress={() => {
                      setFilterKey(opt.key);
                      setDropdownVisible(false);
                    }}
                  >
                    <View style={styles.dropdownItemLeft}>
                      <FontAwesome name={opt.icon} size={18} color={iconColor} style={styles.dropdownItemIcon} />
                      <Text style={[styles.dropdownItemText, isActive && styles.dropdownItemTextActive]}>
                        {opt.label}
                      </Text>
                    </View>
                    {badgeVal != null && badgeVal > 0 && (
                      <Text style={[styles.badgeText, isActive && styles.badgeTextActive]}>{badgeVal}</Text>
                    )}
                  </Pressable>
                );
              })}
            </View>
          )}
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: PAGE_BG_NEAR_WHITE },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  emptyText: { fontSize: 16, color: Theme.textSecondary },
  emptyHint: { fontSize: 12, color: Theme.textSecondary, marginTop: 8 },
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rpx(24),
    backgroundColor: PAGE_BG_NEAR_WHITE,
    paddingHorizontal: rpx(24),
    paddingVertical: rpx(12),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: FILTER_BORDER_COLOR,
  },
  filterCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rpx(16),
    paddingHorizontal: rpx(28),
    backgroundColor: PAGE_BG_NEAR_WHITE,
    borderRadius: 999,
    minHeight: 40,
  },
  capsuleIcon: { marginRight: rpx(12) },
  filterText: {
    fontSize: 15,
    color: Theme.textPrimary,
    fontWeight: '500',
  },
  filterTextTrigger: {
    fontSize: 15,
    color: TRIGGER_TEXT_COLOR,
    fontWeight: '500',
  },
  filterTextTriggerActive: {
    color: SELECTED_COLOR,
  },
  filterArrow: { marginLeft: rpx(8) },
  item: {
    padding: rpx(24),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
    backgroundColor: Theme.bgWhite,
  },
  itemTitle: { fontSize: 15, color: Theme.textPrimary },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  itemTime: { fontSize: 12, color: Theme.textSecondary },
  itemAction: { fontSize: 14, color: Theme.primary },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  dropdown: {
    position: 'absolute',
    backgroundColor: Theme.bgWhite,
    borderRadius: 6,
    paddingVertical: rpx(8),
    paddingHorizontal: 0,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
    borderWidth: 1,
    borderColor: '#ebeef5',
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: rpx(20),
    paddingHorizontal: rpx(28),
    backgroundColor: 'transparent',
    borderRadius: 6,
    marginHorizontal: rpx(8),
  },
  dropdownItemActive: {
    backgroundColor: SELECTED_BG,
  },
  dropdownItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dropdownItemIcon: {
    marginRight: rpx(16),
  },
  dropdownItemText: {
    fontSize: 15,
    color: Theme.textPrimary,
  },
  dropdownItemTextActive: {
    color: SELECTED_COLOR,
    fontWeight: '500',
  },
  badgeText: {
    fontSize: 13,
    color: Theme.textSecondary,
  },
  badgeTextActive: {
    color: SELECTED_COLOR,
  },
});
