import { StyleSheet } from 'react-native';
import { Theme } from '@/constants/theme';

export const webviewDetailStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Theme.bgPage },
  safeTop: { backgroundColor: '#fff' },
  centeredContent: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingWrap: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { fontSize: 15, color: Theme.textSecondary, marginTop: 12 },
  loadingOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: Theme.bgPage,
    justifyContent: 'center',
    alignItems: 'center',
  },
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
  fallbackMeta: { fontSize: 14, color: '#888', marginBottom: 16 },
  fallbackHint: { fontSize: 14, color: '#999' },
});
