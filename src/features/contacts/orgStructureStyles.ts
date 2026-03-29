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

  /* ── 面包屑 ── */
  breadcrumbWrap: {
    paddingHorizontal: rpx(24),
    paddingVertical: rpx(12),
    backgroundColor: Theme.bgWhite ?? '#fff',
  },
  breadcrumbScroll: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  breadcrumbItem: {
    paddingVertical: rpx(4),
    paddingHorizontal: rpx(8),
  },
  breadcrumbText: {
    fontSize: rpx(24),
    color: '#4A90D9',
  },
  breadcrumbTextActive: {
    fontWeight: '600',
    color: Theme.textPrimary,
  },
  breadcrumbSep: {
    fontSize: rpx(22),
    color: Theme.textPlaceholder,
    marginHorizontal: rpx(4),
  },

  /* ── 部门行 ── */
  deptBlock: {},
  deptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Theme.bgWhite,
    paddingVertical: rpx(24),
    paddingRight: rpx(24),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  deptChevron: { width: rpx(32), marginRight: rpx(8) },
  deptChevronPlaceholder: { width: rpx(32), marginRight: rpx(8) },
  deptName: { flex: 1, fontSize: rpx(30), color: Theme.textPrimary, fontWeight: '600' },
  deptCountBadge: {
    backgroundColor: '#f0f0f0',
    borderRadius: rpx(20),
    paddingHorizontal: rpx(16),
    paddingVertical: rpx(4),
    marginLeft: rpx(8),
  },
  deptCountText: {
    fontSize: rpx(22),
    color: Theme.textSecondary,
    fontWeight: '500',
  },

  /* ── 人员行（与部门行平级） ── */
  userList: {},
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Theme.bgWhite,
    paddingVertical: rpx(18),
    paddingRight: rpx(24),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  userRowLast: {},
  userAvatar: {
    width: rpx(56),
    height: rpx(56),
    borderRadius: rpx(28),
    marginRight: rpx(14),
  },
  userAvatarPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  userAvatarText: { fontSize: rpx(28), color: '#fff', fontWeight: '600' },
  userInfo: { flex: 1 },
  userName: { fontSize: rpx(28), color: Theme.textPrimary, fontWeight: '500', marginBottom: rpx(4) },
  userMeta: { fontSize: rpx(22), color: Theme.textSecondary },
});
