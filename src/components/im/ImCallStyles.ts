/**
 * IM 音视频通话样式
 */
import { StyleSheet } from 'react-native';

export const imCallStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#111' },

  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    alignItems: 'center',
    paddingVertical: 8,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  topBarRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  topBarTime: { fontSize: 15, fontWeight: '600', color: '#fff' },
  topBarSub: { fontSize: 12, color: 'rgba(255,255,255,0.7)', marginTop: 2 },
  qualityDot: { width: 8, height: 8, borderRadius: 4 },

  centerArea: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  statusText: {
    fontSize: 15,
    color: 'rgba(255,255,255,0.7)',
    textAlign: 'center',
    paddingHorizontal: 32,
    marginTop: 12,
  },

  audioCenter: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  ringWrap: {
    width: 120,
    height: 120,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  avatarLg: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarLgText: { fontSize: 44, fontWeight: '700', color: '#fff' },
  calleeName: { fontSize: 24, fontWeight: '600', color: '#fff', marginBottom: 6 },
  duration: {
    fontSize: 15,
    color: 'rgba(255,255,255,0.6)',
    fontVariant: ['tabular-nums'],
    marginTop: 4,
  },
  subStatus: { fontSize: 14, color: 'rgba(255,255,255,0.5)', marginTop: 8 },

  remoteArea: { flex: 1 },
  remoteVideo: { width: '100%', height: '100%' },
  pip: {
    position: 'absolute',
    right: 16,
    width: 110,
    height: 155,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#222',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  pipVideo: { width: '100%', height: '100%' },

  controlBar: { paddingTop: 16, alignItems: 'center' },
  controlRow: { flexDirection: 'row', justifyContent: 'center', gap: 28, marginBottom: 28 },

  ctrlBtn: { alignItems: 'center', width: 64 },
  ctrlCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  ctrlCircleActive: { backgroundColor: '#fff' },
  ctrlCircleDanger: { backgroundColor: '#e74c3c' },
  ctrlLabel: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 6,
    textAlign: 'center',
  },
  ctrlLabelActive: { color: '#fff' },

  hangUpRow: { alignItems: 'center' },
  hangUpBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#e74c3c',
    justifyContent: 'center',
    alignItems: 'center',
  },
  hangUpLabel: { fontSize: 11, color: 'rgba(255,255,255,0.8)', marginTop: 6 },

  overlay: { backgroundColor: '#111', justifyContent: 'space-between' },
  overlayContent: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});
