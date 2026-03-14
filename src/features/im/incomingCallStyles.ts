import { StyleSheet } from 'react-native';

export const incomingCallStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#111827',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  callerSection: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarWrap: {
    width: 140,
    height: 140,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 28,
  },
  avatarCircle: {
    width: 110,
    height: 110,
    borderRadius: 55,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: {
    width: 110,
    height: 110,
    borderRadius: 55,
  },
  avatarInitial: {
    fontSize: 48,
    fontWeight: '700',
    color: '#fff',
  },
  callerName: {
    fontSize: 28,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 8,
  },
  callTypeText: {
    fontSize: 15,
    color: 'rgba(255,255,255,0.6)',
    textAlign: 'center',
    paddingHorizontal: 40,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 80,
    paddingBottom: 50,
  },
  actionWrap: { alignItems: 'center' },
  actionBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rejectBtn: { backgroundColor: '#e74c3c' },
  acceptBtn: { backgroundColor: '#22c55e' },
  actionLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 13,
    marginTop: 10,
    fontWeight: '500',
  },
});
