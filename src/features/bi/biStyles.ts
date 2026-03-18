/**
 * BI Tab 样式
 */
import { StyleSheet } from 'react-native';
import { Theme, rpx } from '@/constants/theme';
import { TRIGGER_TEXT_COLOR, FILTER_BG, FILTER_BORDER } from './biConstants';

export const biStyles = StyleSheet.create({
  container: { flex: 1 },
  triggerBar: {
    backgroundColor: FILTER_BG,
    paddingHorizontal: rpx(24),
    paddingVertical: rpx(6),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: FILTER_BORDER,
  },
  triggerCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rpx(6),
    paddingHorizontal: rpx(18),
    minHeight: 32,
  },
  triggerText: {
    fontSize: 14,
    color: TRIGGER_TEXT_COLOR,
    fontWeight: '500',
  },
  triggerPlaceholder: {
    color: TRIGGER_TEXT_COLOR,
  },
  triggerArrow: {
    marginLeft: 4,
  },
  content: {
    flex: 1,
    position: 'relative',
    backgroundColor: Theme.bgPage,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Theme.bgPage,
    zIndex: 1,
  },
  webviewWrap: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  hint: {
    marginTop: 10,
    color: Theme.textSecondary,
    fontSize: 14,
  },
  placeholderText: {
    color: Theme.textSecondary,
    fontSize: 14,
  },
  errorTitle: {
    fontSize: 16,
    color: Theme.textPrimary,
    fontWeight: '600',
  },
  errorSub: {
    marginTop: 8,
    color: Theme.textSecondary,
    fontSize: 13,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: 14,
    backgroundColor: Theme.primary,
    borderRadius: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  retryText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  webview: {
    flex: 1,
    backgroundColor: '#0d1b2a',
  },
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Theme.bgWhite,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Theme.border,
    marginTop: 8,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Theme.textPrimary,
    marginTop: 12,
  },
  searchInput: {
    marginTop: 12,
    height: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: Theme.bgPage,
    borderRadius: 8,
    fontSize: 15,
    color: Theme.textPrimary,
  },
  sheetLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  sheetLoadingText: {
    marginTop: 8,
    color: Theme.textSecondary,
    fontSize: 14,
  },
  sheetEmpty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  sheetEmptyText: {
    color: Theme.textSecondary,
    fontSize: 14,
  },
  sheetRetryText: {
    marginTop: 8,
    color: Theme.primary,
    fontSize: 14,
  },
  sheetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  sheetItemText: {
    fontSize: 15,
    color: Theme.textPrimary,
    flex: 1,
  },
  sheetItemCheck: {
    fontSize: 16,
    color: Theme.primary,
    marginLeft: 8,
  },
  sheetFooter: {
    marginTop: 8,
    fontSize: 12,
    color: Theme.textSecondary,
    textAlign: 'center',
  },
});
