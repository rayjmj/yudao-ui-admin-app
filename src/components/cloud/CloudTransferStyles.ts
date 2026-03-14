/**
 * 云盘传输 Tab 样式（传输列表、详情、表格）
 */
import { StyleSheet } from 'react-native';
import { Theme, rpx } from '@/constants/theme';

export const cloudTransferStyles = {
  transferSection: { paddingHorizontal: rpx(32), paddingTop: rpx(24) },
  transferSectionEmpty: { flex: 1 },
  transferHint: { fontSize: rpx(24), color: Theme.textPlaceholder, marginTop: rpx(12) },
  transferClearBtn: { margin: rpx(32), paddingVertical: rpx(16), alignItems: 'center' as const },
  transferClearText: { fontSize: rpx(26), color: Theme.textSecondary },

  transferDetailInfo: {
    paddingHorizontal: rpx(16),
    paddingVertical: rpx(12),
  },
  transferDetailRow: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    paddingVertical: rpx(10),
  },
  transferDetailLabel: {
    width: rpx(120),
    fontSize: rpx(26),
    color: Theme.textSecondary,
  },
  transferDetailValue: {
    flex: 1,
    fontSize: rpx(26),
    color: Theme.textPrimary,
  },
  transferDetailActionBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingVertical: rpx(20),
    paddingHorizontal: rpx(24),
  },

  transferTableHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingVertical: rpx(12),
    paddingHorizontal: rpx(16),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  transferHeaderText: { fontSize: rpx(22), color: Theme.textPlaceholder },
  transferTableRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingVertical: rpx(14),
    paddingHorizontal: rpx(16),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  transferColName: { flex: 2, flexDirection: 'row' as const, alignItems: 'center' as const, minWidth: 0 },
  transferColSize: { width: rpx(80), fontSize: rpx(24), color: Theme.textSecondary },
  transferColTime: { width: rpx(140), fontSize: rpx(24), color: Theme.textSecondary },
  transferColCreator: { width: rpx(80), fontSize: rpx(24), color: Theme.textSecondary },
  transferColAction: { width: rpx(70), alignItems: 'flex-end' as const },
  transferRowIcon: { marginRight: rpx(10) },
  transferRowName: { flex: 1, fontSize: rpx(26), color: Theme.textPrimary, minWidth: 0 },
};
