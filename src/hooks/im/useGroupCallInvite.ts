import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getGroupMembers } from '@/src/services/im/rocketChat';
import { getSimpleUserList, type SystemUserVO } from '@/src/services/systemUser';
import { startGroupCall } from '@/src/services/meeting/online';
import { sendCustomMessage } from '@/src/services/im/rocketChat';
import { config } from '@/src/config';
import type { MemberItem } from '@/src/features/im/groupCallInviteConstants';

export function useGroupCallInvite(roomId: string) {
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [starting, setStarting] = useState(false);
  const userMapRef = useRef<Map<number, SystemUserVO>>(new Map());

  useEffect(() => {
    (async () => {
      try {
        const [membersRes, userList] = await Promise.all([
          getGroupMembers(roomId, 'p'),
          getSimpleUserList(),
        ]);

        const umap = new Map<number, SystemUserVO>();
        userList.forEach((u) => umap.set(u.id, u));
        userMapRef.current = umap;

        const rawMembers =
          (membersRes?.members as Array<{
            _id?: string;
            username?: string;
            name?: string;
          }>) ?? [];

        const items: MemberItem[] = rawMembers.map((m) => {
          const rcUsername = m.username || '';
          let sysUserId: number | undefined;
          let nickname = m.name || rcUsername;
          let avatar: string | undefined;

          if (rcUsername.startsWith('yu_')) {
            const id = parseInt(rcUsername.substring(3), 10);
            if (!isNaN(id)) {
              sysUserId = id;
              const sysUser = umap.get(id);
              if (sysUser) {
                nickname = sysUser.nickname || sysUser.username || nickname;
                avatar = sysUser.avatar || undefined;
              }
            }
          }

          return {
            rcId: m._id ?? '',
            rcUsername,
            rcName: m.name,
            sysUserId,
            nickname,
            avatar,
          };
        });

        setMembers(items);
      } catch {
        setMembers([]);
      } finally {
        setLoading(false);
      }
    })();
  }, [roomId]);

  const filteredMembers = useMemo(() => {
    if (!search.trim()) return members;
    const q = search.trim().toLowerCase();
    return members.filter(
      (m) =>
        m.nickname.toLowerCase().includes(q) ||
        m.rcUsername.toLowerCase().includes(q) ||
        (m.rcName && m.rcName.toLowerCase().includes(q))
    );
  }, [members, search]);

  const toggleSelect = useCallback((rcId: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(rcId)) {
        next.delete(rcId);
      } else {
        next.add(rcId);
      }
      return next;
    });
  }, []);

  const getAvatarUri = useCallback((avatar?: string): string | undefined => {
    if (!avatar) return undefined;
    if (avatar.startsWith('http')) return avatar;
    return `${config.API_BASE_URL}${avatar}`;
  }, []);

  return {
    members: filteredMembers,
    loading,
    selected,
    search,
    setSearch,
    starting,
    setStarting,
    toggleSelect,
    getAvatarUri,
  };
}
