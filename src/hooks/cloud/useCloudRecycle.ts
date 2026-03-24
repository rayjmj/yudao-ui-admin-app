/**
 * 云盘回收站：列表加载、恢复、永久删除
 */
import { useState, useCallback, useEffect, useRef } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { isUnauthorizedError } from '@/src/services/api';
import { SPACE_TYPE } from '@/src/services/cloud/constants';
import * as CloudRecycle from '@/src/services/cloud/recycle';
import type { CloudRecycleItemVO } from '@/src/services/cloud/recycle';

export function useCloudRecycle(spaceType: number) {
  const { t } = useTranslation();
  const [recycleItems, setRecycleItems] = useState<CloudRecycleItemVO[]>([]);
  const [recycleLoading, setRecycleLoading] = useState(false);
  const [recycleRefreshing, setRecycleRefreshing] = useState(false);

  const loadRecycle = useCallback(async () => {
    setRecycleLoading(true);
    try {
      const data = await CloudRecycle.getCloudRecycleList({ spaceType });
      setRecycleItems(data || []);
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      const msg = e instanceof Error ? e.message : t('cloud.loadFailed');
      Alert.alert(t('common.tip'), msg);
    } finally {
      setRecycleLoading(false);
      setRecycleRefreshing(false);
    }
  }, [spaceType, t]);

  // spaceType 变化时自动重新加载
  const mounted = useRef(false);
  useEffect(() => {
    if (!mounted.current) { mounted.current = true; return; }
    loadRecycle();
  }, [loadRecycle]);

  const onRefreshRecycle = useCallback(() => {
    setRecycleRefreshing(true);
    loadRecycle();
  }, [loadRecycle]);

  const handleRestoreRecycle = useCallback((item: CloudRecycleItemVO) => {
    Alert.alert(t('cloud.restore'), t('cloud.restoreConfirm', { name: item.resourceName }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('cloud.restore'),
        onPress: async () => {
          try {
            await CloudRecycle.restoreCloudRecycle({
              resourceType: item.resourceType,
              resourceIds: [item.resourceId],
            });
            loadRecycle();
          } catch (e) {
            if (isUnauthorizedError(e)) return;
            Alert.alert(t('common.fail'), e instanceof Error ? e.message : t('cloud.operateFailed'));
          }
        },
      },
    ]);
  }, [t, loadRecycle]);

  const handlePermanentDelete = useCallback((item: CloudRecycleItemVO) => {
    Alert.alert(t('cloud.permanentDelete'), t('cloud.permanentDeleteConfirm', { name: item.resourceName }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('cloud.delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await CloudRecycle.permanentDeleteCloudRecycle({
              resourceType: item.resourceType,
              resourceIds: [item.resourceId],
            });
            loadRecycle();
          } catch (e) {
            if (isUnauthorizedError(e)) return;
            Alert.alert(t('common.fail'), e instanceof Error ? e.message : t('cloud.operateFailed'));
          }
        },
      },
    ]);
  }, [t, loadRecycle]);

  return {
    recycleItems,
    recycleLoading,
    recycleRefreshing,
    loadRecycle,
    onRefreshRecycle,
    handleRestoreRecycle,
    handlePermanentDelete,
  };
}
