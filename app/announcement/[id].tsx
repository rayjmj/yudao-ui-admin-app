/**
 * 公告详情 — 整页 WebView 渲染（标题 + 日期 + 富文本），避免 iOS 内容不显示
 */
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Pressable,
  Platform,
  Linking,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { Theme } from '@/constants/theme';
import { config } from '@/src/config';
import { getAnnouncement, type AnnouncementVO } from '@/src/services/hr/announcement';

/** 后端 createTime 常为 UTC 或带时区的 ISO，需转为本地时间显示 */
function formatDate(s?: string | number): string {
  if (s == null || s === '') return '';
  let date: Date;
  if (typeof s === 'number') {
    date = new Date(s);
  } else {
    const str = String(s).trim();
    if (!str) return '';
    if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(str) && !/Z$|[+-]\d{2}:?\d{2}$/.test(str)) {
      date = new Date(str.replace(' ', 'T') + 'Z');
    } else {
      date = new Date(str);
    }
  }
  if (Number.isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const hh = date.getHours();
  const mm = date.getMinutes();
  return y + '-' + (m < 10 ? '0' + m : m) + '-' + (d < 10 ? '0' + d : d) + ' ' + (hh < 10 ? '0' + hh : hh) + ':' + (mm < 10 ? '0' + mm : mm);
}

const PAGE_HTML_HEAD = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <style>
    * { box-sizing: border-box; }
    body { font-size: 16px; line-height: 1.6; color: #333; margin: 0; padding: 12px 0; word-wrap: break-word; background: #fff; }
    .title { font-size: 22px; font-weight: 600; color: #191919; margin-bottom: 8px; padding: 0 12px; }
    .meta { font-size: 14px; color: #888; margin-bottom: 16px; padding: 0 12px; }
    .body { background: #fff; padding: 0 12px; }
    .body img { max-width: 100% !important; height: auto !important; display: block; }
    .body video { max-width: 100% !important; height: auto !important; display: block; min-height: 120px; }
    .body p { margin: 0.5em 0; }
    .body h1, .body h2, .body h3 { margin: 0.8em 0 0.4em; font-weight: 600; }
    .body h1 { font-size: 1.25em; }
    .body h2 { font-size: 1.1em; }
    .body h3 { font-size: 1em; }
    .body ul, .body ol { margin: 0.5em 0; padding-left: 1.5em; }
    .body li { margin: 0.25em 0; }
    .body blockquote { margin: 0.5em 0; padding: 0.5em 1em; border-left: 4px solid #ddd; background: #f8f8f8; color: #555; }
    .body a { color: #409eff; text-decoration: none; }
    .body table { border-collapse: collapse; width: 100% !important; margin: 0.5em 0; font-size: 14px; }
    .body table td, .body table th { border: 1px solid #ddd; padding: 8px 10px; text-align: left; }
    .body table th { background: #f5f5f5; font-weight: 600; }
    .body hr { border: none; border-top: 1px solid #eee; margin: 1em 0; }
    .body pre, .body code { background: #f5f5f5; padding: 2px 6px; border-radius: 4px; font-size: 14px; }
    .body pre { padding: 10px; overflow-x: auto; }
    .empty-hint { color: #999; }
  </style>
</head>
<body>
`;

const PAGE_HTML_TAIL = `
</body>
</html>
`;

/** 鸿蒙端：移除视频 muted 以恢复声音（富文本编辑器常为 autoplay 添加 muted） */
const INJECT_VIDEO_UNMUTE = `
(function(){
  function fix(){
    var vids = document.querySelectorAll('video');
    vids.forEach(function(v){ v.removeAttribute('muted'); });
  }
  function run(){ fix(); setTimeout(fix,200); setTimeout(fix,600); }
  if(document.readyState==='loading'){ document.addEventListener('DOMContentLoaded',run); }else{run();}
})();
true;
`;

/** iOS WebView 视频需 playsinline + controls；阻止链接跳转，在页内尝试播放 */
const INJECT_VIDEO_FIX = `
(function(){
  function fix(){
    var vids = document.querySelectorAll('video');
    vids.forEach(function(v){
      v.removeAttribute('muted');
      v.setAttribute('playsinline','');
      v.setAttribute('webkit-playsinline','');
      v.setAttribute('x5-playsinline','');
      v.setAttribute('controls','');
      v.setAttribute('preload','auto');
      v.style.pointerEvents='auto';
      v.style.cursor='pointer';
    });
  }
  function run(){
    fix();
    setTimeout(fix,200);
    setTimeout(fix,600);
  }
  if(document.readyState==='loading'){
    document.addEventListener('DOMContentLoaded',run);
  }else{run();}
  document.body.addEventListener('click',function(e){
    var t=e.target;
    var v=t.closest('video');
    if(!v){var w=t.closest('[class*="video"]');v=w?w.querySelector('video'):null;}
    if(v){
      e.preventDefault();
      e.stopPropagation();
      if(v.play){try{v.play();}catch(x){}}
    }
  },true);
})();
true;
`;

/** 整页 HTML：标题 + 日期 + 正文（正文用字符串拼接，避免模板转义破坏 HTML） */
function buildFullPageHtml(title: string, dateStr: string, content: string, emptyHint: string): string {
  const bodyContent = (content && content.trim()) ? content : '<p class="empty-hint">' + escapeHtml(emptyHint) + '</p>';
  return (
    PAGE_HTML_HEAD +
    '<div class="title">' + escapeHtml(title) + '</div>' +
    '<div class="meta">' + escapeHtml(dateStr) + '</div>' +
    '<div class="body">' + bodyContent + '</div>' +
    PAGE_HTML_TAIL
  );
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeId(raw: string | string[] | undefined): string | undefined {
  if (raw == null) return undefined;
  return typeof raw === 'string' ? raw : Array.isArray(raw) ? raw[0] : undefined;
}

export default function AnnouncementDetailScreen() {
  const { t } = useTranslation();
  const rawId = useAppLocalSearchParams<{ id?: string | string[] }>().id;
  const id = normalizeId(rawId);
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const [detail, setDetail] = useState<AnnouncementVO | null>(null);
  const [loading, setLoading] = useState(true);
  /** 有正文时：仅当 WebView 内容注入/加载完成后再隐藏 loading，避免空白闪一下 */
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
        const data = await getAnnouncement(numId);
        if (!cancelled) setDetail(data);
      } catch {
        if (!cancelled) setDetail(null);
      } finally {
        clearTimeout(timeout);
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; clearTimeout(timeout); };
  }, [id]);

  // 鸿蒙 WebView 使用 html 源时 onLoadEnd 可能不触发，2.5 秒后强制隐藏加载层（必须在所有 return 之前调用）
  useEffect(() => {
    if (contentLen === 0) return;
    const t = setTimeout(() => setContentRendered(true), 2500);
    return () => clearTimeout(t);
  }, [contentLen]);

  if (loading) {
    return (
      <View style={styles.page}>
        <View style={[styles.safeTop, { height: insets.top }]} />
        <View style={styles.header}>
          <Pressable style={styles.headerBack} onPress={() => router?.back()} hitSlop={12}>
            <Text style={styles.headerBackIcon}>{'‹'}</Text>
          </Pressable>
          <Text style={styles.headerTitle}>{t('announcement.detailTitle')}</Text>
          <View style={styles.headerRight} />
        </View>
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={Theme.primary} />
          <Text style={styles.loadingText}>{t('announcement.loading')}</Text>
        </View>
      </View>
    );
  }

  if (!detail) {
    return (
      <View style={styles.page}>
        <View style={[styles.safeTop, { height: insets.top }]} />
        <View style={styles.header}>
          <Pressable style={styles.headerBack} onPress={() => router?.back?.()} hitSlop={12}>
            <Text style={styles.headerBackIcon}>{'‹'}</Text>
          </Pressable>
          <Text style={styles.headerTitle}>{t('announcement.detailTitle')}</Text>
          <View style={styles.headerRight} />
        </View>
        <View style={styles.centeredContent}>
          <Text style={styles.emptyText}>{t('announcement.empty')}</Text>
        </View>
      </View>
    );
  }

  const contentStr = typeof detail.content === 'string' ? detail.content : '';

  const html = buildFullPageHtml(
    detail.title ?? '',
    formatDate(detail.createTime),
    contentStr,
    t('announcement.noContent')
  );

  // 统一使用 html 源，避免 iOS 上 data URI + injectJavaScript 大内容导致崩溃；鸿蒙/安卓沿用原逻辑
  const apiBase = config.API_BASE_URL.replace(/\/admin-api\/?$/, '') + '/';
  const webViewSource = { html, baseUrl: apiBase };

  const handleLoadEnd = () => setContentRendered(true);

  const handleShouldStartLoadWithRequest = (request: { nativeEvent?: { url: string; navigationType?: string }; url?: string; navigationType?: string }) => {
    const nav = request.nativeEvent ?? request;
    const { url, navigationType } = nav;
    if (!url || url.startsWith('data:') || url.startsWith('about:')) return true;
    const isClick = Platform.OS === 'ios' ? navigationType === 'click' : true;
    // 视频链接在 WebView 内加载，不跳转外部浏览器（iOS 点击视频常被当作链接）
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

  return (
    <View style={styles.page}>
      <View style={[styles.safeTop, { height: insets.top }]} />
      <View style={styles.header}>
        <Pressable style={styles.headerBack} onPress={() => router?.back?.()} hitSlop={12}>
          <Text style={styles.headerBackIcon}>{'‹'}</Text>
        </Pressable>
        <Text style={styles.headerTitle}>{t('announcement.detailTitle')}</Text>
        <View style={styles.headerRight} />
      </View>
      {contentLen === 0 ? (
        <View style={styles.fallback}>
          <Text style={styles.fallbackTitle}>{detail.title ?? ''}</Text>
          <Text style={styles.fallbackMeta}>{formatDate(detail.createTime)}</Text>
          <Text style={styles.fallbackHint}>{t('announcement.noContent')}</Text>
        </View>
      ) : (
        <>
          <WebView
            key={`announcement-${id}-${detail.id}`}
            source={webViewSource}
            originWhitelist={['*', 'data:']}
            style={styles.webView}
            scrollEnabled={true}
            mixedContentMode="compatibility"
            allowsInlineMediaPlayback
            allowsFullscreenVideo={true}
            mediaPlaybackRequiresUserAction={false}
            bounces={true}
            {...(Platform.OS === 'ios' && {
              userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
              injectedJavaScript: INJECT_VIDEO_FIX,
            })}
            {...(((Platform.OS as string) === 'harmony' || Platform.OS === 'android') && { injectedJavaScript: INJECT_VIDEO_UNMUTE })}
            {...((Platform.OS as string) === 'harmony' && { ignoreSilentHardwareSwitch: true })}
            onLoadEnd={handleLoadEnd}
            onShouldStartLoadWithRequest={handleShouldStartLoadWithRequest}
          />
          {!contentRendered && (
            <View style={styles.loadingOverlay} pointerEvents="none">
              <ActivityIndicator size="large" color={Theme.primary} />
              <Text style={styles.loadingText}>{t('announcement.loading')}</Text>
            </View>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Theme.bgPage },
  safeTop: { backgroundColor: '#fff' },
  centeredContent: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingWrap: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { fontSize: 15, color: Theme.textSecondary, marginTop: 12 },
  loadingOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: Theme.bgPage,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: '#eee',
  },
  headerBack: { width: 36, justifyContent: 'center' },
  headerBackIcon: { fontSize: 30, color: '#333', marginTop: -2 },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '600', color: '#333' },
  headerRight: { width: 36 },
  webView: { flex: 1, backgroundColor: 'transparent' },
  emptyText: { fontSize: 16, color: Theme.textPlaceholder },
  fallback: { flex: 1, padding: 16, backgroundColor: '#f5f8fa' },
  fallbackTitle: { fontSize: 20, fontWeight: '600', color: '#191919', marginBottom: 8 },
  fallbackMeta: { fontSize: 14, color: '#888', marginBottom: 16 },
  fallbackHint: { fontSize: 14, color: '#999' },
});
