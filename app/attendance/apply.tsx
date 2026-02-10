/**
 * 申请页 —— 企业微信风格
 *
 * 功能：
 * - 我的申请（请假/外出/出差/加班/补卡 同一网格）
 * - 申请记录（最近 4 条，含请假/补卡/出差等全部类型；有数据时才显示「查看更多」）
 */
import React, { useState, useCallback, useEffect } from 'react';
import {
  View, Text, Pressable, ScrollView, StyleSheet,
  Alert, ActivityIndicator, RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { getProcessInstanceMyPage, type ProcessInstanceMyItem } from '@/src/services/bpm/processInstance';
import { getProcessDefinitionList } from '@/src/services/bpm/definition';

// ─── 常量 ───────────────────────────────────────────────────────

const BLUE = '#1E6FFF';
const GREEN = '#07C160';
const ORANGE = '#FF9500';
const RED = '#FA5151';

const APPLY_TYPES = [
  { key: 'leave', icon: '📅', name: '请假', color: '#4A90D9' },
  { key: 'outside', icon: '🏢', name: '外出', color: '#F5A623' },
  { key: 'trip', icon: '✈️', name: '出差', color: '#7B68EE' },
  { key: 'overtime', icon: '⏰', name: '加班', color: '#4ECDC4' },
  { key: 'correction', icon: '📝', name: '补卡申请', color: '#6C5CE7' },
];

// 考勤申请类型与流程 key 的对应（需与 Web 端流程模型 key 一致，见 docs/ATTENDANCE_BPM_SETUP.md）
const ATTENDANCE_PROCESS_KEYS: Record<string, string> = {
  leave: 'attendance_leave',
  outside: 'attendance_outside',
  trip: 'attendance_trip',
  overtime: 'attendance_overtime',
  correction: 'attendance_correction',
};

// 流程状态（与后端 BpmProcessInstanceStatus 一致）
const PROCESS_STATUS: Record<number, { label: string; color: string }> = {
  0: { label: '草稿', color: '#999' },
  1: { label: '审批中', color: ORANGE },
  2: { label: '审批通过', color: GREEN },
  3: { label: '审批不通过', color: RED },
  4: { label: '已取消', color: '#999' },
};

function formatTime(s: string | undefined | null): string {
  if (s == null || s === '') return '';
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return '';
  const m = d.getMonth() + 1;
  const day = d.getDate();
  const h = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${m}/${day} ${h}:${min}`;
}

function summaryText(item: ProcessInstanceMyItem): string {
  const s = item.summary;
  if (!s) return '';
  if (Array.isArray(s)) {
    return (s as Array<{ key?: string; value?: string }>)
      .map((x) => `${x.key ?? ''}: ${x.value ?? ''}`)
      .join(' ');
  }
  return String(s);
}

// ─── 主组件 ─────────────────────────────────────────────────────

export default function ApplyScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  // 考勤流程 definitionId 映射（key -> id），用于跳转动态表单
  const [attendanceDefinitionMap, setAttendanceDefinitionMap] = useState<Record<string, string>>({});
  // 申请记录（流程实例：请假/补卡/出差等全部类型）
  const [records, setRecords] = useState<ProcessInstanceMyItem[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // ── 加载申请记录（最近 4 条，与 Web 我的流程一致） ──
  const loadRecords = useCallback(async () => {
    try {
      const data = await getProcessInstanceMyPage({ pageNo: 1, pageSize: 4 });
      setRecords(data.list ?? []);
    } catch {
      setRecords([]);
    } finally {
      setLoadingRecords(false);
    }
  }, []);

  useEffect(() => { loadRecords(); }, [loadRecords]);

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

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadRecords();
    setRefreshing(false);
  }, [loadRecords]);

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
        <Pressable onPress={() => router.replace('/(tabs)/workbench' as any)} style={s.headerBack} hitSlop={12}>
          <Text style={s.headerBackIcon}>{'‹'}</Text>
        </Pressable>
        <Text style={s.headerTitle}>申请</Text>
        <View style={s.headerRight} />
      </View>

      <ScrollView
        style={s.body}
        contentContainerStyle={s.bodyContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* ─── 我的申请（请假/外出/出差/加班/补卡 同一网格） ─── */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>我的申请</Text>
          <View style={s.applyGrid}>
            {APPLY_TYPES.map(item => (
              <Pressable key={item.key} style={s.applyItem} onPress={() => handleApplyType(item.key)}>
                <View style={[s.applyIcon, { backgroundColor: item.color + '18' }]}>
                  <Text style={s.applyIconText}>{item.icon}</Text>
                </View>
                <Text style={s.applyName}>{item.name}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* ─── 申请记录（最近 4 条，有数据时才显示「查看更多」） ─── */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>申请记录</Text>
          {loadingRecords ? (
            <ActivityIndicator size="small" color={BLUE} style={{ marginVertical: 20 }} />
          ) : records.length === 0 ? (
            <Text style={s.emptyText}>暂无申请记录</Text>
          ) : (
            <>
              {records.map((rec) => (
                <ProcessInstanceRow key={rec.id} item={rec} onPress={() => router.push(`/approval/${rec.id}` as any)} />
              ))}
              <Pressable style={s.moreBtn} onPress={() => router.push('/attendance/apply-records' as any)}>
                <Text style={s.moreBtnText}>查看更多</Text>
              </Pressable>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

// ─── 子组件 ─────────────────────────────────────────────────────

function ProcessInstanceRow({
  item,
  onPress,
}: {
  item: ProcessInstanceMyItem;
  onPress: () => void;
}) {
  const status = PROCESS_STATUS[item.status] ?? { label: '未知', color: '#999' };
  const summary = summaryText(item);
  return (
    <Pressable style={s.corrRow} onPress={onPress} android_ripple={{ color: 'rgba(0,0,0,0.06)' }}>
      <View style={s.corrLeft}>
        <Text style={s.corrType} numberOfLines={1}>{item.name}</Text>
        <Text style={s.corrDate}>{formatTime(item.createTime)}</Text>
      </View>
      <View style={s.corrMid}>
        {summary ? <Text style={s.corrReason} numberOfLines={2}>{summary}</Text> : null}
      </View>
      <View style={[s.corrBadge, { backgroundColor: status.color + '18' }]}>
        <Text style={[s.corrBadgeText, { color: status.color }]}>{status.label}</Text>
      </View>
    </Pressable>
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

  // 申请类型网格
  applyGrid: {
    flexDirection: 'row', flexWrap: 'wrap', marginTop: 16, marginBottom: 12,
  },
  applyItem: { width: '20%', alignItems: 'center', marginBottom: 16 },
  applyIcon: {
    width: 48, height: 48, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center', marginBottom: 6,
  },
  applyIconText: { fontSize: 24 },
  applyName: { fontSize: 12, color: '#333' },

  // 空状态
  emptyText: { fontSize: 13, color: '#bbb', textAlign: 'center', paddingVertical: 24 },

  // 补卡记录行
  corrRow: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 12,
    borderBottomWidth: 0.5, borderBottomColor: '#f0f0f0',
  },
  corrLeft: { width: 72 },
  corrType: { fontSize: 13, fontWeight: '500', color: '#333' },
  corrDate: { fontSize: 11, color: '#999', marginTop: 2 },
  corrMid: { flex: 1, paddingHorizontal: 8 },
  corrReason: { fontSize: 13, color: '#666' },
  corrTime: { fontSize: 11, color: '#999', marginTop: 2 },
  corrBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10 },
  corrBadgeText: { fontSize: 11, fontWeight: '600' },

  moreBtn: {
    marginTop: 12,
    paddingVertical: 12,
    alignItems: 'center',
    borderTopWidth: 0.5,
    borderTopColor: '#eee',
  },
  moreBtnText: { fontSize: 14, color: BLUE, fontWeight: '500' },
});
