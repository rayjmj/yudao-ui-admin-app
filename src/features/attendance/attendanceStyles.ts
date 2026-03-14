/**
 * 打卡页面样式 - 聚合各子样式，保持向后兼容
 */
import { StyleSheet } from 'react-native';
import { attendancePageStyles } from './attendancePageStyles';
import { attendanceTabStyles } from './attendanceTabStyles';
import { attendanceWorkStyles } from './attendanceWorkStyles';
import { attendanceRecordStyles } from './attendanceRecordStyles';
import { attendanceOutsideStyles } from './attendanceOutsideStyles';

export const attendanceStyles = StyleSheet.create({
  ...attendancePageStyles,
  ...attendanceTabStyles,
  ...attendanceWorkStyles,
  ...attendanceRecordStyles,
  ...attendanceOutsideStyles,
});

export { SCREEN_WIDTH } from './attendanceConstants';
