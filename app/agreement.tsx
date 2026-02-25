/**
 * 协议展示页 — 软件许可及服务协议 / 隐私政策（登录页链接打开）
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
import { getAgreementByType, type AgreementVO } from '@/src/services/system/agreement';

const PAGE_HTML_HEAD = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <style>
    * { box-sizing: border-box; }
    body { font-size: 16px; line-height: 1.6; color: #333; margin: 0; padding: 12px 0; word-wrap: break-word; background: #fff; }
    .title { font-size: 22px; font-weight: 600; color: #191919; margin-bottom: 8px; padding: 0 12px; }
    .body { background: #fff; padding: 0 12px; }
    .body img { max-width: 100% !important; height: auto !important; display: block; }
    .body p { margin: 0.5em 0; }
    .body h1, .body h2, .body h3 { margin: 0.8em 0 0.4em; font-weight: 600; }
    .body h1 { font-size: 1.25em; }
    .body h2 { font-size: 1.1em; }
    .body h3 { font-size: 1em; }
    .body a { color: #409eff; text-decoration: none; }
    .empty-hint { color: #999; }
  </style>
</head>
<body>
`;

const PAGE_HTML_TAIL = `
</body>
</html>
`;

function buildFullPageHtml(title: string, content: string): string {
  const bodyContent = content?.trim() ? content : '<p class="empty-hint">暂无协议内容</p>';
  return PAGE_HTML_HEAD + '<div class="title">' + title + '</div>' + '<div class="body">' + bodyContent + '</div>' + PAGE_HTML_TAIL;
}

export default function AgreementScreen() {
  const { type } = useAppLocalSearchParams<{ type?: string }>();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const [detail, setDetail] = useState<AgreementVO | null>(null);
  const [loading, setLoading] = useState(true);
  const webViewRef = useRef<WebView>(null);

  const agreementType = type === 'privacy_policy' ? 'privacy_policy' : 'software_agreement';
  const title = type === 'privacy_policy' ? '隐私政策' : '软件许可及服务协议';

  useEffect(() => {
    (async () => {
      try {
        const data = await getAgreementByType(agreementType);
        setDetail(data);
      } catch {
        setDetail(null);
      } finally {
        setLoading(false);
      }
    })();
  }, [agreementType]);

  if (loading) {
    return (
      <View style={styles.page}>
        <View style={[styles.safeTop, { height: insets.top }]} />
        <View style={styles.header}>
          <Pressable style={styles.headerBack} onPress={() => router.back()} hitSlop={12}>
            <Text style={styles.headerBackIcon}>{'‹'}</Text>
          </Pressable>
          <Text style={styles.headerTitle}>{title}</Text>
          <View style={styles.headerRight} />
        </View>
        <View style={styles.centeredContent}>
          <ActivityIndicator size="large" color={Theme.primary} />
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
          <Text style={styles.headerTitle}>{title}</Text>
          <View style={styles.headerRight} />
        </View>
        <View style={styles.centeredContent}>
          <Text style={styles.emptyText}>协议不存在或加载失败</Text>
        </View>
      </View>
    );
  }

  const contentStr = typeof detail.content === 'string' ? detail.content : '';
  const contentLen = contentStr.length;
  const html = buildFullPageHtml(detail.title ?? title, contentStr);

  const BLANK_HTML =
    '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body></body></html>';
  const webViewSource =
    Platform.OS === 'ios'
      ? { uri: 'data:text/html;charset=utf-8,' + encodeURIComponent(BLANK_HTML) }
      : { html };

  const handleLoadEnd = () => {
    if (Platform.OS !== 'ios' || contentLen === 0) return;
    const script = `(function(){document.open();document.write(${JSON.stringify(html)});document.close();})();`;
    setTimeout(() => {
      webViewRef.current?.injectJavaScript(script);
    }, 50);
  };

  const handleShouldStartLoadWithRequest = (request: {
    nativeEvent?: { url: string; navigationType?: string };
    url?: string;
    navigationType?: string;
  }) => {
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
        <Text style={styles.headerTitle}>{detail.title ?? title}</Text>
        <View style={styles.headerRight} />
      </View>
      {contentLen === 0 ? (
        <View style={styles.fallback}>
          <Text style={styles.fallbackTitle}>{detail.title ?? title}</Text>
          <Text style={styles.fallbackHint}>暂无协议内容</Text>
        </View>
      ) : (
        <WebView
          ref={webViewRef}
          key={`agreement-${agreementType}-${detail.id}`}
          source={webViewSource}
          originWhitelist={['*', 'data:']}
          style={styles.webView}
          scrollEnabled
          mixedContentMode="compatibility"
          onLoadEnd={handleLoadEnd}
          onShouldStartLoadWithRequest={handleShouldStartLoadWithRequest}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Theme.bgPage },
  safeTop: { backgroundColor: '#fff' },
  centeredContent: { flex: 1, justifyContent: 'center', alignItems: 'center' },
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
  fallbackHint: { fontSize: 14, color: '#999' },
});
