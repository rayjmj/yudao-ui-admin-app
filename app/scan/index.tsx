/**
 * 扫一扫 — 使用 expo-camera 扫描二维码
 * 支持：1) Web 扫码登录二维码 yudaouiadminapp://scan-login?ticketId=xxx
 *       2) 普通 http(s) URL 打开浏览器
 *       3) 其他内容展示
 */
import React, { useState, useCallback, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Pressable, Alert, Linking, ActivityIndicator, Dimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Theme, rpx } from '@/constants/theme';
import { post } from '@/src/services/api';
import { getToken } from '@/src/store/auth';

const SCAN_LOGIN_PREFIX = 'yudaouiadminapp://scan-login';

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
  const { t } = useTranslation();
  const router = useAppRouter();
  const [scanned, setScanned] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const hasRequestedRef = useRef(false);
  const [isRequesting, setIsRequesting] = useState(false);

  // 初次进入时直接弹系统相机授权弹窗，不先显示自定义授权页
  useEffect(() => {
    if (!permission || permission.granted || hasRequestedRef.current) return;
    if (permission.canAskAgain) {
      hasRequestedRef.current = true;
      setIsRequesting(true);
      requestPermission().finally(() => setIsRequesting(false));
    }
  }, [permission, requestPermission]);

  const handleBarCodeScanned = useCallback(
    async ({ type, data }: { type: string; data: string }) => {
      if (scanned || confirming) return;
      setScanned(true);

      const ticketId = parseScanLoginTicketId(data);
      if (ticketId) {
        // Web 扫码登录：需已登录，调用 confirm 接口
        const token = getToken();
        if (!token) {
          Alert.alert(t('scan.tip'), t('scan.loginFirst'), [{ text: t('common.confirm'), onPress: () => router.back() }]);
          return;
        }
        setConfirming(true);
        try {
          await post(`/system/auth/scan-login/confirm?ticketId=${encodeURIComponent(ticketId)}`);
          Alert.alert(t('scan.loginSuccess'), t('scan.pcLoggedIn'), [{ text: t('common.confirm'), onPress: () => router.back() }]);
        } catch (e) {
          const msg = e instanceof Error ? e.message : t('scan.confirmFailed');
          Alert.alert(t('scan.confirmFailed'), msg, [{ text: t('common.confirm'), onPress: () => setScanned(false) }]);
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
        Alert.alert(t('scan.scanResult'), data, [{ text: t('common.confirm'), onPress: () => router.back() }]);
      }
    },
    [scanned, confirming, router, t]
  );

  if (!permission) {
    return (
      <View style={styles.centered}>
        <Text style={styles.text}>{t('scan.requestingPermission')}</Text>
      </View>
    );
  }

  if (!permission.granted) {
    const openSettings = () => Linking.openSettings();
    return (
      <View style={styles.centered}>
        <Text style={styles.text}>
          {isRequesting ? t('scan.requestingPermission') : t('scan.needPermission')}
        </Text>
        {!isRequesting && (
          <Pressable
            style={styles.btn}
            onPress={permission.canAskAgain ? requestPermission : openSettings}
          >
            <Text style={styles.btnText}>{permission.canAskAgain ? t('scan.grant') : t('scan.openSettings')}</Text>
          </Pressable>
        )}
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
      {/* 四边半透明遮罩 + 取景框，模拟器白屏时也能看清边框 */}
      <View style={styles.mask} pointerEvents="none">
        <View style={styles.overlayTop} />
        <View style={styles.overlayBottom} />
        <View style={styles.overlayLeft} />
        <View style={styles.overlayRight} />
        <View style={styles.scanFrame} />
      </View>
      {confirming && (
        <View style={styles.confirmOverlay}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={styles.confirmText}>{t('scan.confirmingLogin')}</Text>
        </View>
      )}
      {scanned && !confirming && (
        <Pressable style={styles.rescanBtn} onPress={() => setScanned(false)}>
          <Text style={styles.btnText}>{t('scan.rescan')}</Text>
        </Pressable>
      )}
    </View>
  );
}

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
const FRAME_SIZE = rpx(400);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#000' },
  text: { fontSize: 16, color: '#fff', marginBottom: 16 },
  btn: { backgroundColor: Theme.primaryBlue, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 8 },
  btnText: { color: '#fff', fontSize: 16 },
  mask: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  overlayTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: (SCREEN_H - FRAME_SIZE) / 2,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  overlayBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: (SCREEN_H - FRAME_SIZE) / 2,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  overlayLeft: {
    position: 'absolute',
    top: (SCREEN_H - FRAME_SIZE) / 2,
    left: 0,
    width: (SCREEN_W - FRAME_SIZE) / 2,
    height: FRAME_SIZE,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  overlayRight: {
    position: 'absolute',
    top: (SCREEN_H - FRAME_SIZE) / 2,
    right: 0,
    width: (SCREEN_W - FRAME_SIZE) / 2,
    height: FRAME_SIZE,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  scanFrame: {
    width: FRAME_SIZE,
    height: FRAME_SIZE,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.9)',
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
