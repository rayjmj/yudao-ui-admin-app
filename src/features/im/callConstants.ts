/**
 * IM 音视频通话常量
 */
import { Platform } from 'react-native';

export const IS_HARMONY = (Platform.OS as string) === 'harmony';

export const LK_DISCONNECT_CLIENT_INITIATED = 1;
/** LiveKit DisconnectReason 4 = LeaveRequest，收到离开请求时直接结束，其余原因仍走重连 */
export const LK_DISCONNECT_LEAVE_REQUEST = 4;

/** 通话头像颜色调色板 */
export const CALL_AVATAR_PALETTE = [
  '#4A90D9', '#50C878', '#E67E22', '#9B59B6',
  '#E74C3C', '#1ABC9C', '#F39C12', '#3498DB',
];
