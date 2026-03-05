/**
 * 云盘上传进度全局 Context
 * 将上传状态提升到导航层之上，离开云盘页后进度条仍可见、上传不中断
 */
import React, { createContext, useContext, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme, rpx } from '@/constants/theme';

export type CloudUploadProgress = {
  done: number;
  total: number;
  pct: number;
};

type CloudUploadContextValue = {
  progress: CloudUploadProgress | null;
  setProgress: (p: CloudUploadProgress | null) => void;
};

const CloudUploadContext = createContext<CloudUploadContextValue | null>(null);

export function useCloudUpload() {
  const ctx = useContext(CloudUploadContext);
  if (!ctx) return null;
  return ctx;
}

export function CloudUploadProvider({ children }: { children: React.ReactNode }) {
  const [progress, setProgress] = useState<CloudUploadProgress | null>(null);
  const insets = useSafeAreaInsets();
  const memoValue = React.useMemo(() => ({ progress, setProgress }), [progress]);

  return (
    <CloudUploadContext.Provider value={memoValue}>
      {children}
      {progress != null && (
        <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <View style={styles.row}>
            <ActivityIndicator size="small" color="#1890ff" style={styles.spinner} />
            <Text style={styles.text}>
              {progress.total > 1
                ? `上传中 ${progress.done}/${progress.total} (${progress.pct}%)`
                : `上传中 ${progress.pct}%`}
            </Text>
          </View>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${progress.pct}%` }]} />
          </View>
        </View>
      )}
    </CloudUploadContext.Provider>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255,255,255,0.98)',
    paddingHorizontal: rpx(24),
    paddingTop: rpx(16),
    borderTopWidth: 1,
    borderTopColor: Theme.border,
    zIndex: 9999,
  },
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: rpx(12) },
  spinner: { marginRight: rpx(12) },
  text: { fontSize: rpx(26), color: Theme.textPrimary },
  track: {
    height: rpx(6),
    backgroundColor: Theme.bgPage,
    borderRadius: rpx(3),
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: '#1890ff',
    borderRadius: rpx(3),
  },
});
