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

  /* 选择模式（多选删除） */
  manageBtn: { paddingHorizontal: rpx(16), paddingVertical: rpx(6) },
  manageBtnText: { fontSize: rpx(26), color: '#1890ff' },
  checkbox: {
    width: rpx(36), height: rpx(36), borderRadius: rpx(18),
    borderWidth: 1.5, borderColor: '#d9d9d9',
    alignItems: 'center' as const, justifyContent: 'center' as const,
    marginRight: rpx(16),
  },
  checkboxChecked: { backgroundColor: '#1890ff', borderColor: '#1890ff' },
  checkboxInner: { color: '#fff', fontSize: rpx(22), fontWeight: '700' as const },
  selectToolbar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: rpx(32),
    paddingVertical: rpx(16),
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Theme.border,
    backgroundColor: '#fff',
  },
  selectToolbarBtn: { paddingHorizontal: rpx(16), paddingVertical: rpx(10) },
  selectToolbarBtnText: { fontSize: rpx(26), color: '#1890ff' },
  deleteBtn: {
    paddingHorizontal: rpx(28), paddingVertical: rpx(12),
    backgroundColor: '#ff4d4f', borderRadius: rpx(8),
  },
  deleteBtnDisabled: { backgroundColor: '#ffccc7' },
  deleteBtnText: { fontSize: rpx(26), color: '#fff', fontWeight: '500' as const },
};
