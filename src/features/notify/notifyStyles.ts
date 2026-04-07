/**
 * 工作通知列表样式
 */
import { StyleSheet } from 'react-native';
import { Theme, rpx } from '@/constants/theme';

export const notifyStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Theme.bgPage,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  emptyText: {
    fontSize: 16,
    color: Theme.textSecondary,
  },
  tabBar: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
    backgroundColor: Theme.bgWhite,
  },
  tabScrollContent: {
    paddingHorizontal: rpx(16),
    paddingVertical: rpx(12),
    flexDirection: 'row',
    alignItems: 'center',
  },
  tab: {
    paddingHorizontal: rpx(16),
    paddingVertical: rpx(8),
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tabActive: {},
  tabSeparator: {
    width: 1,
    height: 14,
    backgroundColor: Theme.border,
    marginHorizontal: rpx(4),
  },
  tabText: {
    fontSize: 14,
    color: Theme.textSecondary,
  },
  tabTextActive: {
    color: '#1890ff',
    fontWeight: '600',
  },
  tabCount: {
    fontSize: 12,
    color: Theme.textSecondary,
  },
  tabCountActive: {
    color: '#1890ff',
  },
  /** Tab 上未读红标（仅 count>0 时展示，与 Web 一致） */
  tabCountBadge: {
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabCountBadgeUnread: {
    backgroundColor: '#ff4d4f',
  },
  tabCountBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  tabCountBadgeTextUnread: {
    color: '#fff',
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: Theme.bgWhite,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
    gap: 10,
  },
  filterSegment: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: Theme.bgPage,
    alignItems: 'center',
  },
  filterSegmentActive: {
    backgroundColor: '#e6f7ff',
  },
  filterSegmentText: {
    fontSize: 14,
    color: Theme.textSecondary,
    fontWeight: '500',
  },
  filterSegmentTextActive: {
    color: '#1890ff',
  },
  listContent: {
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: rpx(40),
  },
  card: {
    marginBottom: 8,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: Theme.bgWhite,
    flexDirection: 'row',
  },
  cardUnread: {
    backgroundColor: Theme.bgWhite,
  },
  unreadDot: {
    width: 6,
    backgroundColor: '#1890ff',
    alignSelf: 'stretch',
    marginLeft: 0,
  },
  cardInner: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 16,
    paddingLeft: 14,
  },
  itemTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  tagWrap: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginTop: 2,
  },
  tagText: {
    fontSize: 11,
    fontWeight: '500',
  },
  itemTitle: {
    flex: 1,
    fontSize: 15,
    color: Theme.textPrimary,
    lineHeight: 22,
  },
  itemTitleUnread: {
    fontWeight: '600',
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  itemTime: {
    fontSize: 12,
    color: Theme.textSecondary,
  },
  actionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
    backgroundColor: '#f5f5f5',
  },
  actionBtnPrimary: {
    backgroundColor: Theme.primary + '15',
  },
  actionBtnText: {
    fontSize: 13,
    color: Theme.primary,
    fontWeight: '500',
  },
  actionBtnTextPrimary: {
    color: Theme.primary,
  },
});
