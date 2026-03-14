/**
 * BI 主内容区：加载、错误、占位、WebView
 */
import React from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  Text,
  View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { Theme } from '@/constants/theme';
import { biStyles } from '@/src/features/bi/biStyles';

export interface BiContentAreaProps {
  initialListLoading: boolean;
  webViewLoading: boolean;
  webViewSource: { html: string; baseUrl?: string } | { uri: string } | null;
  webViewError: string | null;
  showListError: boolean;
  entryListError: string | null;
  showPlaceholder: boolean;
  overlayBlocksTouches: boolean;
  overlayOpacity: Animated.Value;
  webViewKey: number;
  selected: { dvId: string } | null;
  onRetryEmbed: () => void;
  onRetryList: () => void;
  onShouldStartLoadWithRequest: (req: { url: string }) => boolean;
  onMessage: (e: { nativeEvent: { data?: string } }) => void;
  onLoadEnd: () => void;
  t: (key: string) => string;
}

export function BiContentArea({
  initialListLoading,
  webViewLoading,
  webViewSource,
  webViewError,
  showListError,
  entryListError,
  showPlaceholder,
  overlayBlocksTouches,
  overlayOpacity,
  webViewKey,
  selected,
  onRetryEmbed,
  onRetryList,
  onShouldStartLoadWithRequest,
  onMessage,
  onLoadEnd,
  t,
}: BiContentAreaProps) {
  const showLoading = (initialListLoading || webViewLoading) || webViewSource;

  return (
    <View style={biStyles.content}>
      {showLoading && (
        <Animated.View
          pointerEvents={overlayBlocksTouches ? 'auto' : 'none'}
          style={[
            biStyles.center,
            biStyles.loadingOverlay,
            webViewSource && { opacity: overlayOpacity },
          ]}
        >
          <ActivityIndicator size="large" color={Theme.primary} />
          <Text style={biStyles.hint}>{t('bi.loading')}</Text>
        </Animated.View>
      )}
      {webViewError && (
        <View style={biStyles.center}>
          <Text style={biStyles.errorTitle}>{t('bi.loadFailed')}</Text>
          <Text style={biStyles.errorSub}>{webViewError}</Text>
          <Pressable style={biStyles.retryBtn} onPress={() => selected && onRetryEmbed()}>
            <Text style={biStyles.retryText}>{t('bi.retry')}</Text>
          </Pressable>
        </View>
      )}
      {showListError && (
        <View style={biStyles.center}>
          <Text style={biStyles.errorSub}>{entryListError}</Text>
          <Pressable style={biStyles.retryBtn} onPress={onRetryList}>
            <Text style={biStyles.retryText}>{t('bi.retry')}</Text>
          </Pressable>
        </View>
      )}
      {showPlaceholder && (
        <View style={biStyles.center}>
          <Text style={biStyles.placeholderText}>{t('bi.selectAbove')}</Text>
        </View>
      )}
      {webViewSource && !webViewError && (
        <View style={biStyles.webviewWrap}>
          <WebView
            key={`bi-webview-${webViewKey}`}
            source={webViewSource}
            originWhitelist={['*']}
            mixedContentMode="compatibility"
            javaScriptEnabled
            domStorageEnabled
            onLoadEnd={onLoadEnd}
            onShouldStartLoadWithRequest={onShouldStartLoadWithRequest}
            onMessage={onMessage}
            style={biStyles.webview}
          />
        </View>
      )}
    </View>
  );
}
