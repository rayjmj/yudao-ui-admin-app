/**
 * IM 聊天室消息气泡样式（头像、文本、图片、语音、文件、已读回执）
 */
import { StyleSheet } from 'react-native';
import {
  AVATAR_SIZE,
  BUBBLE_MAX_W,
  SELF_BUBBLE,
  OTHER_BUBBLE,
  VOICE_BUBBLE_SELF,
  VOICE_BUBBLE_OTHER,
  INPUT_BAR_BG,
  ACTION_PANEL_BG,
  SCREEN_WIDTH,
} from '@/src/features/im/roomConstants';

export const imRoomBubbleStyles = {
  msgRow: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    marginBottom: 16,
    position: 'relative' as const,
  },
  msgRowSelf: { justifyContent: 'flex-end' as const },
  msgRowGroupOther: { marginBottom: 20 },
  msgRowSelected: { backgroundColor: 'rgba(7,193,96,0.08)', borderRadius: 4 },
  msgRowMultiSelect: { paddingLeft: 32 },
  msgCheckWrap: {
    position: 'absolute' as const,
    left: 0,
    top: 0,
    bottom: 0,
    width: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  msgContent: { marginHorizontal: 8, maxWidth: BUBBLE_MAX_W, alignSelf: 'flex-start' as const },
  msgContentSelf: { alignItems: 'flex-end' as const },
  avatarCol: {
    width: AVATAR_SIZE,
    alignItems: 'center' as const,
    alignSelf: 'flex-start' as const,
  },
  senderName: {
    fontSize: 11,
    color: '#888',
    marginTop: -12,
    marginBottom: 2,
    textAlign: 'center' as const,
    maxWidth: AVATAR_SIZE,
  },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarImg: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: 6,
  },
  avatarText: { color: '#fff', fontSize: 18, fontWeight: '600' },
  bubble: {
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 6,
    maxWidth: '100%' as const,
  },
  bubbleSelf: { backgroundColor: SELF_BUBBLE },
  bubbleOther: { backgroundColor: OTHER_BUBBLE },
  bubbleText: { fontSize: 16, color: '#111', lineHeight: 22 },
  readReceiptText: {
    fontSize: 11,
    marginTop: 2,
    alignSelf: 'flex-end' as const,
  },
  readReceiptRead: { color: '#07C160' },
  readReceiptUnread: { color: '#999' },
  imgAtt: {
    width: 180,
    height: 180,
    borderRadius: 4,
    backgroundColor: '#ddd',
  },
  audioBubble: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'flex-end' as const,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    gap: 8,
    minWidth: 80,
  },
  audioDuration: { fontSize: 15, color: '#111', fontWeight: '500' },
  audioWaveArcs: {
    flexDirection: 'row' as const,
    alignItems: 'flex-end' as const,
    gap: 3,
    height: 14,
    width: 18,
  },
  audioArc: {
    width: 3,
    backgroundColor: '#111',
    borderTopLeftRadius: 2,
    borderBottomLeftRadius: 2,
  },
  audioArcSm: { height: 6 },
  audioArcMd: { height: 10 },
  audioArcLg: { height: 14 },
  voiceTranscription: { marginTop: 6, fontSize: 14, color: '#666', lineHeight: 20 },
  voiceTranscriptionLoading: { marginTop: 6, fontSize: 14, color: '#999' },
  fileBubble: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 4,
    gap: 8,
    maxWidth: '100%' as const,
  },
  fileText: { fontSize: 14, color: '#333', flex: 1 },
};

export const VOICE_BUBBLE_SELF_COLOR = VOICE_BUBBLE_SELF;
export const VOICE_BUBBLE_OTHER_COLOR = VOICE_BUBBLE_OTHER;
export const BUBBLE_MAX_W_STYLE = BUBBLE_MAX_W;
