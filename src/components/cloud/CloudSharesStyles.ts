/**
 * 云盘分享/回收站 Tab 样式（分享卡片、回收站行）
 */
import { StyleSheet } from 'react-native';
import { Theme, rpx } from '@/constants/theme';

export const cloudSharesStyles = {
  shareListContent: { paddingBottom: rpx(32) },
  shareListWrap: {},
  shareCard: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    backgroundColor: Theme.bgWhite,
    paddingVertical: rpx(16),
    paddingHorizontal: rpx(32),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  shareCardLeft: { flex: 1, minWidth: 0, marginRight: rpx(20) },
  shareCardTop: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    marginBottom: rpx(6),
  },
  shareCardIconWrap: {
    width: rpx(64),
    height: rpx(64),
    borderRadius: rpx(12),
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginRight: rpx(12),
  },
  shareCardName: { flex: 1, fontSize: rpx(28), color: Theme.textPrimary, fontWeight: '500' },
  shareCardMeta: {},
  shareCardMetaLine: {
    fontSize: rpx(24),
    color: Theme.textSecondary,
    lineHeight: rpx(34),
  },
  shareCardRight: { alignItems: 'flex-end' as const, flexShrink: 0 },
  shareCardBadge: {
    paddingHorizontal: rpx(12),
    paddingVertical: rpx(6),
    borderRadius: rpx(20),
    minWidth: rpx(64),
    alignItems: 'center',
    marginBottom: rpx(6),
  },
  shareCardBadgeText: { fontSize: rpx(22), color: '#fff', fontWeight: '500' },
  shareCardActions: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: rpx(16) },
  shareCardActionBtn: {
    padding: rpx(8),
    minWidth: rpx(44),
    minHeight: rpx(44),
    alignItems: 'center',
    justifyContent: 'center',
  },

  recycleRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingVertical: rpx(20),
    paddingHorizontal: rpx(32),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  recycleInfo: { flex: 1, flexDirection: 'row' as const, alignItems: 'center' as const },
  recycleTexts: { flex: 1 },
  recycleMeta: { fontSize: rpx(22), color: Theme.textSecondary, marginTop: rpx(4) },
  recycleActions: { flexDirection: 'row' as const, gap: rpx(20) },
  recycleBtn: { paddingVertical: rpx(10), paddingHorizontal: rpx(16) },
  recycleBtnRestore: { fontSize: rpx(26), color: Theme.primaryBlue },
  recycleBtnDelete: { fontSize: rpx(26), color: '#ff4d4f' },
};
