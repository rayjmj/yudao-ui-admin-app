import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Theme, rpx } from '@/constants/theme';
import { getApprovalDetail, type ApprovalDetail } from '@/src/services/bpm/processInstance';
import { approveTask, rejectTask } from '@/src/services/bpm/task';

function formatTime(s?: string): string {
  if (!s) return '';
  return new Date(s).toLocaleString('zh-CN');
}

// 流程实例状态：与后端 BpmProcessInstanceStatus 一致
const PROCESS_STATUS_MAP: Record<number, string> = {
  0: '草稿',
  1: '审批中',
  2: '审批通过',
  3: '审批不通过',
  4: '已取消',
};

// 节点类型（与 Web NodeType 一致，用于时间线图标颜色）
const NODE_TYPE = { END: 1, START_USER: 10, USER_TASK: 11, TRANSACTOR: 13 } as const;
// 任务状态（与 Web TaskStatusEnum 一致）
const TASK_STATUS = { SKIP: -2, NOT_START: -1, PENDING: 0, RUNNING: 1, APPROVE: 2, REJECT: 3, CANCEL: 4 } as const;
const STATUS_COLOR: Record<number, string> = {
  [TASK_STATUS.SKIP]: '#cccccc',
  [TASK_STATUS.NOT_START]: '#909398',
  [TASK_STATUS.PENDING]: '#00b32a',
  [TASK_STATUS.RUNNING]: '#448ef7',
  [TASK_STATUS.APPROVE]: '#00b32a',
  [TASK_STATUS.REJECT]: '#f46b6c',
  [TASK_STATUS.CANCEL]: '#cccccc',
};
const NODE_TYPE_COLOR: Record<number, string> = {
  [NODE_TYPE.END]: '#909398',
  [NODE_TYPE.START_USER]: '#3f73f7',
  [NODE_TYPE.USER_TASK]: '#3f73f7',
  [NODE_TYPE.TRANSACTOR]: '#3f73f7',
};
/** 根据 name 推断 nodeType（后端未返回时） */
function inferNodeType(node: { name?: string; nodeType?: number }): number {
  if (node.nodeType != null) return node.nodeType;
  const n = (node.name ?? '').trim();
  if (/结束|End/.test(n)) return NODE_TYPE.END;
  if (/发起人|发起/.test(n)) return NODE_TYPE.START_USER;
  if (/审批|办理/.test(n)) return NODE_TYPE.USER_TASK;
  return NODE_TYPE.USER_TASK;
}
/** 节点显示名：审批 -> 审批人 */
function getNodeDisplayName(name?: string): string {
  return name === '审批' ? '审批人' : (name ?? '');
}
/** 取节点时间文案：发起人显示发起时间(startTime)，审批人等显示 endTime/startTime */
function getNodeTimeText(node: { startTime?: string; endTime?: string; name?: string }): string {
  const name = node.name ?? '';
  if (name === '发起人') return node.startTime ? formatTime(node.startTime) : '';
  if (name === '结束' || /^结束$/i.test(name) || name === 'End') return '';
  if (node.endTime) return formatTime(node.endTime);
  if (node.startTime) return formatTime(node.startTime);
  return '';
}

/** 展示所有节点（含发起人、审批、结束），结束节点用于显示流程状态 */
function getDisplayNodes<T extends { name?: string }>(nodes: T[]): T[] {
  return nodes ?? [];
}

// 表单字段英文 key -> 中文标签（仅展示业务核心项，过滤流程引擎内部变量）
const FORM_FIELD_LABELS: Record<string, string> = {
  reason: '事由',
  leaveType: '请假类型',
  startTime: '开始时间',
  endTime: '结束时间',
  remark: '备注项目',
  remarks: '备注项目',
  destination: '出差目的地',
  workDate: '加班日期',
  workHours: '加班时长',
  attendanceDate: '补卡日期',
  correctionTime: '补卡时间',
  type: '类型',
  place: '外出地点',
  correctionType: '补卡类型',
};
// 表单信息展示顺序（备注项目紧接在结束时间后）
const FORM_FIELD_ORDER = [
  'reason', 'leaveType', 'startTime', 'endTime', 'remark', 'remarks',
  'destination', 'workDate', 'workHours', 'attendanceDate', 'correctionTime', 'type', 'place', 'correctionType',
];

// 是否为流程引擎内部变量（不展示）
function isInternalFormKey(key: string): boolean {
  if (!key || key.startsWith('_') || key.startsWith('P_') || key.startsWith('T_')) return true;
  const upper = key.toUpperCase();
  if (upper.includes('PROCESS_') || upper.includes('FLOWABLE') || upper.includes('EXPRESSION')) return true;
  if (upper.includes('ASSIGNEE') || upper.includes('USER_SELECT') || upper.includes('ENABLED')) return true;
  return false;
}

function formatFormValue(val: unknown): string {
  if (val == null) return '';
  if (typeof val === 'object') return JSON.stringify(val);
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}(T|\s)/.test(s)) return formatTime(s);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s; // 日期
  return s;
}

/** 从 formVariables 中筛出可展示的、带中文标签的核心项，按 FORM_FIELD_ORDER 顺序（备注项目在结束时间下） */
function getDisplayFormItems(formVariables: Record<string, unknown>): Array<{ label: string; value: string }> {
  const items: Array<{ label: string; value: string }> = [];
  const seen = new Set<string>();
  for (const key of FORM_FIELD_ORDER) {
    if (seen.has(key)) continue;
    if (!(key in (formVariables ?? {}))) continue;
    if (isInternalFormKey(key)) continue;
    const label = FORM_FIELD_LABELS[key];
    if (!label) continue;
    const value = formatFormValue(formVariables[key]);
    if (value === '') continue;
    seen.add(key);
    items.push({ label, value });
  }
  for (const [key, val] of Object.entries(formVariables ?? {})) {
    if (seen.has(key)) continue;
    if (isInternalFormKey(key)) continue;
    const label = FORM_FIELD_LABELS[key];
    if (!label) continue;
    const value = formatFormValue(val);
    if (value === '') continue;
    items.push({ label, value });
  }
  return items;
}

export default function ApprovalDetailScreen() {
  const { id, taskId } = useLocalSearchParams<{ id: string; taskId?: string }>();
  const router = useRouter();
  const [detail, setDetail] = useState<ApprovalDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setError(null);
    setLoading(true);
    try {
      const data = await getApprovalDetail({
        processInstanceId: id,
        taskId: taskId ?? undefined,
      });
      setDetail(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败');
    } finally {
      setLoading(false);
    }
  }, [id, taskId]);

  React.useEffect(() => {
    load();
  }, [load]);

  const insets = useSafeAreaInsets();

  const handleApprove = async () => {
    const todo = detail?.todoTask;
    if (!todo?.id) return;
    setSubmitting(true);
    try {
      await approveTask({ id: todo.id, reason: reason.trim() || undefined });
      Alert.alert('成功', '审批通过', [{ text: '确定', onPress: () => router.back() }]);
    } catch (e) {
      Alert.alert('失败', e instanceof Error ? e.message : '提交失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async () => {
    const todo = detail?.todoTask;
    if (!todo?.id) return;
    setSubmitting(true);
    try {
      await rejectTask({ id: todo.id, reason: reason.trim() || undefined });
      Alert.alert('成功', '已拒绝', [{ text: '确定', onPress: () => router.back() }]);
    } catch (e) {
      Alert.alert('失败', e instanceof Error ? e.message : '提交失败');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !detail) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={Theme.primary} />
      </View>
    );
  }
  if (error || !detail) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{error ?? '无数据'}</Text>
        <Pressable style={styles.retryBtn} onPress={load}>
          <Text style={styles.retryText}>重试</Text>
        </Pressable>
      </View>
    );
  }

  const { processInstance, processDefinition, activityNodes, todoTask } = detail;
  const canOperate = !!todoTask?.id;

  return (
    <View style={styles.page}>
      <View style={[styles.safeTop, { height: insets.top }]} />
      <View style={styles.header}>
        <Pressable style={styles.headerBack} onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.headerBackIcon}>{'‹'}</Text>
        </Pressable>
        <Text style={styles.headerTitle}>审批详情</Text>
        <View style={styles.headerRight} />
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.card}>
          <Text style={styles.title}>{processInstance.name}</Text>
          <View style={styles.meta}>
            <Text style={styles.metaText}>
              {processInstance.startUser?.nickname ?? ''} · {formatTime(processInstance.startTime ?? '')} 提交
            </Text>
            {processInstance.status != null && (
              <Text style={styles.statusBadge}>
                {PROCESS_STATUS_MAP[processInstance.status] ?? '未知'}
              </Text>
            )}
          </View>
        </View>
        {processInstance.formVariables && (() => {
          const formItems = getDisplayFormItems(processInstance.formVariables as Record<string, unknown>);
          if (formItems.length === 0) return null;
          return (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>表单信息</Text>
              {formItems.map((item, index) => (
                <View key={index} style={styles.formRow}>
                  <Text style={styles.formLabel}>{item.label}</Text>
                  <Text style={styles.formValue}>{item.value}</Text>
                </View>
              ))}
            </View>
          );
        })()}
        {(() => {
          const displayNodes = getDisplayNodes(activityNodes ?? []);
          if (displayNodes.length === 0) return null;
          const statusShowBadge: number[] = [TASK_STATUS.NOT_START, TASK_STATUS.PENDING, TASK_STATUS.RUNNING];
          const isEndNode = (n: { name?: string }) => (n.name ?? '') === '结束' || /^结束$/i.test(n.name ?? '') || (n.name ?? '') === 'End';
          return (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>审批进度</Text>
              {displayNodes.map((node, index) => {
                const nodeType = inferNodeType(node);
                const endNode = isEndNode(node);
                const status = node.status ?? TASK_STATUS.NOT_START;
                const dotColor = NODE_TYPE_COLOR[nodeType] ?? '#3f73f7';
                const statusColor = STATUS_COLOR[status] ?? '#909398';
                const isLast = index === displayNodes.length - 1;
                const assignees = node.tasks?.map((t) => t.assigneeUser?.nickname ?? '').filter(Boolean) ?? [];
                const timeText = getNodeTimeText(node);
                return (
                  <View key={String(node.id)} style={styles.timelineItem}>
                    <View style={styles.timelineLeft}>
                      {index > 0 && <View style={styles.timelineLineSegment} />}
                      <View style={styles.timelineDotWrap}>
                        <View style={[styles.timelineDot, { backgroundColor: dotColor }]} />
                        {!endNode && statusShowBadge.includes(status) && (
                          <View style={[styles.timelineBadge, { backgroundColor: statusColor }]}>
                            <Text style={styles.timelineBadgeText}>
                              {status === TASK_STATUS.NOT_START ? '○' : '⋯'}
                            </Text>
                          </View>
                        )}
                        {!endNode && (status === TASK_STATUS.APPROVE || status === TASK_STATUS.REJECT) && (
                          <View style={[styles.timelineBadge, { backgroundColor: statusColor }]}>
                            <Text style={styles.timelineBadgeText}>{status === TASK_STATUS.APPROVE ? '✓' : '×'}</Text>
                          </View>
                        )}
                        {endNode && (
                          <View style={[styles.timelineBadge, { backgroundColor: '#909398' }]}>
                            <Text style={styles.timelineBadgeText}>◆</Text>
                          </View>
                        )}
                      </View>
                      {!isLast && <View style={styles.timelineLineSegment} />}
                    </View>
                    <View style={styles.timelineContent}>
                      <View style={styles.timelineHead}>
                        <Text style={styles.timelineName}>{getNodeDisplayName(node.name)}</Text>
                        {timeText ? <Text style={styles.timelineTime}>{timeText}</Text> : null}
                      </View>
                      <View style={styles.timelinePills}>
                        {endNode ? null : assignees.length > 0 ? (
                          assignees.map((nick, i) => (
                            <View key={i} style={styles.timelinePill}>
                              <Text style={styles.timelinePillText}>{nick}</Text>
                            </View>
                          ))
                        ) : (
                          <Text style={styles.timelinePillPlaceholder}>-</Text>
                        )}
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          );
        })()}
        {canOperate && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>审批意见</Text>
            <TextInput
              style={styles.input}
              placeholder="选填"
              placeholderTextColor={Theme.textPlaceholder}
              value={reason}
              onChangeText={setReason}
              multiline
              numberOfLines={3}
            />
            <View style={styles.actions}>
              <Pressable
                style={[styles.btn, styles.btnApprove]}
                onPress={handleApprove}
                disabled={submitting}
              >
                {submitting ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.btnText}>通过</Text>}
              </Pressable>
              <Pressable
                style={[styles.btn, styles.btnReject]}
                onPress={handleReject}
                disabled={submitting}
              >
                <Text style={styles.btnText}>拒绝</Text>
              </Pressable>
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Theme.bgPage },
  safeTop: { backgroundColor: '#fff' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: '#eee',
  },
  headerBack: { width: 36, justifyContent: 'center' },
  headerBackIcon: { fontSize: 30, color: '#333', marginTop: -2 },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '600', color: '#333' },
  headerRight: { width: 36 },
  scroll: { flex: 1 },
  scrollContent: { padding: rpx(24), paddingBottom: rpx(60) },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { fontSize: rpx(28), color: '#c00', marginBottom: rpx(24) },
  retryBtn: { paddingHorizontal: rpx(32), paddingVertical: rpx(16), backgroundColor: Theme.primary, borderRadius: rpx(8) },
  retryText: { color: '#fff', fontSize: rpx(28) },
  card: { backgroundColor: Theme.bgWhite, borderRadius: rpx(12), padding: rpx(32), marginBottom: rpx(24) },
  title: { fontSize: rpx(34), fontWeight: '600', color: Theme.textPrimary, marginBottom: rpx(16) },
  meta: { marginBottom: rpx(8), flexDirection: 'row', alignItems: 'center', gap: rpx(12), flexWrap: 'wrap' },
  metaText: { fontSize: rpx(24), color: Theme.textSecondary },
  statusBadge: { fontSize: rpx(22), color: Theme.primary, fontWeight: '500' },
  sectionTitle: { fontSize: rpx(26), color: Theme.textSecondary, marginBottom: rpx(16) },
  formRow: { flexDirection: 'row', marginBottom: rpx(12), flexWrap: 'wrap' },
  formLabel: { width: '30%', fontSize: rpx(26), color: Theme.textSecondary },
  formValue: { flex: 1, fontSize: rpx(26), color: Theme.textPrimary },
  timelineItem: { flexDirection: 'row', marginBottom: rpx(8), minHeight: rpx(56) },
  timelineLeft: { width: rpx(56), alignSelf: 'stretch', flexDirection: 'column', alignItems: 'center' },
  timelineLineSegment: { width: 2, flex: 1, minHeight: 12, backgroundColor: '#eee' },
  timelineDotWrap: { width: rpx(56), height: rpx(56), alignItems: 'center', justifyContent: 'center', position: 'relative' },
  timelineDot: { width: rpx(32), height: rpx(32), borderRadius: rpx(16), borderWidth: 1, borderColor: '#dedede' },
  timelineBadge: { position: 'absolute', right: -2, bottom: -2, width: rpx(18), height: rpx(18), borderRadius: rpx(9), alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff' },
  timelineBadgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  timelineContent: { flex: 1, paddingLeft: rpx(8), justifyContent: 'center' },
  timelineHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: rpx(8) },
  timelineName: { fontSize: rpx(28), fontWeight: '600', color: Theme.textPrimary },
  timelineTime: { fontSize: rpx(22), color: '#a5a5a5' },
  timelinePills: { flexDirection: 'row', flexWrap: 'wrap', gap: rpx(8) },
  timelinePill: { backgroundColor: '#f0f0f0', paddingVertical: rpx(6), paddingHorizontal: rpx(14), borderRadius: rpx(20) },
  timelinePillText: { fontSize: rpx(24), color: Theme.textPrimary },
  timelinePillPlaceholder: { fontSize: rpx(24), color: Theme.textSecondary },
  timelineStatusText: { fontSize: rpx(24), color: Theme.textPrimary, fontWeight: '500' },
  input: { borderWidth: 1, borderColor: Theme.border, borderRadius: rpx(8), padding: rpx(24), fontSize: rpx(28), color: Theme.textPrimary, minHeight: rpx(120), textAlignVertical: 'top' },
  actions: { flexDirection: 'row', marginTop: rpx(24), gap: rpx(24) },
  btn: { flex: 1, height: rpx(88), borderRadius: rpx(8), alignItems: 'center', justifyContent: 'center' },
  btnApprove: { backgroundColor: Theme.primary },
  btnReject: { backgroundColor: '#ee0a24' },
  btnText: { color: '#fff', fontSize: rpx(30), fontWeight: '600' },
});
