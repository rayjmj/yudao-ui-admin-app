import { useEffect, useState } from 'react';
import { Alert, Linking } from 'react-native';
import { useTranslation } from 'react-i18next';
import { getUser, type SystemUserVO } from '@/src/services/systemUser';
import { getSimpleDeptList } from '@/src/services/dept';
import { getSimplePostList } from '@/src/services/post';
import { isUnauthorizedError } from '@/src/services/api';
import { getUserId } from '@/src/store/auth';
import { formatContactDate, getEmployeeNo, copyToClipboard } from '@/src/features/contacts/contactsUtils';

export function useContactDetail(id: string | undefined) {
  const { t } = useTranslation();
  const [user, setUser] = useState<SystemUserVO | null>(null);
  const [deptName, setDeptName] = useState('');
  const [postName, setPostName] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        const [userData, depts, posts] = await Promise.all([
          getUser(Number(id)),
          getSimpleDeptList(),
          getSimplePostList(),
        ]);
        setUser(userData);
        const dept = depts.find((d) => d.id === userData.deptId);
        setDeptName(dept?.name ?? '');
        if (userData.postIds && userData.postIds.length > 0) {
          const names = userData.postIds
            .map((pid) => posts.find((p) => p.id === pid)?.name)
            .filter(Boolean);
          setPostName(names.join('、') || '');
        } else {
          setPostName('');
        }
      } catch (e) {
        if (isUnauthorizedError(e)) return;
        Alert.alert(t('common.tip'), e instanceof Error ? e.message : t('contacts.loadFailed'));
      } finally {
        setLoading(false);
      }
    })();
  }, [id, t]);

  const handleMessage = (routerPush: (params: { pathname: string; params: Record<string, string> }) => void, fromRoomId?: string, fromRoomType?: string, fromRoomName?: string) => {
    if (!user) return;
    if (fromRoomId) {
      routerPush({
        pathname: '/im/room/[roomId]',
        params: {
          roomId: fromRoomId,
          roomType: fromRoomType || 'd',
          name: fromRoomName || user.nickname || user.username || '会话',
        },
      });
      return;
    }
    routerPush({
      pathname: '/im/room/new',
      params: {
        roomType: 'd',
        name: user.nickname || user.username || '会话',
        otherUserId: String(user.id),
      },
    });
  };

  const handleCall = async () => {
    if (!user?.mobile) {
      Alert.alert(t('common.tip'), t('contacts.noMobile'));
      return;
    }
    const url = `tel:${user.mobile}`;
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert(t('contacts.callTitle'), user.mobile, [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('contacts.copyNumber'), onPress: () => copyToClipboard(user.mobile!, (msg) => Alert.alert(t('contacts.number'), msg)) },
        ]);
      }
    } catch {
      Alert.alert(t('contacts.callTitle'), t('contacts.cannotCall', { mobile: user.mobile }));
    }
  };

  const isSelf = id ? Number(id) === getUserId() : false;

  return {
    user,
    deptName,
    postName,
    loading,
    isSelf,
    handleCall,
    handleMessage,
    formatDate: formatContactDate,
    getEmployeeNo,
  };
}
