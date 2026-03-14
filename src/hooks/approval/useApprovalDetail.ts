/**
 * 审批详情：加载详情、发起人撤销
 */
import { useState, useCallback, useEffect } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { getApprovalDetail, cancelProcessInstanceByStartUser, type ApprovalDetail } from '@/src/services/bpm/processInstance';
import { getProcessDefinition } from '@/src/services/bpm/definition';
import { useAppRouter } from '@/src/platform/useAppRouter';

export function useApprovalDetail(processInstanceId: string | undefined, taskId?: string) {
  const { t, i18n } = useTranslation();
  const router = useAppRouter();
  const [detail, setDetail] = useState<ApprovalDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processDefinitionName, setProcessDefinitionName] = useState<string | null>(null);
  const [cancelModalVisible, setCancelModalVisible] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    if (!processInstanceId) return;
    setError(null);
    setLoading(true);
    setProcessDefinitionName(null);
    try {
      const data = await getApprovalDetail({
        processInstanceId,
        taskId: taskId ?? undefined,
      });
      setDetail(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('approval.create.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [processInstanceId, taskId, t]);

  useEffect(() => {
    load();
  }, [load]);

  // 用当前语言拉取流程定义名称，作为卡片标题多语言展示（优先于 processInstance.name）
  useEffect(() => {
    const defId = detail?.processDefinition?.id;
    const lang = i18n.language === 'zh-CN' ? 'zh' : i18n.language;
    if (!defId || !lang) return;
    getProcessDefinition({ id: defId, lang })
      .then((def) => {
        if (def?.name) setProcessDefinitionName(def.name);
      })
      .catch(() => setProcessDefinitionName(null));
  }, [detail?.processDefinition?.id, i18n.language]);

  const handleCancelByStartUser = useCallback(async () => {
    if (!processInstanceId || !cancelReason.trim()) return;
    setCancelling(true);
    try {
      await cancelProcessInstanceByStartUser(processInstanceId, cancelReason.trim());
      setCancelModalVisible(false);
      setCancelReason('');
      Alert.alert(t('settings.success'), t('approval.detail.processCancelled'), [
        { text: t('settings.confirm'), onPress: () => router.back() },
      ]);
    } catch (e) {
      Alert.alert(t('settings.tip'), e instanceof Error ? e.message : t('approval.detail.cancelFailed'));
    } finally {
      setCancelling(false);
    }
  }, [processInstanceId, cancelReason, router, t]);

  return {
    detail,
    loading,
    error,
    processDefinitionName,
    load,
    cancelModalVisible,
    setCancelModalVisible,
    cancelReason,
    setCancelReason,
    cancelling,
    handleCancelByStartUser,
  };
}
