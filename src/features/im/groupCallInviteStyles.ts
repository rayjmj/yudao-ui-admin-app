/**
 * 群语音邀请页样式 — 与会议详情（图一）一致：白底、卡片分区、蓝色主按钮
 */
import { StyleSheet, Platform } from 'react-native';
import { Theme, rpx } from '@/constants/theme';

const JOIN_BLUE = '#4096ff';

export const groupCallInviteStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Theme.bgPage,
  },
  header: {
    backgroundColor: Theme.bgWhite,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 44,
  },
  navBtn: {
    width: 32,
    alignItems: 'flex-start',
    justifyContent: 'center',
    zIndex: 1,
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
  headerPlaceholder: { width: 32 },
  searchWrap: {
    paddingHorizontal: rpx(24),
    paddingVertical: rpx(16),
    backgroundColor: Theme.bgPage,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Theme.bgWhite,
    borderRadius: rpx(12),
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 10 : 6,
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Theme.border,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: Theme.textPrimary,
    padding: 0,
  },
  card: {
    backgroundColor: Theme.bgWhite,
    borderRadius: rpx(16),
    marginHorizontal: rpx(24),
    marginBottom: rpx(20),
    paddingVertical: rpx(8),
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 4,
    elevation: 1,
  },
  /** 列表区域容器：flex 填满，底部留出底部栏高度，列表底边贴底部栏上边 */
  cardWrap: {
    flex: 1,
  },
  listInner: {
    flex: 1,
    minHeight: 0,
  },
  sectionTitle: {
    fontSize: rpx(28),
    fontWeight: '600',
    color: Theme.textPrimary,
    paddingHorizontal: rpx(28),
    paddingVertical: rpx(12),
    paddingBottom: rpx(8),
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: rpx(28),
    paddingVertical: rpx(14),
    gap: rpx(16),
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: Theme.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxSelected: {
    backgroundColor: JOIN_BLUE,
    borderColor: JOIN_BLUE,
  },
  avatar: {
    width: rpx(60),
    height: rpx(60),
    borderRadius: rpx(30),
  },
  avatarPlaceholder: {
    backgroundColor: JOIN_BLUE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberName: {
    flex: 1,
    fontSize: rpx(28),
    color: Theme.textPrimary,
    fontWeight: '500',
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: rpx(24),
    paddingTop: rpx(20),
    backgroundColor: Theme.bgWhite,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Theme.border,
  },
  startBtn: {
    backgroundColor: JOIN_BLUE,
    borderRadius: rpx(12),
    paddingVertical: rpx(22),
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    alignSelf: 'stretch',
  },
  startBtnDisabled: {
    opacity: 0.5,
  },
  startBtnText: {
    fontSize: rpx(28),
    fontWeight: '600',
    color: '#fff',
  },
});
