/**
 * 打卡页面基础样式：页面、头部、加载/错误态
 */
import { StyleSheet } from 'react-native';
import { COLORS } from './attendanceConstants';

export const attendancePageStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.BG },
  safeTop: { backgroundColor: COLORS.BG },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  loadingText: { fontSize: 14, color: COLORS.TEXT_HINT, marginTop: 12 },
  errorText: {
    fontSize: 14,
    color: COLORS.TEXT_SECONDARY,
    marginTop: 16,
    marginBottom: 20,
  },
  retryBtn: {
    paddingHorizontal: 28,
    paddingVertical: 10,
    backgroundColor: COLORS.BLUE,
    borderRadius: 20,
  },
  retryBtnText: { color: '#fff', fontSize: 14, fontWeight: '500' },
  body: { flex: 1 },
  bodyContent: { paddingBottom: 24, paddingHorizontal: 16 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    backgroundColor: COLORS.BG,
    paddingHorizontal: 16,
  },
  headerBack: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '600',
    color: COLORS.TEXT_PRIMARY,
  },
  headerRight: { width: 36 },

  dateText: {
    fontSize: 13,
    color: COLORS.TEXT_HINT,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 8,
  },
});
