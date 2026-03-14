/**
 * MyApprovalFilterBar 样式
 */
import { StyleSheet } from 'react-native';
import { Theme } from '@/constants/theme';
import { FILTER_BAR_ACTIVE_COLOR } from './myApprovalFilterBarConstants';

export const myApprovalFilterBarStyles = StyleSheet.create({
  filterBar: {
    backgroundColor: Theme.bgWhite,
    paddingVertical: 10,
    minHeight: 44,
    flexShrink: 0,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  filterBarScrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  filterBarInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  filterItem: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  filterItemDate: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    minWidth: 72,
  },
  filterItemInner: {
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterClearWrap: {
    flexShrink: 0,
    paddingLeft: 2,
    paddingRight: 2,
    paddingVertical: 2,
    marginLeft: 0,
  },
  filterClearText: {
    fontSize: 14,
    color: Theme.textSecondary,
    lineHeight: 18,
  },
  filterText: { fontSize: 12, color: Theme.textSecondary },
  filterTextActive: { color: FILTER_BAR_ACTIVE_COLOR },
  filterBatchIconWrap: {
    width: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 2,
  },
  filterTextDate: { fontSize: 11, color: Theme.textSecondary },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'transparent',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Theme.bgWhite,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    maxHeight: '70%',
    paddingBottom: 34,
  },
  modalList: { maxHeight: 280 },
  modalRow: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalRowText: {
    fontSize: 15,
    color: Theme.textPrimary,
    textAlign: 'center',
  },
});
