/**
 * 协议展示页 — 支持任意 type，由 Web 协议管理维护
 * 软件许可及服务协议、隐私政策、联系人权限、个人信息与权限、个人信息收集清单、第三方信息共享清单等
 */
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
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
import { getAgreementByType, type AgreementVO } from '@/src/services/system/agreement';
import { getAgreementCache, setAgreementCache } from '@/src/utils/agreementCache';

const AGREEMENT_TYPE_KEYS: Record<string, string> = {
  privacy_policy: 'agreement.privacy_policy',
  software_agreement: 'agreement.software_agreement',
  privacy_contacts: 'settings.contactsPermission',
  privacy_info: 'settings.privacyInfo',
  privacy_collection: 'settings.privacyCollection',
  privacy_third_party: 'settings.privacyThirdParty',
};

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

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildFullPageHtml(title: string, content: string, emptyHint: string): string {
  const bodyContent = content?.trim() ? content : '<p class="empty-hint">' + escapeHtml(emptyHint) + '</p>';
  return PAGE_HTML_HEAD + '<div class="title">' + escapeHtml(title) + '</div>' + '<div class="body">' + bodyContent + '</div>' + PAGE_HTML_TAIL;
}

export default function AgreementScreen() {
  const { t } = useTranslation();
  const { type } = useAppLocalSearchParams<{ type?: string }>();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const [detail, setDetail] = useState<AgreementVO | null>(() =>
    getAgreementCache(typeof type === 'string' ? type.trim() : undefined),
  );
  const [loading, setLoading] = useState(!detail);
  const [webViewError, setWebViewError] = useState(false);

  const agreementType = type && type.trim() ? type.trim() : 'software_agreement';
  const titleKey = AGREEMENT_TYPE_KEYS[agreementType];
  const title = titleKey ? t(titleKey) : agreementType;

  useEffect(() => {
    setWebViewError(false);
    (async () => {
      try {
        // 若已有缓存则直接使用；无缓存时再请求接口
        const cached = getAgreementCache(agreementType);
        if (cached) {
          setDetail(cached);
          setLoading(false);
          return;
        }
        const data = await getAgreementByType(agreementType);
        setDetail(data);
        setAgreementCache(agreementType, data);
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
          <Text style={styles.emptyText}>{t('agreement.loadFailed')}</Text>
        </View>
      </View>
    );
  }

  const contentStr = typeof detail.content === 'string' ? detail.content : '';
  const contentLen = contentStr.length;
  const html = buildFullPageHtml(detail.title ?? title, contentStr, t('agreement.emptyContent'));

  // 统一使用 html 源，避免 iOS 上 data URI + injectJavaScript 大内容导致崩溃（与公告详情一致）
  const apiBase = config.API_BASE_URL.replace(/\/admin-api\/?$/, '') + '/';
  const webViewSource = { html, baseUrl: apiBase };

  const handleLoadEnd = () => { /* 加载完成 */ };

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

  const showOpenSettings = agreementType === 'privacy_contacts';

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
      {contentLen === 0 || webViewError ? (
        <View style={styles.fallback}>
          <Text style={styles.fallbackTitle}>{detail.title ?? title}</Text>
          <Text style={styles.fallbackHint}>
            {webViewError ? t('agreement.contentLoadFailed') : t('agreement.emptyContent')}
          </Text>
          {webViewError && contentLen > 0 ? (
            <ScrollView style={styles.fallbackScroll}>
              <Text style={styles.fallbackBody}>{contentStr}</Text>
            </ScrollView>
          ) : null}
        </View>
      ) : (
        <WebView
          key={`agreement-${agreementType}-${detail.id}`}
          source={webViewSource}
          originWhitelist={['*', 'data:']}
          style={styles.webView}
          scrollEnabled
          mixedContentMode="compatibility"
          onLoadEnd={handleLoadEnd}
          onError={() => setWebViewError(true)}
          onShouldStartLoadWithRequest={handleShouldStartLoadWithRequest}
        />
      )}
      {showOpenSettings && (
        <View style={[styles.openSettingsBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <Pressable
            style={({ pressed }) => [styles.openSettingsBtn, pressed && styles.openSettingsBtnPressed]}
            onPress={() => Linking.openSettings()}
          >
            <Text style={styles.openSettingsBtnText}>{t('agreement.openSettings')}</Text>
          </Pressable>
        </View>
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
  fallbackScroll: { flex: 1, marginTop: 12 },
  fallbackBody: { fontSize: 16, lineHeight: 24, color: '#333' },
  openSettingsBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingBottom: 24,
    backgroundColor: '#fff',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#eee',
  },
  openSettingsBtn: {
    flex: 1,
    height: 44,
    backgroundColor: Theme.primary,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  openSettingsBtnPressed: { opacity: 0.9 },
  openSettingsBtnText: { fontSize: 16, fontWeight: '600', color: '#fff' },
});
