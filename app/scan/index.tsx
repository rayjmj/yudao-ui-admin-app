/**
 * 扫一扫 — 使用 expo-camera 扫描二维码
 */
import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, Alert, Linking } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Theme, rpx } from '@/constants/theme';

export default function ScanScreen() {
  const router = useRouter();
  const [scanned, setScanned] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();

  const handleBarCodeScanned = useCallback(
    ({ type, data }: { type: string; data: string }) => {
      if (scanned) return;
      setScanned(true);
      // URL 直接打开
      if (data.startsWith('http://') || data.startsWith('https://')) {
        Linking.canOpenURL(data).then((ok) => {
          if (ok) {
            Linking.openURL(data);
          }
          router.back();
        });
      } else {
        Alert.alert('扫码结果', data, [{ text: '确定', onPress: () => router.back() }]);
      }
    },
    [scanned, router]
  );

  if (!permission) {
    return (
      <View style={styles.centered}>
        <Text style={styles.text}>正在请求相机权限...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.centered}>
        <Text style={styles.text}>需要相机权限才能扫一扫</Text>
        <Pressable style={styles.btn} onPress={requestPermission}>
          <Text style={styles.btnText}>授权</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
      />
      <View style={styles.header}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>← 返回</Text>
        </Pressable>
        <Text style={styles.title}>扫一扫</Text>
      </View>
      <View style={styles.mask} pointerEvents="none">
        <View style={styles.scanFrame} />
      </View>
      {scanned && (
        <Pressable style={styles.rescanBtn} onPress={() => setScanned(false)}>
          <Text style={styles.btnText}>再次扫描</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  text: { fontSize: 16, color: Theme.textPrimary, marginBottom: 16 },
  btn: { backgroundColor: Theme.primaryBlue, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 8 },
  btnText: { color: '#fff', fontSize: 16 },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 56,
    paddingHorizontal: 16,
    zIndex: 10,
  },
  backBtn: { padding: 8 },
  backText: { color: '#fff', fontSize: 16, textShadowColor: 'rgba(0,0,0,0.5)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
  title: { flex: 1, color: '#fff', fontSize: 18, fontWeight: '600', textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.5)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
  mask: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanFrame: {
    width: rpx(400),
    height: rpx(400),
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.8)',
    borderRadius: 12,
  },
  rescanBtn: {
    position: 'absolute',
    bottom: 48,
    left: '50%',
    marginLeft: -60,
    backgroundColor: Theme.primaryBlue,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
});
