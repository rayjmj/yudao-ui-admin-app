/**
 * 公告详情 — 整页 WebView 渲染（标题 + 日期 + 富文本），避免 iOS 内容不显示
 */
import React from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { Theme } from '@/constants/theme';
import { getAnnouncement } from '@/src/services/hr/announcement';
import { WebviewDetailHeader } from '@/src/components/webviewDetail/WebviewDetailHeader';
import { INJECT_VIDEO_FIX, INJECT_VIDEO_UNMUTE } from '@/src/features/webviewDetail/webviewDetailConstants';
import { webviewDetailStyles as styles } from '@/src/features/webviewDetail/webviewDetailStyles';
import { useWebviewDetail } from '@/src/hooks/webviewDetail/useWebviewDetail';

export default function AnnouncementDetailScreen() {
  const { t } = useTranslation();
  const rawId = useAppLocalSearchParams<{ id?: string | string[] }>().id;
  const id = typeof rawId === 'string' ? rawId : Array.isArray(rawId) ? rawId[0] : undefined;
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const {
    detail,
    loading,
    contentRendered,
    contentLen,
    webViewSource,
    handleLoadEnd,
    handleShouldStartLoadWithRequest,
    formatDate,
  } = useWebviewDetail(id, getAnnouncement, 'announcement.noContent', t);

  if (loading) {
    return (
      <View style={styles.page}>
        <View style={[styles.safeTop, { height: insets.top }]} />
        <WebviewDetailHeader title={t('announcement.detailTitle')} onBack={() => router?.back?.()} />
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
        <WebviewDetailHeader title={t('announcement.detailTitle')} onBack={() => router?.back?.()} />
        <View style={styles.centeredContent}>
          <Text style={styles.emptyText}>{t('announcement.empty')}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <View style={[styles.safeTop, { height: insets.top }]} />
      <WebviewDetailHeader title={t('announcement.detailTitle')} onBack={() => router?.back?.()} />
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
