/**
 * 云盘页面布局样式（页面、Header、顶部 Tab、列表、空态）
 */
import { StyleSheet } from 'react-native';
import { Theme, rpx } from '@/constants/theme';

export const cloudPageStyles = {
  page: { flex: 1, backgroundColor: Theme.bgPage },
  safeTop: { backgroundColor: Theme.bgWhite },
  header: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    height: 44,
    backgroundColor: Theme.bgWhite,
    paddingHorizontal: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: '#eee',
  },
  headerBack: { width: 36, justifyContent: 'center' as const },
  headerBackIcon: { fontSize: 30, color: '#333', marginTop: -2 },
  headerTitle: { flex: 1, textAlign: 'center' as const, fontSize: 17, fontWeight: '600', color: '#333' },
  headerRight: { width: 40, alignItems: 'flex-end' as const, justifyContent: 'center' as const },
  headerBtnPressed: { opacity: 0.6 },
  headerRightIcon: { fontSize: 24, color: '#333' },

  topTabs: {
    flexDirection: 'row' as const,
    backgroundColor: Theme.bgWhite,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  topTab: {
    flex: 1,
    alignItems: 'center' as const,
    paddingVertical: rpx(22),
    position: 'relative' as const,
  },
  topTabActive: {},
  topTabText: { fontSize: rpx(28), color: Theme.textSecondary },
  topTabTextActive: { color: '#1890ff' },
  topTabIndicator: {
    position: 'absolute' as const,
    bottom: 0,
    width: rpx(48),
    height: rpx(4),
    borderRadius: rpx(2),
    backgroundColor: '#1890ff',
  },

  list: { flex: 1, backgroundColor: Theme.bgWhite },
  listEmpty: { flex: 1 },
  loadingWrap: { paddingVertical: rpx(80), alignItems: 'center' as const },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: rpx(120) },
  emptyIcon: { marginBottom: rpx(24), opacity: 0.6 },
  emptyText: { fontSize: rpx(28), color: Theme.textSecondary },
};
