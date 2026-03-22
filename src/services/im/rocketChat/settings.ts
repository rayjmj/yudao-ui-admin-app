/**
 * Rocket.Chat 设置：草稿、撤回占位、房间覆盖、批量用户设置
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DeviceEventEmitter } from 'react-native';
import { get, put } from '@/src/services/api';
import type { GroupUserSettings, BatchRoomSettings } from './types';

const IM_ROOM_SETTINGS_OVERRIDES_KEY = 'im_room_settings_overrides';

export async function getDraftsFromServer(): Promise<Record<string, string> | null> {
  try {
    const res = await get<Record<string, string>>('/system/rocket-chat/drafts');
    if (res && typeof res === 'object') return res;
  } catch {
    // 接口未实现或网络错误
  }
  return null;
}

export async function setDraftsOnServer(drafts: Record<string, string>): Promise<boolean> {
  try {
    await put<unknown>('/system/rocket-chat/drafts', { drafts: drafts ?? {} });
    return true;
  } catch {
    return false;
  }
}

export async function getRecallPlaceholdersFromServer(): Promise<string | null> {
  try {
    const res = await get<string>('/system/rocket-chat/recall-placeholders');
    if (typeof res === 'string') return res;
  } catch {
    // 接口未实现或网络错误
  }
  return null;
}

export async function setRecallPlaceholdersOnServer(placeholdersJson: string): Promise<boolean> {
  try {
    await put<unknown>('/system/rocket-chat/recall-placeholders', {
      placeholders: placeholdersJson ?? '{}',
    });
    return true;
  } catch {
    return false;
  }
}

export async function getRoomSettingsOverrides(): Promise<Record<string, { pin?: boolean; mute?: boolean }>> {
  try {
    const raw = await AsyncStorage.getItem(IM_ROOM_SETTINGS_OVERRIDES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, { pin?: boolean; mute?: boolean }>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export async function saveRoomSettingsOverride(
  roomId: string,
  settings: { pin?: boolean; mute?: boolean }
): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(IM_ROOM_SETTINGS_OVERRIDES_KEY);
    const overrides: Record<string, { pin?: boolean; mute?: boolean }> = raw
      ? (JSON.parse(raw) as Record<string, { pin?: boolean; mute?: boolean }>) || {}
      : {};
    overrides[String(roomId)] = { ...overrides[String(roomId)], ...settings };
    await AsyncStorage.setItem(IM_ROOM_SETTINGS_OVERRIDES_KEY, JSON.stringify(overrides));
    DeviceEventEmitter.emit('ImRoomSettingsChanged', { roomId: String(roomId), settings });
  } catch {
    // 忽略
  }
}

export async function getBatchUserSettings(roomIds: string[]): Promise<Record<string, BatchRoomSettings>> {
  if (!roomIds?.length) return {};
  try {
    const res = await get<Record<string, GroupUserSettings>>('/system/rocket-chat/user-room-settings-batch', {
      roomIds: roomIds.join(','),
    });
    if (res && typeof res === 'object') return res;
  } catch {
    // 接口未实现或网络错误
  }
  return {};
}
