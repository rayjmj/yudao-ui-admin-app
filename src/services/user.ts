/**
 * 用户信息接口（与 Web 端 /system/user/profile 一致）
 */
import { get } from '@/src/services/api';

export interface UserProfile {
  id: number;
  username: string;
  nickname: string;
  dept?: { id: number; name: string };
  roles?: { id: number; name: string }[];
  posts?: { id: number; name: string }[];
  email?: string;
  mobile?: string;
  sex?: number;
  avatar?: string;
  status?: number;
  remark?: string;
}

export async function getUserProfile(): Promise<UserProfile> {
  const data = await get<UserProfile>('/system/user/profile/get');
  return data as UserProfile;
}
