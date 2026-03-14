/**
 * 鸿蒙 WebView 预加载 — 提前加载 livekit-client 脚本，预热缓存
 * 进入通话时 WebView 可命中缓存，减少等待时间
 */
import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { getMeetingCallHtmlPreloadShell } from './meetingCallHtml';

const isHarmony = (Platform.OS as string) === 'harmony';

export function HarmonyWebViewPreloader() {
  const [shouldLoad, setShouldLoad] = useState(false);

  useEffect(() => {
    if (!isHarmony) return;
    const t = setTimeout(() => setShouldLoad(true), 3000);
    return () => clearTimeout(t);
  }, []);

  if (!isHarmony || !shouldLoad) return null;

  return (
    <View style={styles.preload} pointerEvents="none">
      <WebView
        source={{ html: getMeetingCallHtmlPreloadShell() }}
        style={styles.webview}
        javaScriptEnabled
        domStorageEnabled
        scrollEnabled={false}
        originWhitelist={['*']}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  preload: {
    position: 'absolute',
    left: -9999,
    top: 0,
    width: 1,
    height: 1,
    opacity: 0,
    zIndex: -1,
  },
  webview: {
    width: 1,
    height: 1,
  },
});
