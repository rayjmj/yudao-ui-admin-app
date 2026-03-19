import { useNetworkState } from '@/src/hooks/useNetworkState';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type OfflineBannerProps = {
  /**
   * - inline: 占位式（放在 Header 下方，类似微信）
   * - overlay: 悬浮在屏幕顶端（会使用 SafeArea top）
   */
  mode?: 'inline' | 'overlay';
};

export function OfflineBanner({ mode = 'inline' }: OfflineBannerProps) {
  const { isOnline } = useNetworkState();
  const insets = useSafeAreaInsets();
  if (isOnline) return null;

  if (mode === 'overlay') {
    return (
      <View style={[styles.overlayBanner, { paddingTop: insets.top + 6 }]}>
        <Text style={styles.text}>当前无网络连接</Text>
      </View>
    );
  }

  return (
    <View style={styles.inlineBanner}>
      <Text style={styles.text}>当前无网络连接</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  inlineBanner: {
    backgroundColor: '#ff6b6b',
    paddingVertical: 6,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  overlayBanner: {
    backgroundColor: '#ff6b6b',
    paddingBottom: 6,
    paddingHorizontal: 16,
    alignItems: 'center',
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1000,
  },
  text: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '500',
  },
});
