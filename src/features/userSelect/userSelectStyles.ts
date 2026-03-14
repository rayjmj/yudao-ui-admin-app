/**
 * 用户选择页通用样式
 */
import { StyleSheet } from 'react-native';
import { Theme, rpx } from '@/constants/theme';

export const searchBarStyles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Theme.bgWhite,
    marginHorizontal: rpx(20),
    marginVertical: rpx(16),
    paddingHorizontal: rpx(20),
    height: 40,
    borderRadius: rpx(8),
    borderWidth: 1,
    borderColor: Theme.border,
  },
  icon: { marginRight: rpx(12) },
  input: {
    flex: 1,
    minWidth: 0,
    fontSize: rpx(28),
    color: Theme.textPrimary,
    paddingVertical: 0,
    padding: 0,
  },
});

export const createUserSelectStyles = (primaryColor: string, bgPage: string = Theme.bgPage) =>
  StyleSheet.create({
    page: { flex: 1, backgroundColor: bgPage },
    scroll: { flex: 1 },
    scrollContent: { paddingBottom: rpx(120) },
    loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: rpx(200) },
    searchWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: Theme.bgWhite,
      marginHorizontal: rpx(20),
      marginVertical: rpx(16),
      paddingHorizontal: rpx(20),
      height: 40,
      borderRadius: rpx(8),
      borderWidth: 1,
      borderColor: Theme.border,
    },
    searchIcon: { marginRight: rpx(12) },
    searchInput: {
      flex: 1,
      minWidth: 0,
      fontSize: rpx(28),
      color: Theme.textPrimary,
      paddingVertical: 0,
      padding: 0,
    },
    deptHeader: {
      backgroundColor: '#E6F4FF60',
      paddingVertical: rpx(12),
      paddingHorizontal: rpx(24),
    },
    deptName: {
      fontSize: rpx(26),
      color: Theme.textSecondary,
      fontWeight: '600',
    },
    userRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#fff',
      paddingVertical: rpx(20),
      paddingHorizontal: rpx(24),
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: 'rgba(0,0,0,0.06)',
    },
    userAvatar: {
      width: rpx(80),
      height: rpx(80),
      borderRadius: rpx(40),
      marginRight: rpx(20),
    },
    userAvatarPlaceholder: {
      backgroundColor: primaryColor,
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
    checkbox: {
      width: rpx(40),
      height: rpx(40),
      borderRadius: rpx(8),
      borderWidth: 1,
      borderColor: Theme.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkboxChecked: {
      backgroundColor: primaryColor,
      borderColor: primaryColor,
    },
    emptyWrap: { paddingVertical: rpx(60), alignItems: 'center' },
    emptyText: { fontSize: rpx(28), color: Theme.textSecondary },
    backBtn: {
      marginTop: rpx(24),
      paddingVertical: rpx(16),
      paddingHorizontal: rpx(32),
      backgroundColor: primaryColor,
      borderRadius: rpx(8),
    },
    backBtnText: { fontSize: rpx(28), color: '#fff', fontWeight: '600' },
    footer: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      padding: rpx(24),
      backgroundColor: Theme.bgWhite,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: Theme.border,
    },
    confirmBtn: {
      backgroundColor: primaryColor,
      paddingVertical: rpx(24),
      borderRadius: rpx(12),
      alignItems: 'center',
    },
    confirmBtnText: { fontSize: rpx(30), color: '#fff', fontWeight: '600' },
  });
