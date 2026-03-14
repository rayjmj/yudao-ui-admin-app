/**
 * 打卡页面常量
 */
import { Dimensions } from 'react-native';

export const SCREEN_WIDTH = Dimensions.get('window').width;

export const COLORS = {
  BG: '#F5F6F8',
  WHITE: '#FFFFFF',
  TEXT_PRIMARY: '#1D2129',
  TEXT_SECONDARY: '#4E5969',
  TEXT_HINT: '#86909C',
  BORDER: '#E5E6EB',
  BLUE: '#1E6FFF',
  BLUE_LIGHT: '#E8F0FF',
  GREEN: '#00B42A',
  GREEN_LIGHT: '#E8FFEA',
  RED: '#F53F3F',
  RED_LIGHT: '#FFECE8',
  ORANGE: '#FF7D00',
} as const;

export const STATUS_KEYS: Record<number, string> = {
  0: 'statusNormal',
  1: 'statusLate',
  2: 'statusEarly',
  3: 'statusAbsent',
  4: 'statusCorrection',
  5: 'statusOutside',
};

export const STATUS_STYLE: Record<number, { color: string; bg: string }> = {
  0: { color: COLORS.GREEN, bg: COLORS.GREEN_LIGHT },
  1: { color: COLORS.RED, bg: COLORS.RED_LIGHT },
  2: { color: COLORS.ORANGE, bg: '#FFF7E8' },
  3: { color: COLORS.RED, bg: COLORS.RED_LIGHT },
  4: { color: '#576B95', bg: '#EEF1F6' },
  5: { color: '#576B95', bg: '#EEF1F6' },
};

export const TYPE_KEYS: Record<number, string> = {
  1: 'typeCheckIn',
  2: 'typeCheckOut',
  3: 'typeGoOut',
  4: 'typeGoBack',
};

export type TopTab = 'work' | 'outside';
