/**
 * 云盘分享：创建/编辑、复制链接、密码、有效期
 */
import { useState, useCallback, useRef, useEffect } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { isUnauthorizedError } from '@/src/services/api';
import { setStringAsync } from '@/src/platform/clipboard';
import { buildShareUrl } from '@/src/services/cloud/share';
import * as CloudShare from '@/src/services/cloud/share';
import type { CloudShareVO } from '@/src/services/cloud/share';

export type SharePasswordMode = 'none' | 'random' | 'custom';
export type ShareExpireKey = 'forever' | '7' | '30';

export function useCloudShare(spaceType: number) {
  const { t } = useTranslation();
  const [shares, setShares] = useState<CloudShareVO[]>([]);
  const [sharesLoading, setSharesLoading] = useState(false);
  const [sharesRefreshing, setSharesRefreshing] = useState(false);
  const [shareListCopyId, setShareListCopyId] = useState<number | null>(null);
  const copyFailTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadSharesData = useCallback(async () => {
    setSharesLoading(true);
    try {
      const data = await CloudShare.getCloudSharePage({ pageNo: 1, pageSize: 100, spaceType });
      setShares(data.list || []);
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      const msg = e instanceof Error ? e.message : t('cloud.loadFailed');
      Alert.alert(t('common.tip'), msg);
    } finally {
      setSharesLoading(false);
      setSharesRefreshing(false);
    }
  }, [spaceType, t]);

  // spaceType 变化时自动重新加载
  const mounted = useRef(false);
  useEffect(() => {
    if (!mounted.current) { mounted.current = true; return; }
    loadSharesData();
  }, [loadSharesData]);

  const onRefreshShares = useCallback(() => {
    setSharesRefreshing(true);
    loadSharesData();
  }, [loadSharesData]);

  const copyShareLink = useCallback(async (share: CloudShareVO | null): Promise<boolean> => {
    if (!share?.shareCode) return false;
    try {
      await setStringAsync(buildShareUrl(share.shareCode));
      return true;
    } catch {
      return false;
    }
  }, []);

  const handleCopyShareLinkFromList = useCallback(async (share: CloudShareVO) => {
    if (!share.shareCode) return;
    const ok = await copyShareLink(share);
    if (ok) setShareListCopyId(share.id);
    else setShareListCopyId(-share.id);
    if (copyFailTimer.current) clearTimeout(copyFailTimer.current);
    copyFailTimer.current = setTimeout(() => {
      copyFailTimer.current = null;
      setShareListCopyId(null);
    }, 2000);
  }, [copyShareLink]);

  const getExpireTime = useCallback((key: ShareExpireKey): string | undefined => {
    if (key === 'forever') return undefined;
    const d = new Date();
    const days = key === '7' ? 7 : 30;
    d.setDate(d.getDate() + days);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + ' 23:59:59';
  }, []);

  const handleShareCreate = useCallback(async (params: {
    resourceType: 1 | 2;
    resourceId: number;
    name: string;
    passwordMode: SharePasswordMode;
    passwordCustom: string;
    expire: ShareExpireKey;
  }): Promise<CloudShareVO | null> => {
    let pwd: string | undefined;
    if (params.passwordMode === 'random') pwd = String(Math.floor(1000 + Math.random() * 9000));
    else if (params.passwordMode === 'custom' && params.passwordCustom.trim()) pwd = params.passwordCustom.trim();
    if (params.passwordMode === 'custom') {
      if (!pwd) {
        Alert.alert(t('common.tip'), t('cloud.enterExtractCode'));
        return null;
      }
      if (pwd.length < 4 || pwd.length > 6) {
        Alert.alert(t('common.tip'), t('cloud.extractCodeRule'));
        return null;
      }
    }
    try {
      const created = await CloudShare.createCloudShare({
        shareType: 2,
        resourceType: params.resourceType,
        resourceId: params.resourceId,
        password: pwd ?? undefined,
        expireTime: getExpireTime(params.expire),
      });
      loadSharesData();
      return { ...created, password: created.password ?? pwd ?? null };
    } catch (e) {
      if (isUnauthorizedError(e)) return null;
      Alert.alert(t('common.fail'), e instanceof Error ? e.message : t('cloud.shareCreateFailed'));
      return null;
    }
  }, [getExpireTime, loadSharesData, t]);

  const handleShareUpdate = useCallback(async (params: {
    share: CloudShareVO;
    passwordMode: SharePasswordMode;
    passwordCustom: string;
    expire: ShareExpireKey;
  }) => {
    let pwd: string | null | undefined;
    if (params.passwordMode === 'none') pwd = null;
    else if (params.passwordMode === 'random') pwd = String(Math.floor(1000 + Math.random() * 9000));
    else if (params.passwordMode === 'custom' && params.passwordCustom.trim()) pwd = params.passwordCustom.trim();
    if (params.passwordMode === 'custom') {
      if (!pwd) {
        Alert.alert(t('common.tip'), t('cloud.enterExtractCode'));
        return;
      }
      if (pwd.length < 4 || pwd.length > 6) {
        Alert.alert(t('common.tip'), t('cloud.extractCodeRule'));
        return;
      }
    }
    try {
      await CloudShare.updateCloudShare({
        id: params.share.id,
        password: pwd,
        expireTime: getExpireTime(params.expire),
      });
      loadSharesData();
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      Alert.alert(t('common.fail'), e instanceof Error ? e.message : t('cloud.editShareFailed'));
    }
  }, [getExpireTime, loadSharesData, t]);

  const handleCancelShare = useCallback((share: CloudShareVO) => {
    if (share.status !== 1) return;
    Alert.alert(t('cloud.cancelShare'), t('cloud.cancelShareConfirm', { name: share.resourceName }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.confirm'),
        style: 'destructive',
        onPress: async () => {
          try {
            await CloudShare.cancelCloudShareById(share.id);
            loadSharesData();
          } catch (e) {
            if (isUnauthorizedError(e)) return;
            Alert.alert(t('common.fail'), e instanceof Error ? e.message : t('cloud.operateFailed'));
          }
        },
      },
    ]);
  }, [t, loadSharesData]);

  return {
    shares,
    setShares,
    sharesLoading,
    sharesRefreshing,
    shareListCopyId,
    loadSharesData,
    onRefreshShares,
    copyShareLink,
    handleCopyShareLinkFromList,
    getExpireTime,
    handleShareCreate,
    handleShareUpdate,
    handleCancelShare,
  };
}
