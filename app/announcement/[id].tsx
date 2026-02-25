/**
 * 公告详情 — 整页 WebView 渲染（标题 + 日期 + 富文本），避免 iOS 内容不显示
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Pressable,
  Platform,
  Linking,
} from 'react-native';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { Theme } from '@/constants/theme';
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
    .body video { max-width: 100% !important; height: auto !important; display: block; }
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

/** 整页 HTML：标题 + 日期 + 正文（正文用字符串拼接，避免模板转义破坏 HTML） */
function buildFullPageHtml(title: string, dateStr: string, content: string): string {
  const bodyContent = (content && content.trim()) ? content : '<p class="empty-hint">暂无正文</p>';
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

export default function AnnouncementDetailScreen() {
  const { id } = useAppLocalSearchParams<{ id: string }>();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const [detail, setDetail] = useState<AnnouncementVO | null>(null);
  const [loading, setLoading] = useState(true);
  /** 有正文时：仅当 WebView 内容注入/加载完成后再隐藏 loading，避免空白闪一下 */
  const [contentRendered, setContentRendered] = useState(false);
  const webViewRef = useRef<WebView>(null);

  useEffect(() => {
    if (!id) return;
    setContentRendered(false);
    (async () => {
      try {
        const data = await getAnnouncement(Number(id));
        setDetail(data);
      } catch {
        setDetail(null);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  if (loading) {
    return (
      <View style={styles.page}>
        <View style={[styles.safeTop, { height: insets.top }]} />
        <View style={styles.header}>
          <Pressable style={styles.headerBack} onPress={() => router?.back()} hitSlop={12}>
            <Text style={styles.headerBackIcon}>{'‹'}</Text>
          </Pressable>
          <Text style={styles.headerTitle}>公告详情</Text>
          <View style={styles.headerRight} />
        </View>
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={Theme.primary} />
          <Text style={styles.loadingText}>加载中...</Text>
        </View>
      </View>
    );
  }

  if (!detail) {
    return (
      <View style={styles.page}>
        <View style={[styles.safeTop, { height: insets.top }]} />
        <View style={styles.header}>
          <Pressable style={styles.headerBack} onPress={() => router.back()} hitSlop={12}>
            <Text style={styles.headerBackIcon}>{'‹'}</Text>
          </Pressable>
          <Text style={styles.headerTitle}>公告详情</Text>
          <View style={styles.headerRight} />
        </View>
        <View style={styles.centeredContent}>
          <Text style={styles.emptyText}>公告不存在或已删除</Text>
        </View>
      </View>
    );
  }

  const contentStr = typeof detail.content === 'string' ? detail.content : '';
  const contentLen = contentStr.length;

  const html = buildFullPageHtml(
    detail.title ?? '',
    formatDate(detail.createTime),
    contentStr
  );

  // iOS：空白页 onLoadEnd 后再注入 document.write，确保在文档就绪后写入，避免白屏
  const BLANK_HTML = '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body></body></html>';
  const webViewSource =
    Platform.OS === 'ios'
      ? { uri: 'data:text/html;charset=utf-8,' + encodeURIComponent(BLANK_HTML) }
      : { html };

  const handleLoadEnd = () => {
    if (contentLen === 0) {
      setContentRendered(true);
      return;
    }
    if (Platform.OS === 'ios') {
      const script = `(function(){document.open();document.write(${JSON.stringify(html)});document.close();})();`;
      setTimeout(() => {
        webViewRef.current?.injectJavaScript(script);
        setTimeout(() => setContentRendered(true), 80);
      }, 50);
      return;
    }
    setContentRendered(true);
  };

  const handleShouldStartLoadWithRequest = (request: { nativeEvent?: { url: string; navigationType?: string }; url?: string; navigationType?: string }) => {
    const nav = request.nativeEvent ?? request;
    const { url, navigationType } = nav;
    if (!url || url.startsWith('data:') || url.startsWith('about:')) return true;
    const isClick = Platform.OS === 'ios' ? navigationType === 'click' : true;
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
        <Pressable style={styles.headerBack} onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.headerBackIcon}>{'‹'}</Text>
        </Pressable>
        <Text style={styles.headerTitle}>公告详情</Text>
        <View style={styles.headerRight} />
      </View>
      {contentLen === 0 ? (
        <View style={styles.fallback}>
          <Text style={styles.fallbackTitle}>{detail.title ?? ''}</Text>
          <Text style={styles.fallbackMeta}>{formatDate(detail.createTime)}</Text>
          <Text style={styles.fallbackHint}>API 未返回正文（content 为空），请检查后端 /hr/announcement/get 与权限</Text>
        </View>
      ) : (
        <>
          <WebView
            ref={webViewRef}
            key={`announcement-${id}-${detail.id}`}
            source={webViewSource}
            originWhitelist={['*', 'data:']}
            style={styles.webView}
            scrollEnabled={true}
            mixedContentMode="compatibility"
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            bounces={true}
            onLoadEnd={handleLoadEnd}
            onShouldStartLoadWithRequest={handleShouldStartLoadWithRequest}
          />
          {!contentRendered && (
            <View style={styles.loadingOverlay} pointerEvents="none">
              <ActivityIndicator size="large" color={Theme.primary} />
              <Text style={styles.loadingText}>加载中...</Text>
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
