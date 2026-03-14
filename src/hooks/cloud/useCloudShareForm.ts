/**
 * 云盘分享表单：创建/编辑状态、复制反馈
 */
import { useState, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { setStringAsync } from '@/src/platform/clipboard';
import { buildShareUrl } from '@/src/services/cloud/share';
import type { CloudShareVO } from '@/src/services/cloud/share';
import type { useCloudModals } from './useCloudModals';
import type { useCloudShare } from './useCloudShare';

export type SharePasswordMode = 'none' | 'random' | 'custom';
export type ShareExpireKey = 'forever' | '7' | '30';

export type CopyFeedback = 'link' | 'pwd' | 'all' | 'link_fail' | 'pwd_fail' | 'all_fail' | null;

export function shareExpireFromDate(expireTime: string | null | undefined): ShareExpireKey {
  if (!expireTime) return 'forever';
  const exp = new Date(expireTime).getTime();
  const days = Math.ceil((exp - Date.now()) / (24 * 3600 * 1000));
  return days > 20 ? '30' : days > 2 ? '7' : 'forever';
}

export function useCloudShareForm(modals: ReturnType<typeof useCloudModals>, share: ReturnType<typeof useCloudShare>) {
  const { t } = useTranslation();
  const copyFailTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [sharePasswordMode, setSharePasswordMode] = useState<SharePasswordMode>('none');
  const [sharePasswordCustom, setSharePasswordCustom] = useState('');
  const [shareExpire, setShareExpire] = useState<ShareExpireKey>('7');
  const [shareCreating, setShareCreating] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<CopyFeedback>(null);

  const [shareEditPasswordMode, setShareEditPasswordMode] = useState<SharePasswordMode>('none');
  const [shareEditPasswordCustom, setShareEditPasswordCustom] = useState('');
  const [shareEditExpire, setShareEditExpire] = useState<ShareExpireKey>('7');
  const [shareUpdating, setShareUpdating] = useState(false);

  const clearCopyFeedback = useCallback(() => {
    if (copyFailTimer.current) clearTimeout(copyFailTimer.current);
    copyFailTimer.current = setTimeout(() => { copyFailTimer.current = null; setCopyFeedback(null); }, 2000);
  }, []);

  const handleShareCreate = useCallback(async () => {
    if (!modals.shareTarget) return;
    setShareCreating(true);
    try {
      const created = await share.handleShareCreate({
        resourceType: modals.shareTarget.resourceType,
        resourceId: modals.shareTarget.resourceId,
        name: modals.shareTarget.name,
        passwordMode: sharePasswordMode,
        passwordCustom: sharePasswordCustom,
        expire: shareExpire,
      });
      if (created) {
        modals.closeShareConfig();
        modals.openShareResult(created);
        setCopyFeedback(null);
      }
    } finally {
      setShareCreating(false);
    }
  }, [modals, share, sharePasswordMode, sharePasswordCustom, shareExpire]);

  const handleShareUpdate = useCallback(async () => {
    if (!modals.shareEditTarget) return;
    setShareUpdating(true);
    try {
      await share.handleShareUpdate({
        share: modals.shareEditTarget,
        passwordMode: shareEditPasswordMode,
        passwordCustom: shareEditPasswordCustom,
        expire: shareEditExpire,
      });
      modals.closeShareEdit();
    } finally {
      setShareUpdating(false);
    }
  }, [modals, share, shareEditPasswordMode, shareEditPasswordCustom, shareEditExpire]);

  const handleCopyShareLink = useCallback(async (s: CloudShareVO | null) => {
    if (copyFeedback === 'link') return;
    const ok = await share.copyShareLink(s);
    setCopyFeedback(ok ? 'link' : 'link_fail');
    clearCopyFeedback();
  }, [copyFeedback, share, clearCopyFeedback]);

  const handleCopyExtractCode = useCallback(async (s: CloudShareVO | null) => {
    const pwd = s?.password ?? '';
    if (!pwd || copyFeedback === 'pwd') return;
    try {
      await setStringAsync(pwd);
      setCopyFeedback('pwd');
    } catch {
      setCopyFeedback('pwd_fail');
    }
    clearCopyFeedback();
  }, [copyFeedback, clearCopyFeedback]);

  const handleCopyAll = useCallback(async (s: CloudShareVO | null) => {
    if (!s?.shareCode || copyFeedback === 'all') return;
    try {
      const link = buildShareUrl(s.shareCode);
      const text = s.password ? `${t('cloud.shareLinkPrefix')}${link}\n${t('cloud.extractCodePrefix')}${s.password}` : `${t('cloud.shareLinkPrefix')}${link}`;
      await setStringAsync(text);
      setCopyFeedback('all');
    } catch {
      setCopyFeedback('all_fail');
    }
    clearCopyFeedback();
  }, [t, copyFeedback, clearCopyFeedback]);

  const openShareEditWithState = useCallback((s: CloudShareVO) => {
    modals.openShareEdit(s);
    setShareEditPasswordMode(s.password ? 'custom' : 'none');
    setShareEditPasswordCustom(s.password ?? '');
    setShareEditExpire(shareExpireFromDate(s.expireTime));
  }, [modals]);

  const resetCopyFeedback = useCallback(() => setCopyFeedback(null), []);

  return {
    sharePasswordMode, setSharePasswordMode, sharePasswordCustom, setSharePasswordCustom,
    shareExpire, setShareExpire, shareCreating,
    shareEditPasswordMode, setShareEditPasswordMode, shareEditPasswordCustom, setShareEditPasswordCustom,
    shareEditExpire, setShareEditExpire, shareUpdating,
    copyFeedback, handleCopyShareLink, handleCopyExtractCode, handleCopyAll,
    handleShareCreate, handleShareUpdate, openShareEditWithState, resetCopyFeedback,
  };
}
