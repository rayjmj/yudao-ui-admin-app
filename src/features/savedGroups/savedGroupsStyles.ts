/**
 * 已保存群聊样式
 */
import { StyleSheet } from 'react-native';
import { Theme, rpx } from '@/constants/theme';
import { AVATAR_PLACEHOLDER_BG } from './savedGroupsConstants';

export const savedGroupsStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#fff' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  headerBack: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { flex: 1, fontSize: 17, fontWeight: '600', color: '#000', textAlign: 'center' },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f0f0',
    marginHorizontal: rpx(24),
    marginTop: rpx(12),
    marginBottom: rpx(8),
    paddingVertical: rpx(14),
    paddingHorizontal: rpx(16),
    borderRadius: rpx(10),
  },
  searchIcon: { marginRight: rpx(10) },
  searchInput: {
    flex: 1,
    fontSize: rpx(28),
    color: Theme.textPrimary,
    paddingVertical: 0,
  },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: rpx(120) },
  listContent: { paddingBottom: rpx(24) },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingVertical: rpx(16),
    paddingHorizontal: rpx(24),
  },
  rowSeparator: {
    height: 1,
    backgroundColor: '#eee',
    marginLeft: rpx(24) + rpx(72) + rpx(16),
    marginRight: rpx(24),
  },
  avatarWrap: {
    width: rpx(72),
    height: rpx(72),
    marginRight: rpx(16),
  },
  avatarPlaceholder: {
    width: '100%',
    height: '100%',
    borderRadius: rpx(6),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: AVATAR_PLACEHOLDER_BG,
  },
  avatarPlaceholderLetter: { fontSize: rpx(28), color: '#666', fontWeight: '600' },
  groupAvatarGrid: {
    width: '100%',
    height: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderRadius: rpx(6),
    overflow: 'hidden',
    backgroundColor: '#eeeeee',
  },
  groupAvatarSlot: {
    width: '33.333%',
    height: '33.333%',
    padding: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  groupAvatarSlotImg: {
    width: '100%',
    height: '100%',
    borderRadius: rpx(2),
  },
  groupAvatarSlotLetter: {
    width: '100%',
    height: '100%',
    borderRadius: rpx(2),
    backgroundColor: '#d0d0d0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  groupAvatarSlotLetterText: {
    fontSize: 10,
    color: '#666',
    fontWeight: '600',
  },
  rowName: {
    flex: 1,
    fontSize: rpx(30),
    color: Theme.textPrimary,
    fontWeight: '500',
  },
  emptyWrap: {
    paddingVertical: rpx(80),
    alignItems: 'center',
    paddingHorizontal: rpx(48),
  },
  emptyText: { fontSize: rpx(30), color: Theme.textSecondary, marginBottom: rpx(12) },
  emptyHint: { fontSize: rpx(26), color: Theme.textPlaceholder, textAlign: 'center' },
});
