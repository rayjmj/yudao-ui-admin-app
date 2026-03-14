import { useEffect, useState } from 'react';
import { Platform, Linking } from 'react-native';
import { config } from '@/src/config';
import { INJECT_VIDEO_FIX, INJECT_VIDEO_UNMUTE } from '@/src/features/webviewDetail/webviewDetailConstants';
import { buildFullPageHtml, formatWebviewDate } from '@/src/features/webviewDetail/webviewDetailUtils';

type FetchDetailFn<T> = (id: number) => Promise<T>;

export function useWebviewDetail<T extends { id: number; title?: string; content?: string; createTime?: string | number }>(
  id: string | undefined,
  fetchDetail: FetchDetailFn<T>,
  emptyHintKey: string,
  t: (key: string) => string
) {
  const [detail, setDetail] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [contentRendered, setContentRendered] = useState(false);

  const contentLen = detail && typeof detail.content === 'string' ? detail.content.length : 0;

  useEffect(() => {
    const numId = id != null ? Number(id) : NaN;
    if (!id || Number.isNaN(numId) || numId <= 0) {
      setDetail(null);
      setLoading(false);
      return;
    }
    setContentRendered(false);
    let cancelled = false;
    const timeout = setTimeout(() => {
      if (cancelled) return;
      setLoading(false);
      setDetail(null);
    }, 15000);
    (async () => {
      try {
        const data = await fetchDetail(numId);
        if (!cancelled) setDetail(data);
      } catch {
        if (!cancelled) setDetail(null);
      } finally {
        clearTimeout(timeout);
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [id, fetchDetail]);

  useEffect(() => {
    if (contentLen === 0) return;
    const tId = setTimeout(() => setContentRendered(true), 2500);
    return () => clearTimeout(tId);
  }, [contentLen]);

  const contentStr = detail && typeof detail.content === 'string' ? detail.content : '';
  const html = detail
    ? buildFullPageHtml(
        detail.title ?? '',
        formatWebviewDate(detail.createTime),
        contentStr,
        t(emptyHintKey)
      )
    : '';
  const apiBase = config.API_BASE_URL.replace(/\/admin-api\/?$/, '') + '/';
  const webViewSource = { html, baseUrl: apiBase };

  const webViewProps = {
    source: webViewSource,
    originWhitelist: ['*', 'data:'] as const,
    scrollEnabled: true,
    mixedContentMode: 'compatibility' as const,
    allowsInlineMediaPlayback: true,
    allowsFullscreenVideo: true,
    mediaPlaybackRequiresUserAction: false,
    bounces: true,
    ...(Platform.OS === 'ios' && {
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      injectedJavaScript: INJECT_VIDEO_FIX,
    }),
    ...(((Platform.OS as string) === 'harmony' || Platform.OS === 'android') && { injectedJavaScript: INJECT_VIDEO_UNMUTE }),
    ...((Platform.OS as string) === 'harmony' && { ignoreSilentHardwareSwitch: true }),
  };

  const handleLoadEnd = () => setContentRendered(true);

  const handleShouldStartLoadWithRequest = (request: {
    nativeEvent?: { url: string; navigationType?: string };
    url?: string;
    navigationType?: string;
  }) => {
    const nav = request.nativeEvent ?? request;
    const { url, navigationType } = nav;
    if (!url || url.startsWith('data:') || url.startsWith('about:')) return true;
    const isClick = Platform.OS === 'ios' ? navigationType === 'click' : true;
    const isVideoUrl = /\.(mp4|webm|m3u8|mov|m4v)(\?|#|$)/i.test(url);
    if (isVideoUrl && isClick) return true;
    if ((url.startsWith('http://') || url.startsWith('https://')) && isClick) {
      Linking.canOpenURL(url).then((supported) => {
        if (supported) Linking.openURL(url);
      });
      return false;
    }
    return true;
  };

  return {
    detail,
    loading,
    contentRendered,
    contentLen,
    contentStr,
    html,
    webViewSource,
    webViewProps,
    handleLoadEnd,
    handleShouldStartLoadWithRequest,
    formatDate: formatWebviewDate,
  };
}
