/**
 * Rocket.Chat 房间：订阅列表、隐藏、已读、离开
 */
import { get, put } from '@/src/services/api';
import { rcProxy } from './proxy';
import type { RcSubscription } from './types';

export async function getSubscriptions(forceRefresh = false): Promise<RcSubscription[]> {
  try {
    const list = await get<RcSubscription[]>(
      '/system/rocket-chat/subscriptions',
      forceRefresh ? { forceRefresh: 'true' } : undefined
    );
    if (!list || !Array.isArray(list)) return [];
    return list.filter((s) => s.rid && s.name);
  } catch {
    return [];
  }
}

export async function getHiddenRoomIds(): Promise<string[] | null> {
  try {
    const res = await get<string[]>('/system/rocket-chat/hidden-rooms');
    if (Array.isArray(res)) return res;
  } catch {
    // 接口未实现或网络错误时返回 null
  }
  return null;
}

export async function setHiddenRoomIds(rids: string[]): Promise<boolean> {
  try {
    await put<unknown>('/system/rocket-chat/hidden-rooms', { rids });
    return true;
  } catch {
    return false;
  }
}

export async function markRoomRead(roomId: string): Promise<void> {
  await rcProxy('/subscriptions.read', { method: 'POST', body: { rid: roomId } });
}

export async function leaveRoom(roomId: string, roomType: string): Promise<boolean> {
  if (roomType === 'd') return true;
  const path = roomType === 'p' ? '/groups.leave' : '/channels.leave';
  const res = await rcProxy<{ success?: boolean }>(path, { method: 'POST', body: { roomId } });
  return res?.success === true;
}
