/**
 * 通讯录样式
 */
import { StyleSheet } from 'react-native';
import { Theme, rpx } from '@/constants/theme';
import { ACCENT, LETTER_INDEX_TOP_OFFSET } from './contactsConstants';

export const contactsStyles = StyleSheet.create({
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
  letterBlock: { alignItems: 'center' },
  letterItem: { alignItems: 'center', justifyContent: 'center', paddingVertical: 1 },
  letterText: { fontSize: 11, color: Theme.textSecondary, fontWeight: '500' },
  letterTextInactive: { color: Theme.textPlaceholder },
  letterTextActive: { color: ACCENT },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: rpx(200) },
  letterHeader: {
    backgroundColor: '#f5f8fa',
    paddingVertical: rpx(12),
    paddingHorizontal: rpx(24),
  },
  letterHeaderText: { fontSize: rpx(26), color: Theme.textSecondary, fontWeight: '600' },
  orgRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingVertical: rpx(12),
    paddingHorizontal: rpx(24),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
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
  emptyWrap: { paddingVertical: rpx(60), alignItems: 'center' },
  emptyText: { fontSize: rpx(28), color: Theme.textSecondary },
});
