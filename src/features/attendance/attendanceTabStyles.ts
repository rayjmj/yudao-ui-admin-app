/**
 * 打卡 Tab 样式：工作/外勤切换
 */
import { Platform, StyleSheet } from 'react-native';
import { COLORS } from './attendanceConstants';

export const attendanceTabStyles = StyleSheet.create({
  tabBar: { paddingHorizontal: 16, paddingBottom: 8, backgroundColor: COLORS.BG },
  tabTrack: {
    flexDirection: 'row',
    backgroundColor: '#E8E8EC',
    borderRadius: 10,
    padding: 3,
  },
  tabItem: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
    position: 'relative',
  },
  tabItemActive: {
    backgroundColor: COLORS.WHITE,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
      },
      android: { elevation: 2 },
      default: {},
    }),
  },
  tabText: { fontSize: 14, color: COLORS.TEXT_HINT, fontWeight: '500' },
  tabTextActive: { color: COLORS.TEXT_PRIMARY, fontWeight: '600' },
  tabIndicator: {
    position: 'absolute',
    bottom: 2,
    width: 20,
    height: 2,
    borderRadius: 1,
    backgroundColor: COLORS.BLUE,
  },
});
