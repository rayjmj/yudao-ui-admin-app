/**
 * 打卡记录样式：今日记录时间线、外勤记录行
 */
import { Platform, StyleSheet } from 'react-native';
import { COLORS } from './attendanceConstants';

const cardShadow = Platform.select({
  ios: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  android: { elevation: 2 },
  default: {},
});

export const attendanceRecordStyles = StyleSheet.create({
  recordCard: {
    backgroundColor: COLORS.WHITE,
    borderRadius: 12,
    padding: 16,
    marginTop: 0,
    ...cardShadow,
  },
  recordTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.TEXT_PRIMARY,
    marginBottom: 16,
  },

  tlRow: { flexDirection: 'row', paddingBottom: 16 },
  tlRowBorder: {},
  tlLeft: { width: 24, alignItems: 'center' },
  tlDot: { width: 10, height: 10, borderRadius: 5, marginTop: 4, borderWidth: 2 },
  tlDotDone: { backgroundColor: COLORS.GREEN, borderColor: COLORS.GREEN },
  tlDotPending: { backgroundColor: COLORS.WHITE, borderColor: '#D0D5DD' },
  tlLine: {
    width: 1.5,
    flex: 1,
    backgroundColor: '#E5E6EB',
    marginTop: 4,
  },
  tlContent: { flex: 1, marginLeft: 12 },
  tlMain: { flexDirection: 'row', alignItems: 'center' },
  tlLabel: {
    fontSize: 15,
    color: COLORS.TEXT_PRIMARY,
    fontWeight: '500',
    marginRight: 12,
  },
  tlSchedule: { fontSize: 14, color: COLORS.TEXT_HINT },
  tlTime: {
    fontSize: 15,
    color: COLORS.TEXT_PRIMARY,
    fontWeight: '500',
    marginRight: 8,
  },
  tlBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  tlBadgeText: { fontSize: 11, fontWeight: '600' },
  tlPending: { fontSize: 12, color: COLORS.TEXT_HINT, marginTop: 4 },
  tlAddr: { fontSize: 12, color: COLORS.TEXT_HINT, marginTop: 4 },
});
