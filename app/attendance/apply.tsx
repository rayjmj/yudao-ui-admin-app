/**
 * 申请页 —— 企业微信风格
 *
 * 功能：
 * - 我的申请（请假/外出/出差/加班/补卡 同一网格），右上角「申请记录」跳审批-已提交
 */
import React, { useState, useEffect } from 'react';
import {
  View, Text, Pressable, ScrollView, StyleSheet,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { getProcessDefinitionList } from '@/src/services/bpm/definition';

// ─── 常量 ───────────────────────────────────────────────────────

const BLUE = '#1E6FFF';

type FaName = React.ComponentProps<typeof FontAwesome>['name'];

const APPLY_TYPES: { key: string; iconName: FaName; name: string; color: string }[] = [
  { key: 'leave', iconName: 'calendar-o', name: '请假', color: '#4A90D9' },
  { key: 'outside', iconName: 'building-o', name: '外出', color: '#F5A623' },
  { key: 'trip', iconName: 'plane', name: '出差', color: '#7B68EE' },
  { key: 'overtime', iconName: 'clock-o', name: '加班', color: '#4ECDC4' },
  { key: 'correction', iconName: 'pencil-square-o', name: '补卡申请', color: '#6C5CE7' },
];

// 考勤申请类型与流程 key 的对应（需与 Web 端流程模型 key 一致，见 docs/ATTENDANCE_BPM_SETUP.md）
const ATTENDANCE_PROCESS_KEYS: Record<string, string> = {
  leave: 'attendance_leave',
  outside: 'attendance_outside',
  trip: 'attendance_trip',
  overtime: 'attendance_overtime',
  correction: 'attendance_correction',
};

// ─── 主组件 ─────────────────────────────────────────────────────

export default function ApplyScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  // 考勤流程 definitionId 映射（key -> id），用于跳转动态表单
  const [attendanceDefinitionMap, setAttendanceDefinitionMap] = useState<Record<string, string>>({});

  // 加载考勤流程定义，建立 applyKey -> definitionId 映射
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await getProcessDefinitionList({ suspensionState: 1 });
        if (cancelled || !list?.length) return;
        const map: Record<string, string> = {};
        for (const def of list) {
          if (!def.id || !def.key) continue;
          if (def.key === 'attendance_leave') map['leave'] = def.id;
          else if (def.key === 'attendance_outside') map['outside'] = def.id;
          else if (def.key === 'attendance_trip') map['trip'] = def.id;
          else if (def.key === 'attendance_overtime') map['overtime'] = def.id;
          else if (def.key === 'attendance_correction') map['correction'] = def.id;
        }
        if (!cancelled) setAttendanceDefinitionMap(map);
      } catch {
        // 静默失败，无流程时走「去创建」跳审批列表
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // ── 申请类型点击：有对应流程则跳动态表单，否则确认后跳审批列表 ──
  const handleApplyType = (key: string) => {
    const definitionId = attendanceDefinitionMap[key];
    if (definitionId) {
      router.push(`/approval/create/${definitionId}` as any);
      return;
    }
    const titles: Record<string, string> = {
      leave: '请假申请',
      outside: '外出申请',
      trip: '出差申请',
      overtime: '加班申请',
      correction: '补卡申请',
    };
    const messages: Record<string, string> = {
      leave: '将跳转到审批流程创建请假单',
      outside: '将跳转到审批流程创建外出单',
      trip: '将跳转到审批流程创建出差单',
      overtime: '将跳转到审批流程创建加班单',
      correction: '将跳转到审批流程创建补卡单',
    };
    const title = titles[key] ?? '申请';
    const msg = messages[key] ?? '将跳转到审批流程';
    Alert.alert(title, msg, [
      { text: '取消' },
      { text: '去创建', onPress: () => router.push('/approval' as any) },
    ]);
  };

  return (
    <View style={s.page}>
      <View style={[s.safeTop, { height: insets.top }]} />

      {/* Header */}
      <View style={s.header}>
        <Pressable onPress={() => router.back()} style={s.headerBack} hitSlop={12}>
          <Text style={s.headerBackIcon}>{'‹'}</Text>
        </Pressable>
        <Text style={s.headerTitle}>申请</Text>
        <View style={s.headerRight} />
      </View>

      <ScrollView style={s.body} contentContainerStyle={s.bodyContent}>
        {/* ─── 我的申请（右上角「申请记录」跳审批-已提交） ─── */}
        <View style={s.section}>
          <View style={s.sectionHeader}>
            <Text style={s.sectionTitle}>我的申请</Text>
            <Pressable
              style={s.sectionRecordBtn}
              onPress={() => router.push({ pathname: '/approval', params: { tab: 'submitted' } } as any)}
              hitSlop={8}
            >
              <Text style={s.sectionRecordText}>申请记录</Text>
              <Text style={s.sectionRecordArrow}>›</Text>
            </Pressable>
          </View>
          <View style={s.applyGrid}>
            {APPLY_TYPES.map(item => (
              <Pressable key={item.key} style={s.applyItem} onPress={() => handleApplyType(item.key)}>
                <View style={[s.applyIcon, { backgroundColor: item.color + '18' }]}>
                  <FontAwesome name={item.iconName} size={24} color={item.color} />
                </View>
                <Text style={s.applyName}>{item.name}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

// ─── 样式 ───────────────────────────────────────────────────────

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F5F5F5' },
  safeTop: { backgroundColor: '#fff' },
  body: { flex: 1 },
  bodyContent: { paddingBottom: 32 },

  // Header
  header: {
    flexDirection: 'row', alignItems: 'center', height: 44,
    backgroundColor: '#fff', paddingHorizontal: 12,
    borderBottomWidth: 0.5, borderBottomColor: '#eee',
  },
  headerBack: { width: 36, justifyContent: 'center' },
  headerBackIcon: { fontSize: 30, color: '#333', marginTop: -2 },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '600', color: '#333' },
  headerRight: { width: 36 },

  // Section
  section: {
    backgroundColor: '#fff', marginTop: 10, paddingVertical: 16, paddingHorizontal: 16,
  },
  sectionHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16,
  },
  sectionTitle: { fontSize: 16, fontWeight: '600', color: '#333' },
  sectionLink: { fontSize: 13, color: '#999' },
  sectionRecordBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingLeft: 4,
  },
  sectionRecordText: { fontSize: 14, color: BLUE, fontWeight: '500' },
  sectionRecordArrow: { fontSize: 18, color: BLUE, marginLeft: 2, fontWeight: '300' },

  // 申请类型网格
  applyGrid: {
    flexDirection: 'row', flexWrap: 'wrap', marginTop: 16, marginBottom: 12,
  },
  applyItem: { width: '20%', alignItems: 'center', marginBottom: 16 },
  applyIcon: {
    width: 48, height: 48, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center', marginBottom: 6,
  },
  applyName: { fontSize: 12, color: '#333' },
});
