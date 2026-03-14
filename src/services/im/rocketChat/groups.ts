/**
 * Rocket.Chat 群组：创建、成员、信息、重命名、解散、邀请
 */
import { get, post, put } from '@/src/services/api';
import { getSubscriptions } from './rooms';
import { getBatchUserSettings } from './settings';
import type {
  RcSubscription,
  CreateDmResult,
  CreateGroupResult,
  GroupInfo,
  GroupUserSettings,
  GroupUserSettingsSave,
} from './types';

const GROUP_ROOM_TYPES = ['p', 'c'];

export async function createDm(targetUserId: number): Promise<CreateDmResult | null> {
  try {
    const res = await post<CreateDmResult>(`/system/rocket-chat/create-dm?targetUserId=${targetUserId}`);
    if (res?.roomId) return res;
  } catch {
    // 接口失败
  }
  return null;
}

export async function createGroup(groupName: string, memberUserIds: number[]): Promise<CreateGroupResult | null> {
  try {
    const res = await post<CreateGroupResult>('/system/rocket-chat/create-group', {
      name: groupName?.trim() || undefined,
      memberUserIds,
    });
    if (res?.roomId) return res;
  } catch {
    // 接口失败
  }
  return null;
}

export async function getGroupDisplayNames(roomIds: string[]): Promise<Record<string, string>> {
  if (!roomIds.length) return {};
  try {
    const res = await get<Record<string, string>>('/system/rocket-chat/group-display-names', {
      roomIds: roomIds.join(','),
    });
    return res && typeof res === 'object' ? res : {};
  } catch {
    return {};
  }
}

export async function getGroupMembers(
  roomId: string,
  roomType?: 'p' | 'c'
): Promise<Record<string, unknown> | null> {
  try {
    const params: Record<string, string> = { roomId };
    if (roomType) params.roomType = roomType;
    const res = await get<Record<string, unknown>>('/system/rocket-chat/group-members', params);
    return res && typeof res === 'object' ? res : null;
  } catch {
    return null;
  }
}

export async function getGroupInfo(roomId: string): Promise<GroupInfo | null> {
  try {
    const res = await get<{ createdByUserId?: string }>('/system/rocket-chat/group-info', { roomId });
    if (res && typeof res === 'object' && res.createdByUserId) {
      return { createdByUserId: res.createdByUserId };
    }
    return null;
  } catch {
    return null;
  }
}

export async function renameGroup(roomId: string, name: string): Promise<boolean> {
  try {
    const res = await post<boolean>(
      `/system/rocket-chat/group-rename?roomId=${encodeURIComponent(roomId)}&name=${encodeURIComponent(name)}`
    );
    return res === true;
  } catch {
    return false;
  }
}

export async function deleteGroup(roomId: string): Promise<boolean> {
  try {
    const res = await post<boolean>(`/system/rocket-chat/group-delete?roomId=${encodeURIComponent(roomId)}`);
    return res === true;
  } catch {
    return false;
  }
}

export async function inviteToGroup(roomId: string, memberUserIds: number[]): Promise<boolean> {
  try {
    const res = await post<boolean>('/system/rocket-chat/group-invite', { roomId, memberUserIds });
    return res === true;
  } catch {
    return false;
  }
}

export async function getGroupUserSettings(roomId: string): Promise<GroupUserSettings | null> {
  try {
    const res = await get<GroupUserSettings>('/system/rocket-chat/group-user-settings', { roomId });
    if (res && typeof res === 'object') return res;
  } catch {
    // 接口未实现或网络错误
  }
  return null;
}

export async function saveGroupUserSettings(roomId: string, data: GroupUserSettingsSave): Promise<boolean> {
  try {
    const res = await put<boolean>(
      `/system/rocket-chat/group-user-settings?roomId=${encodeURIComponent(roomId)}`,
      data
    );
    return res === true;
  } catch {
    return false;
  }
}

export async function getSavedGroupRooms(): Promise<RcSubscription[]> {
  try {
    const subs = await getSubscriptions();
    const groupSubs = subs.filter((s) => s.rid && GROUP_ROOM_TYPES.includes(s.t));
    if (groupSubs.length === 0) return [];
    const rids = groupSubs.map((s) => s.rid);
    const settings = await getBatchUserSettings(rids);
    return groupSubs.filter((s) => settings[s.rid]?.saveToContacts === true);
  } catch {
    return [];
  }
}

export async function getGroupAnnouncement(roomId: string): Promise<string | null> {
  try {
    const res = await get<{ announcement?: string }>('/system/rocket-chat/group-announcement', { roomId });
    if (res && typeof res === 'object' && res.announcement != null) return res.announcement;
  } catch {
    // 接口未实现或网络错误
  }
  return null;
}

export async function setGroupAnnouncement(roomId: string, announcement: string): Promise<boolean> {
  try {
    const res = await put<boolean>(
      `/system/rocket-chat/group-announcement?roomId=${encodeURIComponent(roomId)}`,
      { announcement }
    );
    return res === true;
  } catch {
    return false;
  }
}
