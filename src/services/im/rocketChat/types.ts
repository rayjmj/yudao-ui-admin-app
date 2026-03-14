/**
 * Rocket.Chat IM 类型定义
 */

export interface RcTokenResult {
  authToken: string;
  userId: string;
  serverUrl: string;
}

export interface RcSubscription {
  _id: string;
  rid: string;
  name: string;
  fname?: string;
  t: string;
  unread?: number;
  userMentions?: number;
  ts?: string;
  lastMessage?: { msg?: string; message?: string; text?: string; ts?: string; [k: string]: unknown };
}

export interface ImInitResult {
  token?: { authToken: string; userId: string; serverUrl: string };
  subscriptions?: RcSubscription[];
  roomSettings?: Record<string, { mute?: boolean; pin?: boolean }>;
  groupDisplayNames?: Record<string, string>;
}

export interface RcAttachment {
  title?: string;
  title_link?: string;
  image_url?: string;
  image_type?: string;
  audio_url?: string;
  audio_type?: string;
  type?: string;
  description?: string;
}

export interface RcFile {
  _id: string;
  name?: string;
  type?: string;
}

export interface RcMessage {
  _id: string;
  msg: string;
  ts: string;
  t?: string;
  u?: { _id?: string; username?: string; name?: string };
  editedAt?: string;
  attachments?: RcAttachment[];
  file?: RcFile;
  extra?: Record<string, unknown>;
}

export interface ReadReceiptItem {
  user?: { _id?: string; username?: string };
  readAt?: string;
}

export interface CreateDmResult {
  roomId: string;
  displayName: string;
}

export interface CreateGroupResult {
  roomId: string;
  name: string;
}

export interface GroupInfo {
  createdByUserId?: string;
}

export interface GroupUserSettings {
  mute: boolean;
  pin: boolean;
  remind?: boolean;
  saveToContacts: boolean;
  remark: string;
  myNickname: string;
}

export interface GroupUserSettingsSave {
  mute?: boolean;
  pin?: boolean;
  remind?: boolean;
  saveToContacts?: boolean;
  remark?: string;
  myNickname?: string;
}

export type BatchRoomSettings = Partial<
  Pick<GroupUserSettings, 'mute' | 'pin' | 'remind' | 'saveToContacts'>
>;

export type UploadProgressCallback = (loaded: number, total: number) => void;
