/**
 * 打卡工作 tab 样式：地图、定位、打卡按钮、表单、底部 sheet
 */
import { Platform, StyleSheet } from 'react-native';
import { COLORS } from './attendanceConstants';

const BTN_SIZE = 150;
const BTN_RING_SIZE = BTN_SIZE + 20;
const BTN_GLOW_SIZE = BTN_SIZE + 40;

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

export const attendanceWorkStyles = StyleSheet.create({
  mapCard: {
    backgroundColor: COLORS.WHITE,
    borderRadius: 12,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 10,
      },
      android: { elevation: 3 },
      default: {},
    }),
  },
  mapContainer: {
    height: 160,
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#E8EDF2',
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
  },
  mapFallback: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#E8EDF2',
  },
  mapFallbackText: { fontSize: 12, color: COLORS.TEXT_HINT, marginTop: 4 },
  relocateBtn: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.WHITE,
    justifyContent: 'center',
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.15,
        shadowRadius: 3,
      },
      android: { elevation: 3 },
      default: {},
    }),
  },

  locationBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    height: 52,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.BORDER,
  },
  locationIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.BLUE_LIGHT,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  locationTextWrap: { flex: 1 },
  locationName: { fontSize: 14, color: COLORS.TEXT_PRIMARY, fontWeight: '500' },
  locationNameLocating: { color: COLORS.TEXT_HINT },
  locationAddr: { fontSize: 12, color: COLORS.TEXT_HINT, marginTop: 2 },

  rangeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.BORDER,
  },
  rangeBarIn: { backgroundColor: '#F0FFF0' },
  rangeBarOut: { backgroundColor: '#FFF5F5' },
  rangeDot: { width: 6, height: 6, borderRadius: 3, marginRight: 8 },
  rangeDotIn: { backgroundColor: COLORS.GREEN },
  rangeDotOut: { backgroundColor: COLORS.RED },
  rangeText: { fontSize: 13, flex: 1 },
  rangeTextIn: { color: COLORS.GREEN },
  rangeTextOut: { color: COLORS.RED },

  btnArea: { alignItems: 'center', paddingVertical: 24 },
  bigBtn: { alignItems: 'center', justifyContent: 'center' },
  /* 最外层光晕圆 */
  bigBtnGlow: {
    width: BTN_GLOW_SIZE,
    height: BTN_GLOW_SIZE,
    borderRadius: BTN_GLOW_SIZE / 2,
    backgroundColor: 'rgba(30,111,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigBtnGlowDone: {
    backgroundColor: 'rgba(0,180,42,0.06)',
  },
  /* 中间光环 */
  bigBtnRing: {
    width: BTN_RING_SIZE,
    height: BTN_RING_SIZE,
    borderRadius: BTN_RING_SIZE / 2,
    backgroundColor: 'rgba(30,111,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigBtnRingDone: {
    backgroundColor: 'rgba(0,180,42,0.12)',
  },
  /* 主按钮圆 */
  bigBtnOuter: {
    width: BTN_SIZE,
    height: BTN_SIZE,
    borderRadius: BTN_SIZE / 2,
    backgroundColor: COLORS.BLUE,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#1E6FFF',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.45,
        shadowRadius: 20,
      },
      android: { elevation: 12 },
      default: {},
    }),
  },
  bigBtnOuterDone: { backgroundColor: COLORS.GREEN },
  bigBtnLabel: {
    fontSize: 16,
    color: '#fff',
    fontWeight: '600',
    marginBottom: 4,
    letterSpacing: 1,
  },
  bigBtnTime: {
    fontSize: 30,
    fontWeight: '800',
    color: '#fff',
    fontVariant: ['tabular-nums'],
    letterSpacing: 1,
  },
  bigBtnHint: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.80)',
    marginTop: 4,
  },

  shiftCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.WHITE,
    borderRadius: 12,
    padding: 14,
    marginTop: 12,
    ...cardShadow,
  },
  shiftText: { fontSize: 13, color: COLORS.TEXT_SECONDARY, marginLeft: 8 },

  formCard: {
    backgroundColor: COLORS.WHITE,
    borderRadius: 12,
    marginTop: 16,
    overflow: 'hidden',
    ...cardShadow,
  },
  formRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  formDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.BORDER,
    marginLeft: 16,
  },
  formLabel: {
    fontSize: 15,
    color: COLORS.TEXT_PRIMARY,
    fontWeight: '500',
    width: 72,
  },
  formRight: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' },
  formPlaceholder: { fontSize: 14, color: COLORS.TEXT_HINT },
  photoThumbWrap: {
    position: 'relative',
    width: 40,
    height: 40,
    borderRadius: 8,
    overflow: 'hidden',
  },
  photoThumb: { width: 40, height: 40, borderRadius: 8 },
  photoDel: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoDelText: { color: '#fff', fontSize: 13, fontWeight: '600', lineHeight: 16 },
  remarkInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.TEXT_PRIMARY,
    padding: 0,
    textAlign: 'right',
  },

  sheetOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sheetPanel: {
    backgroundColor: COLORS.WHITE,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingTop: 8,
    paddingHorizontal: 20,
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E5E6EB',
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
  },
  sheetItemText: { fontSize: 16, color: COLORS.TEXT_PRIMARY, marginLeft: 12 },
  sheetDivider: {
    height: 8,
    backgroundColor: '#F7F8FA',
    marginHorizontal: -20,
  },
  sheetCancelText: { fontSize: 16, color: COLORS.TEXT_HINT },
});
