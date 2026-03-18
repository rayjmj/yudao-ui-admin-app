import { StyleSheet } from 'react-native';
import { Theme, rpx } from '@/constants/theme';

export const contactDetailStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Theme.bgPage },
  scroll: { flex: 1 },
  content: { paddingBottom: rpx(40) },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: rpx(200) },
  emptyText: { fontSize: rpx(28), color: Theme.textSecondary },
  header: {
    backgroundColor: Theme.bgWhite,
    alignItems: 'center',
    paddingBottom: rpx(40),
  },
  avatar: {
    width: rpx(160),
    height: rpx(160),
    borderRadius: rpx(80),
    marginBottom: rpx(20),
  },
  avatarPlaceholder: {
    backgroundColor: Theme.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: rpx(64), color: '#fff', fontWeight: '600' },
  name: {
    fontSize: rpx(38),
    fontWeight: '700',
    color: Theme.textPrimary,
    marginBottom: rpx(6),
  },
  role: { fontSize: rpx(26), color: Theme.textSecondary },
  card: {
    backgroundColor: Theme.bgWhite,
    marginTop: rpx(20),
    marginHorizontal: rpx(24),
    borderRadius: rpx(16),
    paddingHorizontal: rpx(28),
    paddingTop: rpx(8),
    paddingBottom: rpx(4),
  },
  cardTitle: {
    fontSize: rpx(24),
    color: Theme.textSecondary,
    paddingVertical: rpx(16),
    fontWeight: '500',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rpx(26),
  },
  infoRowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  infoIcon: { marginRight: rpx(16), width: rpx(36), textAlign: 'center' },
  infoLabel: { fontSize: rpx(28), color: Theme.textSecondary, minWidth: rpx(160), marginRight: rpx(16) },
  infoValue: {
    flex: 1,
    fontSize: rpx(28),
    color: Theme.textPrimary,
    textAlign: 'right',
  },
  infoValueHighlight: { color: Theme.primaryBlue },
  infoArrow: { fontSize: rpx(32), color: Theme.textSecondary, marginLeft: rpx(8) },
  bottomBar: {
    flexDirection: 'row',
    backgroundColor: Theme.bgWhite,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Theme.border,
    paddingTop: rpx(16),
  },
  actionBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: rpx(12),
  },
  actionIconWrap: { marginBottom: rpx(4) },
  actionLabel: { fontSize: rpx(24), color: Theme.textPrimary },
  actionDivider: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: Theme.border,
    marginVertical: rpx(12),
  },
});
