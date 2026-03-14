/**
 * IM 聊天室共享样式（供 MessageBubble、ActionPanel、EmojiPanel、[roomId] 页面等使用）
 * 由 ImRoomPageStyles、ImRoomBubbleStyles、ImRoomPanelStyles 合并而成
 */
import { StyleSheet } from 'react-native';
import { imRoomPageStyles } from './ImRoomPageStyles';
import { imRoomBubbleStyles } from './ImRoomBubbleStyles';
import { imRoomPanelStyles } from './ImRoomPanelStyles';

export const imRoomStyles = StyleSheet.create(
  Object.assign({}, imRoomPageStyles, imRoomBubbleStyles, imRoomPanelStyles) as Record<string, object>
);

export {
  VOICE_BUBBLE_SELF_COLOR,
  VOICE_BUBBLE_OTHER_COLOR,
  BUBBLE_MAX_W_STYLE,
} from './ImRoomBubbleStyles';
