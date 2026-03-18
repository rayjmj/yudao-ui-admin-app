/**
 * BI Tab 主逻辑
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getErrorMessage } from '@/src/utils/logger';
import { Animated, Platform } from 'react-native';
import { DevSettings, Linking } from 'react-native';
import {
  type DataEaseEntryItem,
  getDataEaseEmbedToken,
  getDataEaseEntryList,
} from '@/src/services/dataease';
import { toBase64, buildDivModeHtml } from '@/src/features/bi/biUtils';
import { FALLBACK_READY_MS, IOS_FALLBACK_READY_MS, OVERLAY_ANIM_DURATION } from '@/src/features/bi/biConstants';

export function useBiTab(t: (key: string) => string) {
  const [entryList, setEntryList] = useState<DataEaseEntryItem[]>([]);
  const [entryListLoading, setEntryListLoading] = useState(false);
  const [entryListError, setEntryListError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [sheetVisible, setSheetVisible] = useState(false);

  const [selected, setSelected] = useState<DataEaseEntryItem | null>(null);
  const [webViewSource, setWebViewSource] = useState<
    { html: string; baseUrl?: string } | { uri: string } | null
  >(null);
  const [webViewLoading, setWebViewLoading] = useState(false);
  const [webViewReady, setWebViewReady] = useState(false);
  const [webViewError, setWebViewError] = useState<string | null>(null);
  const [webViewKey, setWebViewKey] = useState(0);

  const filteredList = useMemo(() => {
    if (!searchQuery.trim()) return entryList;
    const q = searchQuery.trim().toLowerCase();
    return entryList.filter((e) => e.name.toLowerCase().includes(q));
  }, [entryList, searchQuery]);

  const [embedBaseHost, setEmbedBaseHost] = useState<string | null>(null);
  const embedHostRef = useRef<string | null>(null);
  const allowedHosts = useMemo(() => {
    const envHosts =
      process.env.EXPO_PUBLIC_BI_ALLOWED_HOSTS?.split(',')
        ?.map((s: string) => s.trim().toLowerCase())
        .filter((s: string) => s.length > 0) ?? [];
    if (!embedBaseHost) return envHosts;
    return Array.from(new Set([...envHosts, embedBaseHost]));
  }, [embedBaseHost]);

  const fallbackReadyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const overlayOpacity = useRef(new Animated.Value(1)).current;
  const [overlayBlocksTouches, setOverlayBlocksTouches] = useState(true);

  const setReady = useCallback(() => {
    if (fallbackReadyTimerRef.current) {
      clearTimeout(fallbackReadyTimerRef.current);
      fallbackReadyTimerRef.current = null;
    }
    Animated.timing(overlayOpacity, {
      toValue: 0,
      duration: OVERLAY_ANIM_DURATION,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        setOverlayBlocksTouches(false);
        setWebViewReady(true);
      }
    });
  }, [overlayOpacity]);

  const loadEntryList = useCallback(async () => {
    setEntryListLoading(true);
    setEntryListError(null);
    try {
      const list = await getDataEaseEntryList();
      // 仅保留「报表中心」里的仪表板（busiFlag === 'dashboard'），过滤掉数据大屏等不适合手机端的入口
      const dashboards = Array.isArray(list)
        ? list.filter((item) => (item?.busiFlag ?? '') === 'dashboard')
        : [];
      setEntryList(dashboards);
    } catch (e: unknown) {
      setEntryListError(getErrorMessage(e) || t('bi.entryListLoadFailed'));
      setEntryList([]);
    } finally {
      setEntryListLoading(false);
    }
  }, [t]);

  const loadEmbed = useCallback(
    async (item: DataEaseEntryItem) => {
      setWebViewLoading(true);
      setWebViewReady(false);
      setWebViewError(null);
      if (fallbackReadyTimerRef.current) {
        clearTimeout(fallbackReadyTimerRef.current);
        fallbackReadyTimerRef.current = null;
      }
      overlayOpacity.setValue(1);
      setOverlayBlocksTouches(true);
      try {
        const { embeddedToken, embedUrl } = await getDataEaseEmbedToken(item.dvId, 'dashboard');
        let baseUrl = embedUrl.replace(/#.*$/, '').replace(/\/+$/, '') + '/';
        if (baseUrl.includes(':8100')) baseUrl = baseUrl.replace(':8100', ':9080');
        if (Platform.OS === 'ios' && baseUrl.includes('10.0.2.2')) {
          baseUrl = baseUrl.replace(/10\.0\.2\.2/g, '127.0.0.1');
        }
        let baseHost = '';
        try {
          baseHost = new URL(baseUrl).host.toLowerCase();
          embedHostRef.current = baseHost;
          setEmbedBaseHost(baseHost);
        } catch {}
        setSelected(item);
        const paramsB64 = toBase64(
          JSON.stringify({
            baseUrl,
            token: embeddedToken,
            dvId: item.dvId,
            busiFlag: 'dashboard',
          })
        );
        const embedErrors = {
          paramFailed: t('bi.embedError.paramFailed'),
          initFailed: t('bi.embedError.initFailed'),
          scriptFailed: t('bi.embedError.scriptFailed'),
          scriptFailedDetail: t('bi.embedError.scriptFailedDetail'),
          tryLoad: t('bi.embedError.tryLoad'),
        };
        const html = buildDivModeHtml(paramsB64, embedErrors);
        setWebViewSource({ html, baseUrl: baseUrl });
        setWebViewKey((k) => k + 1);
        if (Platform.OS === 'ios') {
          if (fallbackReadyTimerRef.current) clearTimeout(fallbackReadyTimerRef.current);
          fallbackReadyTimerRef.current = setTimeout(setReady, IOS_FALLBACK_READY_MS);
        }
      } catch (e: unknown) {
        setWebViewError(getErrorMessage(e) || t('bi.loadFailed'));
        setSelected(null);
        setWebViewSource(null);
      } finally {
        setWebViewLoading(false);
      }
    },
    [t, overlayOpacity, setReady]
  );

  const hasAutoLoadedRef = useRef(false);

  useEffect(() => {
    const initialListLoading = entryListLoading && entryList.length === 0;
    if (initialListLoading || webViewLoading) setOverlayBlocksTouches(true);
  }, [entryListLoading, entryList.length, webViewLoading]);

  useEffect(() => {
    loadEntryList();
  }, [loadEntryList]);

  useEffect(() => {
    if (sheetVisible) loadEntryList();
  }, [sheetVisible, loadEntryList]);

  useEffect(() => {
    if (
      entryList.length > 0 &&
      !selected &&
      !entryListLoading &&
      !hasAutoLoadedRef.current
    ) {
      hasAutoLoadedRef.current = true;
      loadEmbed(entryList[0]);
    }
  }, [entryList, selected, entryListLoading, loadEmbed]);

  const onSelectEntry = useCallback(
    (item: DataEaseEntryItem) => {
      setSheetVisible(false);
      setSearchQuery('');
      loadEmbed(item);
    },
    [loadEmbed]
  );

  const onShouldStartLoadWithRequest = useCallback(
    (req: { url: string }) => {
      const url = req?.url ?? '';
      if (!url) return false;
      if (url.startsWith('about:') || url.startsWith('data:') || url.startsWith('javascript:')) return true;
      if (url.startsWith('yudaouiadminapp://')) {
        Linking.openURL(url).catch(() => undefined);
        return false;
      }
      if (!url.startsWith('http://') && !url.startsWith('https://')) return false;
      try {
        const host = new URL(url).host.toLowerCase();
        if (embedHostRef.current && host === embedHostRef.current) return true;
        if (allowedHosts.length > 0 && !allowedHosts.includes(host)) return false;
      } catch {
        return false;
      }
      return true;
    },
    [allowedHosts]
  );

  const handleWebViewMessage = useCallback(
    (e: { nativeEvent: { data?: string } }) => {
      try {
        const data = JSON.parse(e.nativeEvent.data ?? '{}');
        if (data?.type === 'dataease-ready') {
          setReady();
          return;
        }
        if (__DEV__ && data?.type === 'cmd-r-reload') DevSettings.reload?.();
      } catch {}
    },
    [setReady]
  );

  const triggerLabel = selected ? selected.name : t('bi.selectReport');
  const initialListLoading = entryListLoading && entryList.length === 0;
  const showListError = entryListError && !selected;
  const showPlaceholder =
    !selected &&
    !webViewLoading &&
    !webViewError &&
    !initialListLoading &&
    !showListError;

  const onWebViewLoadEnd = useCallback(() => {
    if (!fallbackReadyTimerRef.current) {
      fallbackReadyTimerRef.current = setTimeout(setReady, FALLBACK_READY_MS);
    }
  }, [setReady]);

  return {
    entryList,
    entryListLoading,
    entryListError,
    searchQuery,
    setSearchQuery,
    sheetVisible,
    setSheetVisible,
    selected,
    webViewSource,
    webViewLoading,
    webViewError,
    webViewKey,
    filteredList,
    overlayOpacity,
    overlayBlocksTouches,
    loadEntryList,
    loadEmbed,
    onSelectEntry,
    onShouldStartLoadWithRequest,
    handleWebViewMessage,
    onWebViewLoadEnd,
    triggerLabel,
    initialListLoading,
    showListError,
    showPlaceholder,
  };
}
