/**
 * Rocket.Chat IM 服务：全部经 yudao 后端代理，不直连 RC
 * Barrel: 聚合各模块导出，保持原有导入路径兼容
 *
 * IM 离线推送说明：
 * 采用 RC Push Gateway 方案，由 Rocket.Chat 服务端自动通过 Push Gateway 发送离线推送（APNs + FCM）。
 * App 端无需向 RC 注册设备 push token。
 * 只需在 RC 管理后台：Administration > Push 开启 Gateway 并注册 cloud.rocket.chat 工作区。
 * 审批/站内信推送继续走现有通道（Expo Push iOS / 阿里云 Android），两条通道完全独立。
 */
export * from './types';
export {
  getRcToken,
  updateTokenFromInit,
  clearRcTokenCache,
  getImInit,
  getRcServerUrl,
} from './auth';
export {
  getRoomHistory,
  getRoomLastMessage,
  sendMessage,
  sendCustomMessage,
  notifyMessageSent,
  deleteMessage,
  getMessageReadReceipts,
  updateMessage,
} from './messages';
export {
  getSubscriptions,
  getHiddenRoomIds,
  setHiddenRoomIds,
  markRoomRead,
  leaveRoom,
} from './rooms';
export { uploadFile, getRcFileProxyUrl } from './files';
export {
  createDm,
  createGroup,
  getGroupDisplayNames,
  getGroupMembers,
  getGroupInfo,
  renameGroup,
  deleteGroup,
  inviteToGroup,
  getGroupUserSettings,
  saveGroupUserSettings,
  getSavedGroupRooms,
  getGroupAnnouncement,
  setGroupAnnouncement,
} from './groups';
export {
  getDraftsFromServer,
  setDraftsOnServer,
  getRecallPlaceholdersFromServer,
  setRecallPlaceholdersOnServer,
  getRoomSettingsOverrides,
  saveRoomSettingsOverride,
  getBatchUserSettings,
} from './settings';
