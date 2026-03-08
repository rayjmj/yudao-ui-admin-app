/**
 * 考勤机页 - 占位（后续实现）
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function MachineScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.page, { paddingTop: insets.top }]}>
      <View style={s.header}>
        <Text style={s.title}>{t('attendance.machine')}</Text>
      </View>
      <View style={s.body}>
        <Text style={s.icon}>📱</Text>
        <Text style={s.text}>{t('attendance.machineTitle')}</Text>
        <Text style={s.sub}>{t('attendance.machineSub')}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F5F5F5' },
  header: {
    height: 44, backgroundColor: '#fff', justifyContent: 'center', alignItems: 'center',
    borderBottomWidth: 0.5, borderBottomColor: '#eee',
  },
  title: { fontSize: 17, fontWeight: '600', color: '#333' },
  body: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  icon: { fontSize: 48, marginBottom: 16 },
  text: { fontSize: 16, fontWeight: '500', color: '#333', marginBottom: 8 },
  sub: { fontSize: 13, color: '#999', textAlign: 'center', lineHeight: 20 },
});
