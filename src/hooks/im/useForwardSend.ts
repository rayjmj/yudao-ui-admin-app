/**
 * 转发页：发送到 DMs、extraText
 */
import { useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { createDm, sendMessage } from '@/src/services/im/rocketChat';
import type { ForwardPayload } from '@/src/utils/imForwardPayload';

export function useForwardSend(
  payload: ForwardPayload | null,
  selected: Set<number>,
  onStepBack?: () => void
) {
  const { t } = useTranslation();
  const router = useAppRouter();
  const [extraText, setExtraText] = useState('');
  const [sending, setSending] = useState(false);

  const onSend = useCallback(async () => {
    if (!payload || selected.size === 0) return;
    const imageLabel = t('im.imageLabel');
    const baseText = payload.messages.map((m) => (m.msg?.trim() || imageLabel)).join('\n');
    const fullText = extraText.trim() ? `${baseText}\n\n${extraText.trim()}` : baseText;
    if (!fullText.trim()) {
      Alert.alert(t('common.tip'), t('im.forwardEnterMessage'));
      return;
    }
    setSending(true);
    try {
      const ids = Array.from(selected);
      let successCount = 0;
      for (const userId of ids) {
        try {
          const dm = await createDm(userId);
          if (!dm?.roomId) continue;
          if (fullText.trim() && (await sendMessage(dm.roomId, fullText))) successCount += 1;
        } catch {
          // 单个失败继续
        }
      }
      if (successCount > 0) {
        router.back();
        return;
      }
      Alert.alert(t('common.tip'), t('im.forwardFailed'));
    } catch {
      Alert.alert(t('common.tip'), t('im.forwardFailed'));
    } finally {
      setSending(false);
    }
  }, [payload, selected, extraText, router, t]);

  return { extraText, setExtraText, sending, onSend };
}
