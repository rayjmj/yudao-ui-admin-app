/**
 * IM 聊天室常量
 */
import { Dimensions } from 'react-native';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');

export const PAGE_BG = '#EDEDED';
export const SELF_BUBBLE = '#95EC69';
export const OTHER_BUBBLE = '#FFFFFF';
/** 语音气泡：图二风格浅绿 */
export const VOICE_BUBBLE_SELF = '#AEE98C';
export const VOICE_BUBBLE_OTHER = '#E8F5E9';
export const INPUT_BAR_BG = '#F7F7F8';
export const ACTION_PANEL_BG = '#F7F7F8';
export const AVATAR_SIZE = 40;
export const BUBBLE_MAX_W = SCREEN_W * 0.6;
export const SCREEN_WIDTH = SCREEN_W;
export const SCREEN_HEIGHT = SCREEN_H;

export const AVATAR_COLORS = [
  '#7CB342', '#5C6BC0', '#26A69A', '#EF5350',
  '#AB47BC', '#FFA726', '#42A5F5', '#EC407A',
];

/** 超过此时长的消息不可撤回/编辑（毫秒） */
export const RECALL_EDIT_MAX_AGE_MS = 3 * 60 * 1000;

/** 常用表情（Unicode emoji），点击插入到输入框 */
export const EMOJI_LIST = [
  '😀', '😃', '😄', '😁', '😅', '😂', '🤣', '😊', '😇', '🙂', '😉', '😍', '🥰', '😘', '😗', '😋', '😛', '😜', '🤪', '😝',
  '🤑', '🤗', '🤭', '🤫', '🤔', '🤐', '🤨', '😐', '😑', '😶', '🙄', '😏', '😣', '😥', '😮', '🤐', '😯', '😪', '😫', '😴',
  '👍', '👎', '👌', '✌️', '🤞', '🤟', '🤘', '🤙', '👈', '👉', '👆', '👇', '☝️', '🙌', '👏', '🙏', '💪', '❤️', '🧡', '💛',
  '💚', '💙', '💜', '🖤', '💔', '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟', '☮️', '✝️', '☪️', '🕉️', '☸️', '✡️',
  '🎉', '🎊', '🎈', '🎁', '🏆', '🥇', '🥈', '🥉', '⚽', '🏀', '🏈', '⚾', '🎾', '🎱', '🎳', '🎯', '🀄', '🎮', '👾', '🕹️',
  '📱', '📲', '💻', '⌨️', '🖥️', '🖨️', '🖱️', '💽', '💾', '💿', '📀', '🎵', '🎶', '🎼', '🎤', '🎧', '📻', '🎷', '🎸', '🎹',
];
