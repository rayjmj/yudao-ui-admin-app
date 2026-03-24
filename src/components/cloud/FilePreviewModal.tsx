/**
 * 文件预览弹窗
 *
 * 两种预览模式：
 * 1. 图片 → expo-image 全屏预览（ScrollView 原生缩放，清晰无损）
 * 2. 文档 → 后端 kkFileView 转换 → WebView 展示（支持 Office/PDF/代码/音视频等几十种格式）
 */
import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  Modal,
  Pressable,
  ActivityIndicator,
  Platform,
  Image as RNImage,
  ScrollView,
  StyleSheet,
  Dimensions,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { WebView } from 'react-native-webview';
import { IconFA } from '@/src/platform/IconFA';
import { getCloudFilePreviewUrl, getCloudFileSignedUrl } from '@/src/services/cloud/file';
import { Theme, rpx } from '@/constants/theme';
import { getPreviewType, getFileIcon } from '@/src/features/cloud/cloudUtils';
import { formatFileSize } from '@/src/services/cloud/constants';
import type { CloudFileVO } from '@/src/services/cloud/types';

/* ---------- expo-image（仅 iOS / Android） ---------- */
let ExpoImage: React.ComponentType<{
  source: { uri: string; headers?: Record<string, string> } | number;
  style?: any;
  contentFit?: string;
  cachePolicy?: string;
  onLoadStart?: () => void;
  onLoad?: () => void;
  onError?: (e: any) => void;
  [key: string]: unknown;
}> | null = null;

if (Platform.OS === 'ios' || Platform.OS === 'android') {
  try {
    const mod = require('expo-image');
    ExpoImage = mod.Image;
  } catch {
    // fallback
  }
}

/* ---------- Props ---------- */
type FilePreviewModalProps = {
  visible: boolean;
  file: CloudFileVO | null;
  onClose: () => void;
};

/* ================================================================
 * 图片预览 — ScrollView 原生缩放（清晰无损）
 * 长图以屏幕宽度渲染、纵向可滚动，避免缩成一条看不清
 * ================================================================ */
const MAX_SCALE = 5;

function ImagePreview({
  fileId,
  onToggleChrome,
}: {
  fileId: number;
  onToggleChrome: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageDims, setImageDims] = useState<{ w: number; h: number } | null>(null);
  const { t } = useTranslation();

  // 单击检测（排除双指缩放和拖拽）
  const touchRef = useRef({ maxCount: 0, startX: 0, startY: 0, startTime: 0 });

  // 获取预签名 URL
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    setImageUrl(null);
    setImageDims(null);

    getCloudFileSignedUrl(fileId)
      .then((url) => {
        if (cancelled) return;
        if (url) {
          setImageUrl(url);
          // 获取图片真实尺寸，用于计算显示比例
          RNImage.getSize(
            url,
            (w, h) => { if (!cancelled) setImageDims({ w, h }); },
            () => { /* fallback: 使用默认比例 */ },
          );
        } else {
          setLoading(false);
          setError(true);
        }
      })
      .catch(() => {
        if (!cancelled) { setLoading(false); setError(true); }
      });
    return () => { cancelled = true; };
  }, [fileId]);

  const handleRetry = useCallback(() => {
    setLoading(true);
    setError(false);
    setImageUrl(null);
    setImageDims(null);
    getCloudFileSignedUrl(fileId)
      .then((url) => {
        if (url) {
          setImageUrl(url);
          RNImage.getSize(url, (w, h) => setImageDims({ w, h }), () => {});
        } else {
          setLoading(false);
          setError(true);
        }
      })
      .catch(() => { setLoading(false); setError(true); });
  }, [fileId]);

  // 根据图片真实尺寸计算显示尺寸 —— 宽度占满屏幕，高度按比例
  const displayWidth = SCREEN_W;
  const displayHeight = imageDims
    ? Math.max((imageDims.h / imageDims.w) * displayWidth, rpx(200))
    : SCREEN_H * 0.75;

  // 单击切换工具栏（排除双指和拖拽）
  const handleTouchStart = useCallback((e: any) => {
    touchRef.current = {
      maxCount: e.nativeEvent.touches.length,
      startX: e.nativeEvent.pageX,
      startY: e.nativeEvent.pageY,
      startTime: Date.now(),
    };
  }, []);

  const handleTouchMove = useCallback((e: any) => {
    const count = e.nativeEvent.touches.length;
    if (count > touchRef.current.maxCount) {
      touchRef.current.maxCount = count;
    }
  }, []);

  const handleTouchEnd = useCallback((e: any) => {
    const ref = touchRef.current;
    if (ref.maxCount === 1 && e.nativeEvent.touches.length === 0) {
      const dx = Math.abs(e.nativeEvent.pageX - ref.startX);
      const dy = Math.abs(e.nativeEvent.pageY - ref.startY);
      if (dx < 15 && dy < 15 && Date.now() - ref.startTime < 300) {
        onToggleChrome();
      }
    }
  }, [onToggleChrome]);

  const imageSource = imageUrl ? { uri: imageUrl } : undefined;

  return (
    <View style={styles.contentFill}>
      {error ? (
        <View style={styles.centerWrap}>
          <IconFA name="exclamation-circle" size={rpx(80)} color="rgba(255,255,255,0.4)" />
          <Text style={styles.errorText}>{t('cloud.previewFailed')}</Text>
          <Pressable onPress={handleRetry} style={styles.retryBtn}>
            <Text style={styles.retryBtnText}>{t('common.retry')}</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          maximumZoomScale={MAX_SCALE}
          minimumZoomScale={1}
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          centerContent
          bouncesZoom
          contentContainerStyle={styles.scrollImageContent}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          {/* 必须包一层 View，UIScrollView 对首个子 View 执行缩放 */}
          <View style={{ width: displayWidth, height: displayHeight }}>
            {imageSource && ExpoImage ? (
              <ExpoImage
                source={imageSource}
                style={StyleSheet.absoluteFill}
                contentFit="contain"
                cachePolicy="memory-disk"
                onLoadStart={() => { setLoading(true); setError(false); }}
                onLoad={() => setLoading(false)}
                onError={() => { setLoading(false); setError(true); }}
              />
            ) : imageSource ? (
              <RNImage
                source={imageSource}
                style={StyleSheet.absoluteFill}
                resizeMode="contain"
                onLoadStart={() => { setLoading(true); setError(false); }}
                onLoad={() => setLoading(false)}
                onError={() => { setLoading(false); setError(true); }}
              />
            ) : null}
          </View>
        </ScrollView>
      )}
      {loading && !error && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#fff" />
        </View>
      )}
    </View>
  );
}

/* ================================================================
 * 文档预览 — kkFileView WebView（自带缩放）
 * ================================================================ */
function DocPreview({ file }: { file: CloudFileVO }) {
  const { t } = useTranslation();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const fi = getFileIcon(file.name);

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    setPreviewUrl(null);
    getCloudFilePreviewUrl(file.id)
      .then((url) => {
        if (cancelled) return;
        if (url) {
          // 默认使用 PDF 模式（分页 + 自带缩放/搜索工具栏）
          setPreviewUrl(url + '&officePreviewType=pdf');
          setStatus('ready');
        } else {
          setStatus('error');
        }
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });
    return () => { cancelled = true; };
  }, [file.id]);

  const handleRetry = useCallback(() => {
    setStatus('loading');
    getCloudFilePreviewUrl(file.id)
      .then((url) => {
        if (url) { setPreviewUrl(url + '&officePreviewType=pdf'); setStatus('ready'); }
        else setStatus('error');
      })
      .catch(() => setStatus('error'));
  }, [file.id]);

  if (status === 'loading') {
    return (
      <View style={styles.docLoadingWrap}>
        <View style={[styles.docIconWrap, { backgroundColor: fi.color + '18' }]}>
          <IconFA name={fi.icon} size={rpx(60)} color={fi.color} />
        </View>
        <Text style={styles.docLoadingName} numberOfLines={2}>{file.name}</Text>
        {file.size > 0 && (
          <Text style={styles.docLoadingSize}>{formatFileSize(file.size)}</Text>
        )}
        <ActivityIndicator size="small" color={Theme.primary} style={{ marginTop: rpx(24) }} />
        <Text style={styles.docLoadingHint}>{t('cloud.convertingPreview')}</Text>
      </View>
    );
  }

  if (status === 'error' || !previewUrl) {
    return (
      <View style={styles.centerWrap}>
        <IconFA name="exclamation-circle" size={rpx(80)} color="rgba(0,0,0,0.25)" />
        <Text style={styles.docErrorText}>{t('cloud.previewFailed')}</Text>
        <Text style={styles.docErrorHint}>{t('cloud.previewFailedHint')}</Text>
        <Pressable onPress={handleRetry} style={styles.docRetryBtn}>
          <Text style={styles.docRetryBtnText}>{t('common.retry')}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.contentFill}>
      <WebView
        source={{ uri: previewUrl }}
        style={styles.webview}
        originWhitelist={['*']}
        mixedContentMode="compatibility"
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        scalesPageToFit
        startInLoadingState
        renderLoading={() => (
          <View style={styles.webviewLoading}>
            <ActivityIndicator size="large" color={Theme.primary} />
          </View>
        )}
        onError={() => setStatus('error')}
      />
    </View>
  );
}

/* ================================================================
 * 主组件
 * ================================================================ */
export function FilePreviewModal({ visible, file, onClose }: FilePreviewModalProps) {
  const insets = useSafeAreaInsets();
  const [chromeVisible, setChromeVisible] = useState(true);

  const toggleChrome = useCallback(() => setChromeVisible((v) => !v), []);

  // 关闭时重置
  useEffect(() => {
    if (!visible) setChromeVisible(true);
  }, [visible]);

  if (!file) return null;

  const previewType = getPreviewType(file.name);
  const isImage = previewType === 'image';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.overlay, !isImage && styles.overlayLight]}>
        {isImage && <StatusBar barStyle="light-content" />}
        {!isImage && <StatusBar barStyle="dark-content" />}

        {/* ---- Header ---- */}
        {chromeVisible && (
          <View style={[
            styles.header,
            { paddingTop: insets.top + rpx(4) },
            !isImage && styles.headerLight,
          ]}>
            <Pressable onPress={onClose} style={styles.headerBtn} hitSlop={12}>
              <IconFA
                name={isImage ? 'times' : 'angle-left'}
                size={isImage ? rpx(36) : rpx(44)}
                color={isImage ? '#fff' : '#333'}
              />
            </Pressable>
            <View style={styles.headerCenter}>
              <Text
                style={[styles.headerTitle, !isImage && styles.headerTitleDark]}
                numberOfLines={1}
              >
                {file.name}
              </Text>
              {!isImage && file.size > 0 && (
                <Text style={styles.headerSubtitle}>{formatFileSize(file.size)}</Text>
              )}
            </View>
            {/* 占位，保持标题居中 */}
            <View style={styles.headerBtn} />
          </View>
        )}

        {/* ---- Content ---- */}
        {isImage ? (
          <ImagePreview
            fileId={file.id}
            onToggleChrome={toggleChrome}
          />
        ) : (
          <DocPreview file={file} />
        )}

      </View>
    </Modal>
  );
}

/* ================================================================
 * Styles
 * ================================================================ */
const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');

const styles = StyleSheet.create({
  /* --- overlay --- */
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.95)',
  },
  overlayLight: {
    backgroundColor: '#fff',
  },

  /* --- header --- */
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: rpx(16),
    paddingBottom: rpx(8),
    zIndex: 10,
  },
  headerLight: {
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e8e8e8',
  },
  headerBtn: {
    width: rpx(64),
    height: rpx(64),
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: rpx(8),
  },
  headerTitle: {
    fontSize: rpx(28),
    color: '#fff',
    fontWeight: '500',
  },
  headerTitleDark: {
    color: '#333',
  },
  headerSubtitle: {
    fontSize: rpx(22),
    color: '#999',
    marginTop: rpx(2),
  },

  /* --- content --- */
  contentFill: {
    flex: 1,
  },
  scrollImageContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  webview: {
    flex: 1,
    width: SCREEN_W,
    backgroundColor: '#fff',
  },
  webviewLoading: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },

  /* --- loading overlay (image) --- */
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },

  /* --- doc loading --- */
  docLoadingWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: rpx(48),
  },
  docIconWrap: {
    width: rpx(120),
    height: rpx(120),
    borderRadius: rpx(24),
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: rpx(20),
  },
  docLoadingName: {
    fontSize: rpx(30),
    color: '#333',
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: rpx(8),
  },
  docLoadingSize: {
    fontSize: rpx(24),
    color: '#999',
  },
  docLoadingHint: {
    fontSize: rpx(24),
    color: '#999',
    marginTop: rpx(12),
  },

  /* --- error (image dark bg) --- */
  centerWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: rpx(16),
    paddingHorizontal: rpx(48),
  },
  errorText: {
    fontSize: rpx(28),
    color: 'rgba(255,255,255,0.5)',
  },
  retryBtn: {
    paddingHorizontal: rpx(36),
    paddingVertical: rpx(14),
    borderRadius: rpx(8),
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    marginTop: rpx(8),
  },
  retryBtnText: {
    fontSize: rpx(26),
    color: 'rgba(255,255,255,0.7)',
  },

  /* --- error (doc light bg) --- */
  docErrorText: {
    fontSize: rpx(28),
    color: '#666',
  },
  docErrorHint: {
    fontSize: rpx(24),
    color: '#999',
    textAlign: 'center',
  },
  docRetryBtn: {
    paddingHorizontal: rpx(36),
    paddingVertical: rpx(14),
    borderRadius: rpx(8),
    backgroundColor: Theme.primary,
    marginTop: rpx(16),
  },
  docRetryBtnText: {
    fontSize: rpx(26),
    color: '#fff',
    fontWeight: '500',
  },

});
