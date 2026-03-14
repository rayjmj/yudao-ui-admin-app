/**
 * 外勤记录样式
 */
import { StyleSheet } from 'react-native';
import { COLORS } from './attendanceConstants';

export const attendanceOutsideStyles = StyleSheet.create({
  outsideRow: { flexDirection: 'row', paddingVertical: 12, marginLeft: 4 },
  outsideRowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.BORDER,
  },
  outsideDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 6,
    marginRight: 12,
  },
  outsideContent: { flex: 1 },
  outsideTop: { flexDirection: 'row', alignItems: 'center' },
  outsideType: { fontSize: 14, color: COLORS.TEXT_SECONDARY, flex: 1 },
  outsideTime: { fontSize: 14, color: COLORS.TEXT_PRIMARY, fontWeight: '500' },
  outsideAddr: { fontSize: 12, color: COLORS.TEXT_HINT, marginTop: 4 },
});
