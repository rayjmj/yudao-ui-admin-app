/**
 * 扫一扫 — 使用 expo-camera 扫描二维码
 * 支持：1) Web 扫码登录二维码 yudaoapp://scan-login?ticketId=xxx
 *       2) 普通 http(s) URL 打开浏览器
 *       3) 其他内容展示
 */
import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, Alert, Linking, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Theme, rpx } from '@/constants/theme';
import { post } from '@/src/services/api';
import { getToken } from '@/src/store/auth';

const SCAN_LOGIN_PREFIX = 'yudaoapp://scan-login';

function parseScanLoginTicketId(data: string): string | null {
  if (!data.startsWith(SCAN_LOGIN_PREFIX)) return null;
  try {
    const url = new URL(data);
    return url.searchParams.get('ticketId');
  } catch {
    return null;
  }
}

export default function ScanScreen() {
  const router = useRouter();
  const [scanned, setScanned] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();

  const handleBarCodeScanned = useCallback(
    async ({ type, data }: { type: string; data: string }) => {
      if (scanned || confirming) return;
      setScanned(true);

      const ticketId = parseScanLoginTicketId(data);
      if (ticketId) {
        // Web 扫码登录：需已登录，调用 confirm 接口
        const token = getToken();
        if (!token) {
          Alert.alert('提示', '请先登录后再扫码登录电脑端', [{ text: '确定', onPress: () => router.back() }]);
          return;
        }
        setConfirming(true);
        try {
          await post(`/system/auth/scan-login/confirm?ticketId=${encodeURIComponent(ticketId)}`);
          Alert.alert('登录成功', '电脑端已登录成功', [{ text: '确定', onPress: () => router.back() }]);
        } catch (e) {
          const msg = e instanceof Error ? e.message : '确认失败';
          Alert.alert('确认失败', msg, [{ text: '确定', onPress: () => setScanned(false) }]);
        } finally {
          setConfirming(false);
        }
        return;
      }

      // 普通 http(s) URL 直接打开
      if (data.startsWith('http://') || data.startsWith('https://')) {
        Linking.canOpenURL(data).then((ok) => {
          if (ok) Linking.openURL(data);
          router.back();
        });
      } else {
        Alert.alert('扫码结果', data, [{ text: '确定', onPress: () => router.back() }]);
      }
    },
    [scanned, confirming, router]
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
      {confirming && (
        <View style={styles.confirmOverlay}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={styles.confirmText}>确认登录中...</Text>
        </View>
      )}
      {scanned && !confirming && (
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
  confirmOverlay: {
    position: 'absolute',
    bottom: 48,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  confirmText: { color: '#fff', fontSize: 14, marginTop: 8, textShadowColor: 'rgba(0,0,0,0.5)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
});
