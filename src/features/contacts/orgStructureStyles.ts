/**
 * 组织架构页样式
 */
import { StyleSheet } from 'react-native';
import { Theme, rpx } from '@/constants/theme';

export const orgStructureStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f5f8fa' },
  header: { backgroundColor: Theme.bgWhite ?? '#fff' },
  headerInner: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  backBtn: {
    width: 32,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  backArrow: {
    fontSize: 32,
    lineHeight: 34,
    color: Theme.textPrimary,
    fontWeight: '300',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '600',
    color: Theme.textPrimary,
  },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: rpx(80) },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: rpx(200) },
  emptyWrap: { paddingVertical: rpx(80), alignItems: 'center' },
  emptyText: { fontSize: rpx(28), color: Theme.textSecondary },
  deptBlock: {},
  deptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Theme.bgWhite,
    paddingVertical: rpx(20),
    paddingRight: rpx(24),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  deptChevron: { width: rpx(32), marginRight: rpx(8) },
  deptChevronPlaceholder: { width: rpx(32), marginRight: rpx(8) },
  deptIconWrapColored: {
    width: rpx(80),
    height: rpx(80),
    borderRadius: rpx(12),
    backgroundColor: '#7B68EE18',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: rpx(20),
  },
  deptName: { flex: 1, fontSize: rpx(28), color: Theme.textPrimary, fontWeight: '500' },
  deptCount: { fontSize: rpx(24), color: Theme.textSecondary, marginLeft: rpx(8) },
  userList: {
    borderTopWidth: 1,
    borderTopColor: '#e8ecf0',
    backgroundColor: '#fafbfc',
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fafbfc',
    paddingVertical: rpx(14),
    paddingRight: rpx(24),
    borderBottomWidth: 1,
    borderBottomColor: '#e8ecf0',
  },
  userAvatar: {
    width: rpx(56),
    height: rpx(56),
    borderRadius: rpx(28),
    marginRight: rpx(14),
  },
  userAvatarPlaceholder: {
    backgroundColor: Theme.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userAvatarText: { fontSize: rpx(24), color: '#fff', fontWeight: '600' },
  userInfo: { flex: 1 },
  userName: { fontSize: rpx(24), color: Theme.textPrimary, fontWeight: '500', marginBottom: rpx(2) },
  userMeta: { fontSize: rpx(20), color: Theme.textSecondary },
});
