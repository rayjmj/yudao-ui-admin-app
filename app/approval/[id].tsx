import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Modal,
  FlatList,
} from 'react-native';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme, ApprovalTheme, rpx } from '@/constants/theme';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { IconIon } from '@/src/platform/IconIon';
import { getApprovalDetail, cancelProcessInstanceByStartUser, type ApprovalDetail } from '@/src/services/bpm/processInstance';
import {
  approveTask,
  rejectTask,
  copyTask,
  transferTask,
  delegateTask,
  signCreateTask,
  returnTask,
  getTaskListByReturn,
} from '@/src/services/bpm/task';
import { getSimpleUserList, type SystemUserVO } from '@/src/services/systemUser';
import { getUserId } from '@/src/store/auth';

function formatTime(s?: string): string {
  if (!s) return '';
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  const pad = (n: number) => n < 10 ? '0' + n : String(n);
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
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
  [NODE_TYPE.START_USER]: ApprovalTheme.primary,
  [NODE_TYPE.USER_TASK]: ApprovalTheme.primary,
  [NODE_TYPE.TRANSACTOR]: ApprovalTheme.primary,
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

/** 更多菜单中「操作按钮」的 key、默认文案与图标（与 Web 端流程节点操作按钮配置对应） */
const MORE_OPERATION_DEFAULTS: Record<string, { label: string; icon: string }> = {
  reject: { label: '拒绝', icon: 'close-circle-outline' },
  copy: { label: '抄送', icon: 'copy-outline' },
  transfer: { label: '转办', icon: 'swap-horizontal-outline' },
  delegate: { label: '委派', icon: 'person-outline' },
  sign: { label: '加签', icon: 'person-add-outline' },
  return: { label: '退回', icon: 'arrow-undo-outline' },
};
const MORE_OPERATION_ORDER: (keyof typeof MORE_OPERATION_DEFAULTS)[] = ['reject', 'copy', 'transfer', 'delegate', 'sign', 'return'];

/** yudao-cloud 后端 buttonsSetting 的 Integer id 与 App 操作 key 的对应（1=通过由底部主按钮处理，不在此列） */
const BACKEND_BUTTON_ID_TO_APP_KEY: Record<number, keyof typeof MORE_OPERATION_DEFAULTS> = {
  2: 'reject',
  3: 'copy',
  4: 'transfer',
  5: 'delegate',
  6: 'sign',
  7: 'return',
};

function isBackendButtonsFormat(buttonsSetting: Record<string, unknown>): boolean {
  const keys = Object.keys(buttonsSetting);
  if (keys.length === 0) return false;
  return keys.every((k) => /^\d+$/.test(k));
}

/** 根据 Web 端下发的 buttonsSetting 生成更多菜单中的操作项（仅包含启用项，使用配置的显示名称或默认） */
function buildMoreOperationItems(buttonsSetting: NonNullable<ApprovalDetail['todoTask']>['buttonsSetting']): Array<{ key: keyof typeof MORE_OPERATION_DEFAULTS; label: string; icon: string }> {
  if (!buttonsSetting) {
    return MORE_OPERATION_ORDER.map((key) => ({ key, ...MORE_OPERATION_DEFAULTS[key] }));
  }
  if (Array.isArray(buttonsSetting)) {
    return buttonsSetting
      .filter((item) => item.enabled !== false)
      .map((item) => {
        const key = item.key as keyof typeof MORE_OPERATION_DEFAULTS;
        const def = MORE_OPERATION_DEFAULTS[key];
        return def ? { key, label: item.label ?? def.label, icon: def.icon } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x != null);
  }
  // 后端格式：key 为 "1"～"7"，value 为 { displayName?, enable? }
  if (isBackendButtonsFormat(buttonsSetting as Record<string, unknown>)) {
    const out: Array<{ key: keyof typeof MORE_OPERATION_DEFAULTS; label: string; icon: string }> = [];
    for (const idStr of Object.keys(buttonsSetting).sort((a, b) => Number(a) - Number(b))) {
      const id = Number(idStr);
      const appKey = BACKEND_BUTTON_ID_TO_APP_KEY[id];
      if (appKey == null) continue; // 1=通过 等不展示在更多里
      const conf = buttonsSetting[idStr] as { displayName?: string; enable?: boolean };
      if (conf && conf.enable === false) continue;
      const def = MORE_OPERATION_DEFAULTS[appKey];
      if (def) out.push({ key: appKey, label: conf?.displayName ?? def.label, icon: def.icon });
    }
    return out.length > 0 ? out : MORE_OPERATION_ORDER.map((key) => ({ key, ...MORE_OPERATION_DEFAULTS[key] }));
  }
  // App 扩展格式：key 为 reject/copy/...
  const out: Array<{ key: keyof typeof MORE_OPERATION_DEFAULTS; label: string; icon: string }> = [];
  for (const key of MORE_OPERATION_ORDER) {
    const conf = buttonsSetting[key] as { enabled?: boolean; label?: string } | undefined;
    if (conf && conf.enabled === false) continue;
    const def = MORE_OPERATION_DEFAULTS[key];
    if (def) out.push({ key, label: conf?.label ?? def.label, icon: def.icon });
  }
  return out;
}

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
  const { id, taskId } = useAppLocalSearchParams<{ id: string; taskId?: string }>();
  const router = useAppRouter();
  const [detail, setDetail] = useState<ApprovalDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  // 操作弹窗：抄送 / 转办 / 委派 / 加签 / 退回
  const [actionModal, setActionModal] = useState<
    null | 'copy' | 'transfer' | 'delegate' | 'sign' | 'return'
  >(null);
  const [userList, setUserList] = useState<SystemUserVO[]>([]);
  const [userListLoading, setUserListLoading] = useState(false);
  const [returnNodes, setReturnNodes] = useState<{ taskDefinitionKey: string; name: string }[]>([]);
  const [returnNodesLoading, setReturnNodesLoading] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [selectedUserIds, setSelectedUserIds] = useState<Set<number>>(new Set());
  const [signType, setSignType] = useState<'before' | 'after'>('after');
  const [returnTargetKey, setReturnTargetKey] = useState<string | null>(null);
  const [modalReason, setModalReason] = useState('');
  const [actionSubmitting, setActionSubmitting] = useState(false);
  const [formExpanded, setFormExpanded] = useState(false);
  const [moreMenuVisible, setMoreMenuVisible] = useState(false);
  const [cancelModalVisible, setCancelModalVisible] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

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
  const todoId = detail?.todoTask?.id ?? null;

  // 打开抄送/转办/委派/加签时拉取用户列表
  useEffect(() => {
    if (!actionModal) return;
    if (actionModal === 'return') {
      if (!todoId) return;
      setReturnNodesLoading(true);
      setReturnNodes([]);
      getTaskListByReturn(todoId)
        .then((list) => setReturnNodes(Array.isArray(list) ? list : []))
        .catch(() => setReturnNodes([]))
        .finally(() => setReturnNodesLoading(false));
      return;
    }
    setUserListLoading(true);
    getSimpleUserList()
      .then(setUserList)
      .catch(() => setUserList([]))
      .finally(() => setUserListLoading(false));
  }, [actionModal, todoId]);

  const closeActionModal = useCallback(() => {
    setActionModal(null);
    setSelectedUserId(null);
    setSelectedUserIds(new Set());
    setReturnTargetKey(null);
    setModalReason('');
  }, []);

  const handleCopy = async () => {
    if (!todoId || !selectedUserId) {
      Alert.alert('提示', '请选择抄送人');
      return;
    }
    setActionSubmitting(true);
    try {
      await copyTask({ id: todoId, copyUserIds: [selectedUserId], copyReason: modalReason.trim() || undefined });
      closeActionModal();
      Alert.alert('成功', '已抄送', [{ text: '确定', onPress: () => load() }]);
    } catch (e) {
      Alert.alert('失败', e instanceof Error ? e.message : '抄送失败');
    } finally {
      setActionSubmitting(false);
    }
  };

  const handleTransfer = async () => {
    if (!todoId || selectedUserId == null) {
      Alert.alert('提示', '请选择转办人');
      return;
    }
    setActionSubmitting(true);
    try {
      await transferTask({ id: todoId, assigneeUserId: selectedUserId, reason: modalReason.trim() || undefined });
      closeActionModal();
      Alert.alert('成功', '已转办', [{ text: '确定', onPress: () => router.back() }]);
    } catch (e) {
      Alert.alert('失败', e instanceof Error ? e.message : '转办失败');
    } finally {
      setActionSubmitting(false);
    }
  };

  const handleDelegate = async () => {
    if (!todoId || selectedUserId == null) {
      Alert.alert('提示', '请选择委派接收人');
      return;
    }
    setActionSubmitting(true);
    try {
      await delegateTask({ id: todoId, delegateUserId: selectedUserId, reason: modalReason.trim() || undefined });
      closeActionModal();
      Alert.alert('成功', '已委派', [{ text: '确定', onPress: () => router.back() }]);
    } catch (e) {
      Alert.alert('失败', e instanceof Error ? e.message : '委派失败');
    } finally {
      setActionSubmitting(false);
    }
  };

  const handleSign = async () => {
    if (!todoId || selectedUserIds.size === 0) {
      Alert.alert('提示', '请选择加签人');
      return;
    }
    setActionSubmitting(true);
    try {
      await signCreateTask({
        id: todoId,
        type: signType,
        reason: modalReason.trim() || undefined,
        userIds: Array.from(selectedUserIds),
      });
      closeActionModal();
      Alert.alert('成功', '已加签', [{ text: '确定', onPress: () => load() }]);
    } catch (e) {
      Alert.alert('失败', e instanceof Error ? e.message : '加签失败');
    } finally {
      setActionSubmitting(false);
    }
  };

  const handleReturn = async () => {
    if (!todoId || !returnTargetKey) {
      Alert.alert('提示', '请选择退回节点');
      return;
    }
    if (!modalReason.trim()) {
      Alert.alert('提示', '请输入退回理由');
      return;
    }
    setActionSubmitting(true);
    try {
      await returnTask({ id: todoId, reason: modalReason.trim(), targetTaskDefinitionKey: returnTargetKey });
      closeActionModal();
      Alert.alert('成功', '已退回', [{ text: '确定', onPress: () => router.back() }]);
    } catch (e) {
      Alert.alert('失败', e instanceof Error ? e.message : '退回失败');
    } finally {
      setActionSubmitting(false);
    }
  };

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

  const onRejectPress = () => {
    Alert.alert('确认驳回', '驳回申请流程将终止', [
      { text: '取消', style: 'cancel' },
      { text: '确认驳回', style: 'destructive', onPress: handleReject },
    ]);
  };

  const handleCancelByStartUser = async () => {
    if (!id || !cancelReason.trim()) {
      Alert.alert('提示', '请输入取消理由');
      return;
    }
    setCancelling(true);
    try {
      await cancelProcessInstanceByStartUser(id, cancelReason.trim());
      setCancelModalVisible(false);
      setCancelReason('');
      Alert.alert('成功', '流程已取消', [{ text: '确定', onPress: () => router.back() }]);
    } catch (e) {
      Alert.alert('失败', e instanceof Error ? e.message : '取消失败');
    } finally {
      setCancelling(false);
    }
  };

  if (loading && !detail) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={ApprovalTheme.primary} />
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
  const status = processInstance?.status;
  const isApproving = status === 1;
  const currentUserId = getUserId();
  const isStartUser =
    currentUserId != null &&
    processInstance?.startUser?.id != null &&
    String(processInstance.startUser.id) === String(currentUserId);
  const canCancelAsStartUser = isApproving && !!isStartUser;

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
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, canOperate && { paddingBottom: rpx(120) + insets.bottom }]}
      >
        {/* 顶部卡片：标题 + 元信息 + 表单信息（前几项展开，其余折叠） */}
        <View style={styles.card}>
          <View style={styles.titleRow}>
            <Text style={styles.title} numberOfLines={2}>{processInstance?.name ?? ''}</Text>
            {processInstance?.status != null && (
              <View style={styles.statusTag}>
                <Text style={styles.statusTagText}>{PROCESS_STATUS_MAP[processInstance.status] ?? '未知'}</Text>
              </View>
            )}
          </View>
          <Text style={styles.metaText}>
            {processInstance?.startUser?.nickname ?? ''} · {formatTime(processInstance?.startTime ?? '')} 提交
          </Text>
          {processInstance?.formVariables && (() => {
            const formItems = getDisplayFormItems(processInstance.formVariables as Record<string, unknown>);
            if (formItems.length === 0) return null;
            const showCount = formExpanded ? formItems.length : Math.min(4, formItems.length);
            const hasMore = formItems.length > 4;
            return (
              <>
                {formItems.slice(0, showCount).map((item, index) => (
                  <View key={index} style={styles.formRow}>
                    <Text style={styles.formLabel}>{item.label}</Text>
                    <Text style={styles.formValue}>{item.value}</Text>
                  </View>
                ))}
                {hasMore && (
                  <Pressable
                    style={styles.expandRow}
                    onPress={() => setFormExpanded((v) => !v)}
                  >
                    <Text style={styles.expandText}>{formExpanded ? '收起' : '查看更多信息'}</Text>
                    <Text style={[styles.expandArrow, formExpanded && styles.expandArrowUp]}>{'▼'}</Text>
                  </Pressable>
                )}
              </>
            );
          })()}
        </View>
        {/* 审批流程：详细状态样式，待XX审批/已审批 + 审批人、时间、同意/拒绝 */}
        {(() => {
          const displayNodes = getDisplayNodes(activityNodes ?? []);
          if (displayNodes.length === 0) return null;
          const isEndNode = (n: { name?: string }) => (n.name ?? '') === '结束' || /^结束$/i.test(n.name ?? '') || (n.name ?? '') === 'End';
          const isPending = (s: number) => s === TASK_STATUS.NOT_START || s === TASK_STATUS.PENDING || s === TASK_STATUS.RUNNING;
          return (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>审批进度</Text>
              {displayNodes.map((node, index) => {
                const nodeType = inferNodeType(node);
                const endNode = isEndNode(node);
                const isLast = index === displayNodes.length - 1;
                const status = node.status ?? TASK_STATUS.NOT_START;
                const assignees = node.tasks?.map((t) => t.assigneeUser?.nickname ?? '').filter(Boolean) ?? [];
                const assigneeNames = assignees.length > 0 ? assignees.join('、') : '-';
                const timeText = getNodeTimeText(node);
                const firstTask = node.tasks?.[0];
                const done = status === TASK_STATUS.APPROVE || status === TASK_STATUS.REJECT;
                const dotColor = endNode ? '#909398' : isPending(status) ? '#ff9500' : done ? '#34c759' : (NODE_TYPE_COLOR[nodeType] ?? '#3f73f7');
                return (
                  <View key={String(node.id)} style={styles.timelineItem}>
                    <View style={styles.timelineLeft}>
                      {index > 0 && <View style={styles.timelineLineSegment} />}
                      <View style={styles.timelineDotWrap}>
                        <View style={[styles.timelineDot, { backgroundColor: dotColor }]} />
                      </View>
                      {!isLast && <View style={styles.timelineLineSegment} />}
                    </View>
                    <View style={styles.timelineContent}>
                      <Text style={styles.timelineName}>{getNodeDisplayName(node.name)}</Text>
                      {endNode ? null : isPending(status) ? (
                        <Text style={styles.timelineStatusPending}>待 {assigneeNames} 审批</Text>
                      ) : done ? (
                        <>
                          <Text style={styles.timelineStatusDone}>已审批</Text>
                          {firstTask && (
                            <View style={styles.timelineApprover}>
                              <Text style={styles.timelineApproverName}>
                                {firstTask.assigneeUser?.nickname ?? ''} {timeText ? ` · ${timeText}` : ''}
                              </Text>
                              <Text style={[styles.timelineResult, status === TASK_STATUS.APPROVE ? styles.timelineResultApprove : styles.timelineResultReject]}>
                                {status === TASK_STATUS.APPROVE ? '同意' : '拒绝'}
                              </Text>
                            </View>
                          )}
                        </>
                      ) : (
                        assigneeNames !== '-' && <Text style={styles.timelinePillPlaceholder}>{assigneeNames}</Text>
                      )}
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
            <SafeTextInput
              style={styles.opinionInput}
              placeholder="请输入审批意见（选填）"
              placeholderTextColor={Theme.textPlaceholder}
              value={reason}
              onChangeText={setReason}
              multiline
              numberOfLines={3}
            />
          </View>
        )}
        {!canOperate && isApproving && (
          <View style={styles.card}>
            <Text style={styles.hintText}>
              当前无需您审批。若该流程的待办在您名下，请从「我审批的」→「待办」进入即可显示通过/拒绝等操作。
            </Text>
          </View>
        )}
      </ScrollView>

      {/* 底部固定操作栏：左「更多」；驳回、同意等宽（同一 flex 容器内各占 50%） */}
      {canOperate && (
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + rpx(16), paddingLeft: insets.left + rpx(24), paddingRight: insets.right + rpx(24) }]}>
          <Pressable style={styles.moreBtn} onPress={() => setMoreMenuVisible(true)}>
            <Text style={styles.moreBtnIcon}>☰</Text>
            <Text style={styles.moreBtnText}>更多</Text>
          </Pressable>
          <View style={styles.twoBtnRow}>
            <Pressable
              style={[styles.rejectBtn, submitting && styles.rejectBtnDisabled]}
              onPress={onRejectPress}
              disabled={submitting}
            >
              <IconIon name="close-circle" size={rpx(36)} color="#ee0a24" style={styles.rejectBtnIcon} />
              <Text style={styles.rejectBtnText}>驳回</Text>
            </Pressable>
            <Pressable
              style={[styles.approveBtn, submitting && styles.approveBtnDisabled]}
              onPress={handleApprove}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <>
                  <IconIon name="checkmark-circle" size={rpx(36)} color="#fff" style={styles.approveBtnIcon} />
                  <Text style={styles.approveBtnText}>同意</Text>
                </>
              )}
            </Pressable>
          </View>
        </View>
      )}

      {/* 更多菜单：发起讨论(顶)、拒绝/抄送/转办/委派/加签/退回、发起人可撤销时显示「撤销」；底部「取消」仅关闭弹窗 */}
      <Modal visible={moreMenuVisible} animationType="none" transparent onRequestClose={() => setMoreMenuVisible(false)}>
        <View style={styles.moreOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setMoreMenuVisible(false)} />
          <View style={[styles.moreSheet, { paddingBottom: insets.bottom + rpx(24) }]}>
            {/* 发起讨论：进入与发起人的单聊 */}
            <Pressable
              style={styles.moreItem}
              onPress={() => {
                setMoreMenuVisible(false);
                const startUser = processInstance?.startUser;
                if (startUser?.id != null) {
                  router.push({
                    pathname: '/im/room/new',
                    params: {
                      roomType: 'd',
                      name: startUser.nickname || '会话',
                      otherUserId: String(startUser.id),
                    },
                  } as any);
                } else {
                  Alert.alert('提示', '无法获取发起人信息');
                }
              }}
            >
              <IconIon name="chatbubble-outline" size={rpx(36)} color={Theme.textSecondary} style={styles.moreItemIcon} />
              <Text style={styles.moreItemText}>发起讨论</Text>
            </Pressable>
            {[
              ...(canCancelAsStartUser
                ? [{ key: 'cancel' as const, label: '撤销', icon: 'trash-outline' as const }]
                : []),
              ...buildMoreOperationItems(todoTask?.buttonsSetting),
            ].map(({ key, label, icon }) => (
              <Pressable
                key={key}
                style={styles.moreItem}
                onPress={() => {
                  setMoreMenuVisible(false);
                  if (key === 'cancel') setCancelModalVisible(true);
                  else if (key === 'reject') onRejectPress();
                  else setActionModal(key as 'copy' | 'transfer' | 'delegate' | 'sign' | 'return');
                }}
              >
                <IconIon name={icon} size={rpx(36)} color={Theme.textSecondary} style={styles.moreItemIcon} />
                <Text style={styles.moreItemText}>{label}</Text>
              </Pressable>
            ))}
            <View style={styles.moreItemDivider} />
            <Pressable style={styles.moreItemClose} onPress={() => setMoreMenuVisible(false)}>
              <Text style={styles.moreItemCloseText}>取消</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* 发起人取消流程弹窗 */}
      <Modal
        visible={cancelModalVisible}
        animationType="none"
        transparent
        onRequestClose={() => setCancelModalVisible(false)}
      >
        <View style={styles.moreOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setCancelModalVisible(false)} />
          <View style={[styles.modalBox, { marginHorizontal: rpx(32), paddingBottom: insets.bottom + rpx(24) }]}>
            <Text style={styles.modalTitle}>发起人取消</Text>
            <Text style={styles.modalLabel}>取消理由（必填）</Text>
            <SafeTextInput
              style={styles.modalInput}
              placeholder="请输入取消理由"
              placeholderTextColor={Theme.textPlaceholder}
              value={cancelReason}
              onChangeText={setCancelReason}
              multiline
              numberOfLines={2}
            />
            <View style={styles.modalActions}>
              <Pressable style={[styles.modalBtn, styles.modalBtnCancel]} onPress={() => setCancelModalVisible(false)}>
                <Text style={styles.modalBtnCancelText}>取消</Text>
              </Pressable>
              <Pressable
                style={[styles.modalBtn, styles.modalBtnSubmit]}
                onPress={handleCancelByStartUser}
                disabled={cancelling}
              >
                {cancelling ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.modalBtnSubmitText}>提交</Text>}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* 抄送/转办/委派/加签/退回 弹窗 */}
      <Modal
        visible={!!actionModal}
        animationType="slide"
        transparent
        onRequestClose={closeActionModal}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { paddingBottom: insets.bottom + rpx(24) }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {actionModal === 'copy' && '抄送'}
                {actionModal === 'transfer' && '转办'}
                {actionModal === 'delegate' && '委派'}
                {actionModal === 'sign' && '加签'}
                {actionModal === 'return' && '退回'}
              </Text>
              <Pressable onPress={closeActionModal} hitSlop={12}>
                <Text style={styles.modalClose}>关闭</Text>
              </Pressable>
            </View>
            {actionModal === 'sign' && (
              <View style={styles.signTypeRow}>
                <Pressable
                  style={[styles.signTypeBtn, signType === 'before' && styles.signTypeBtnActive]}
                  onPress={() => setSignType('before')}
                >
                  <Text style={[styles.signTypeText, signType === 'before' && styles.signTypeTextActive]}>向前加签</Text>
                </Pressable>
                <Pressable
                  style={[styles.signTypeBtn, signType === 'after' && styles.signTypeBtnActive]}
                  onPress={() => setSignType('after')}
                >
                  <Text style={[styles.signTypeText, signType === 'after' && styles.signTypeTextActive]}>向后加签</Text>
                </Pressable>
              </View>
            )}
            {(actionModal === 'copy' || actionModal === 'transfer' || actionModal === 'delegate') && (
              <View style={styles.modalListWrap}>
                {userListLoading ? (
                  <ActivityIndicator size="small" color={ApprovalTheme.primary} style={styles.modalLoader} />
                ) : (
                  <FlatList
                    data={userList}
                    keyExtractor={(item) => String(item.id)}
                    style={styles.modalList}
                    renderItem={({ item }) => {
                      const selected = selectedUserId === item.id;
                      return (
                        <Pressable
                          style={[styles.modalRow, selected && styles.modalRowSelected]}
                          onPress={() => setSelectedUserId(item.id)}
                        >
                          <Text style={styles.modalRowName}>{item.nickname ?? item.username}</Text>
                          {selected && <Text style={styles.modalRowCheck}>✓</Text>}
                        </Pressable>
                      );
                    }}
                  />
                )}
              </View>
            )}
            {actionModal === 'sign' && (
              <View style={styles.modalListWrap}>
                {userListLoading ? (
                  <ActivityIndicator size="small" color={ApprovalTheme.primary} style={styles.modalLoader} />
                ) : (
                  <FlatList
                    data={userList}
                    keyExtractor={(item) => String(item.id)}
                    style={styles.modalList}
                    renderItem={({ item }) => {
                      const selected = selectedUserIds.has(item.id);
                      return (
                        <Pressable
                          style={[styles.modalRow, selected && styles.modalRowSelected]}
                          onPress={() => {
                            setSelectedUserIds((prev) => {
                              const next = new Set(prev);
                              if (next.has(item.id)) next.delete(item.id);
                              else next.add(item.id);
                              return next;
                            });
                          }}
                        >
                          <Text style={styles.modalRowName}>{item.nickname ?? item.username}</Text>
                          {selected && <Text style={styles.modalRowCheck}>✓</Text>}
                        </Pressable>
                      );
                    }}
                  />
                )}
              </View>
            )}
            {actionModal === 'return' && (
              <View style={styles.modalListWrap}>
                {returnNodesLoading ? (
                  <ActivityIndicator size="small" color={ApprovalTheme.primary} style={styles.modalLoader} />
                ) : returnNodes.length === 0 ? (
                  <Text style={styles.modalEmpty}>无可退回节点</Text>
                ) : (
                  <FlatList
                    data={returnNodes}
                    keyExtractor={(item) => item.taskDefinitionKey}
                    style={styles.modalList}
                    renderItem={({ item }) => {
                      const selected = returnTargetKey === item.taskDefinitionKey;
                      return (
                        <Pressable
                          style={[styles.modalRow, selected && styles.modalRowSelected]}
                          onPress={() => setReturnTargetKey(item.taskDefinitionKey)}
                        >
                          <Text style={styles.modalRowName}>{item.name || item.taskDefinitionKey}</Text>
                          {selected && <Text style={styles.modalRowCheck}>✓</Text>}
                        </Pressable>
                      );
                    }}
                  />
                )}
              </View>
            )}
            <Text style={styles.modalLabel}>
              {actionModal === 'return' ? '退回理由（必填）' : '意见（选填）'}
            </Text>
            <SafeTextInput
              style={styles.modalInput}
              placeholder={actionModal === 'return' ? '请输入退回理由' : '选填'}
              placeholderTextColor={Theme.textPlaceholder}
              value={modalReason}
              onChangeText={setModalReason}
              multiline
              numberOfLines={2}
            />
            <View style={styles.modalActions}>
              <Pressable style={[styles.modalBtn, styles.modalBtnCancel]} onPress={closeActionModal}>
                <Text style={styles.modalBtnCancelText}>取消</Text>
              </Pressable>
              <Pressable
                style={[styles.modalBtn, styles.modalBtnSubmit]}
                onPress={() => {
                  if (actionModal === 'copy') handleCopy();
                  else if (actionModal === 'transfer') handleTransfer();
                  else if (actionModal === 'delegate') handleDelegate();
                  else if (actionModal === 'sign') handleSign();
                  else if (actionModal === 'return') handleReturn();
                }}
                disabled={actionSubmitting}
              >
                {actionSubmitting ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.modalBtnSubmitText}>提交</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: ApprovalTheme.bgPage },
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
  retryBtn: { paddingHorizontal: rpx(32), paddingVertical: rpx(16), backgroundColor: ApprovalTheme.primary, borderRadius: rpx(8) },
  retryText: { color: '#fff', fontSize: rpx(28) },
  card: { backgroundColor: Theme.bgWhite, borderRadius: rpx(12), padding: rpx(32), marginBottom: rpx(24), borderLeftWidth: 4, borderLeftColor: ApprovalTheme.primary, shadowColor: ApprovalTheme.primary, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 6, elevation: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: rpx(16), marginBottom: rpx(8) },
  title: { flex: 1, fontSize: rpx(34), fontWeight: '600', color: Theme.textPrimary },
  statusTag: { backgroundColor: ApprovalTheme.draft.bg, paddingVertical: rpx(4), paddingHorizontal: rpx(12), borderRadius: rpx(4), transform: [{ skewX: '-8deg' }] },
  statusTagText: { fontSize: rpx(22), color: ApprovalTheme.draft.text, fontWeight: '500' },
  metaText: { fontSize: rpx(24), color: Theme.textSecondary, marginBottom: rpx(12) },
  expandRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: rpx(16), marginTop: rpx(8) },
  expandText: { fontSize: rpx(26), color: ApprovalTheme.primary },
  expandArrow: { fontSize: rpx(20), color: ApprovalTheme.primary, marginLeft: rpx(4) },
  expandArrowUp: { transform: [{ rotate: '180deg' }] },
  sectionTitle: { fontSize: rpx(26), color: Theme.textSecondary, marginBottom: rpx(16) },
  formRow: { flexDirection: 'row', marginBottom: rpx(12), flexWrap: 'wrap' },
  formLabel: { width: '30%', fontSize: rpx(26), color: Theme.textSecondary },
  formValue: { flex: 1, fontSize: rpx(26), color: Theme.textPrimary },
  timelineItem: { flexDirection: 'row', marginBottom: rpx(8), minHeight: rpx(56) },
  timelineLeft: { width: rpx(56), alignSelf: 'stretch', flexDirection: 'column', alignItems: 'center' },
  timelineLineSegment: { width: 2, flex: 1, minHeight: 12, backgroundColor: ApprovalTheme.border },
  timelineDotWrap: { width: rpx(56), height: rpx(56), alignItems: 'center', justifyContent: 'center', position: 'relative' },
  timelineDot: { width: rpx(32), height: rpx(32), borderRadius: rpx(16), borderWidth: 1, borderColor: ApprovalTheme.border },
  timelineBadge: { position: 'absolute', right: -2, bottom: -2, width: rpx(18), height: rpx(18), borderRadius: rpx(9), alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff' },
  timelineBadgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  timelineContent: { flex: 1, paddingLeft: rpx(8), justifyContent: 'center' },
  timelineHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: rpx(8) },
  timelineName: { fontSize: rpx(28), fontWeight: '600', color: Theme.textPrimary },
  timelineTime: { fontSize: rpx(22), color: '#a5a5a5' },
  timelinePills: { flexDirection: 'row', flexWrap: 'wrap', gap: rpx(8) },
  timelinePill: { backgroundColor: '#f0f0f0', paddingVertical: rpx(6), paddingHorizontal: rpx(14), borderRadius: rpx(20) },
  timelinePillText: { fontSize: rpx(24), color: Theme.textPrimary },
  timelinePillPlaceholder: { fontSize: rpx(24), color: Theme.textSecondary, marginTop: rpx(4) },
  timelineStatusPending: { fontSize: rpx(24), color: '#ff9500', marginTop: rpx(4) },
  timelineStatusDone: { fontSize: rpx(24), color: '#34c759', marginTop: rpx(4) },
  timelineApprover: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: rpx(6), flexWrap: 'wrap' },
  timelineApproverName: { fontSize: rpx(22), color: Theme.textSecondary },
  timelineResult: { fontSize: rpx(24), fontWeight: '600' },
  timelineResultApprove: { color: '#34c759' },
  timelineResultReject: { color: '#f46b6c' },
  timelineStatusText: { fontSize: rpx(24), color: Theme.textPrimary, fontWeight: '500' },
  input: { borderWidth: 1, borderColor: ApprovalTheme.border, borderRadius: rpx(8), padding: rpx(24), fontSize: rpx(28), color: Theme.textPrimary, minHeight: rpx(80), textAlignVertical: 'top', backgroundColor: ApprovalTheme.bgPage },
  opinionInput: {
    backgroundColor: ApprovalTheme.bgPage,
    borderWidth: 1,
    borderColor: ApprovalTheme.border,
    borderRadius: rpx(12),
    paddingHorizontal: rpx(20),
    paddingVertical: rpx(20),
    fontSize: rpx(28),
    color: Theme.textPrimary,
    minHeight: rpx(140),
    textAlignVertical: 'top',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  actions: { flexDirection: 'row', marginTop: rpx(24), gap: rpx(24) },
  btn: { flex: 1, height: rpx(88), borderRadius: rpx(8), alignItems: 'center', justifyContent: 'center' },
  btnApprove: { backgroundColor: ApprovalTheme.primary },
  btnReject: { backgroundColor: '#ee0a24' },
  btnCancel: { backgroundColor: '#909398', marginTop: rpx(16) },
  btnText: { color: '#fff', fontSize: rpx(30), fontWeight: '600' },
  hintText: { fontSize: rpx(26), color: Theme.textSecondary, lineHeight: rpx(40) },
  secondaryActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: rpx(20),
    gap: rpx(16),
  },
  secondaryBtn: {
    paddingVertical: rpx(12),
    paddingHorizontal: rpx(20),
    backgroundColor: '#f0f0f0',
    borderRadius: rpx(8),
  },
  secondaryBtnText: { fontSize: rpx(26), color: Theme.textSecondary },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rpx(16),
    paddingTop: rpx(16),
    backgroundColor: '#fff',
    borderTopWidth: 0.5,
    borderTopColor: ApprovalTheme.border,
  },
  moreBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: rpx(88),
    paddingHorizontal: rpx(12),
    backgroundColor: '#fff',
    borderRadius: rpx(8),
  },
  moreBtnIcon: { fontSize: rpx(22), color: Theme.textSecondary, marginRight: rpx(6) },
  moreBtnText: { fontSize: rpx(28), color: Theme.textSecondary },
  twoBtnRow: {
    flex: 4,
    flexDirection: 'row',
    minWidth: 0,
    gap: rpx(16),
  },
  rejectBtn: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: rpx(88),
    paddingHorizontal: rpx(12),
    backgroundColor: '#f0f0f0',
    borderRadius: rpx(12),
  },
  rejectBtnDisabled: { opacity: 0.6 },
  rejectBtnIcon: { marginRight: rpx(6) },
  rejectBtnText: { fontSize: rpx(28), color: '#ee0a24', fontWeight: '500' },
  approveBtn: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: rpx(88),
    paddingHorizontal: rpx(12),
    borderRadius: rpx(12),
    backgroundColor: ApprovalTheme.primary,
  },
  approveBtnDisabled: { opacity: 0.7 },
  approveBtnIcon: { marginRight: rpx(6) },
  approveBtnText: { color: '#fff', fontSize: rpx(30), fontWeight: '600' },
  moreOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.12)',
    justifyContent: 'flex-end',
  },
  moreSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: rpx(16),
    borderTopRightRadius: rpx(16),
    paddingHorizontal: rpx(24),
    paddingTop: rpx(12),
  },
  moreItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: rpx(20),
    borderBottomWidth: 0.5,
    borderBottomColor: '#eee',
  },
  moreItemIcon: { marginRight: rpx(12) },
  moreItemText: { fontSize: rpx(34), color: Theme.textPrimary },
  moreItemDivider: {
    height: rpx(8),
    backgroundColor: '#e8e8e8',
    marginHorizontal: rpx(-24),
  },
  moreItemClose: {
    paddingVertical: rpx(20),
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreItemCloseText: { fontSize: rpx(34), color: Theme.textPrimary },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalBox: {
    backgroundColor: '#fff',
    borderTopLeftRadius: rpx(16),
    borderTopRightRadius: rpx(16),
    paddingHorizontal: rpx(24),
    paddingTop: rpx(20),
    maxHeight: '80%',
  },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: rpx(16) },
  modalTitle: { fontSize: rpx(32), fontWeight: '600', color: Theme.textPrimary },
  modalClose: { fontSize: rpx(28), color: ApprovalTheme.primary },
  signTypeRow: { flexDirection: 'row', gap: rpx(16), marginBottom: rpx(16) },
  signTypeBtn: { flex: 1, paddingVertical: rpx(16), borderRadius: rpx(8), backgroundColor: ApprovalTheme.bgPage, borderWidth: 1, borderColor: ApprovalTheme.border, alignItems: 'center' },
  signTypeBtnActive: { backgroundColor: ApprovalTheme.primary, borderColor: ApprovalTheme.primary },
  signTypeText: { fontSize: rpx(28), color: Theme.textSecondary },
  signTypeTextActive: { color: '#fff', fontWeight: '600' },
  modalListWrap: { maxHeight: rpx(320), marginBottom: rpx(16) },
  modalList: { flexGrow: 0 },
  modalLoader: { padding: rpx(24) },
  modalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: rpx(16),
    paddingHorizontal: rpx(16),
    borderBottomWidth: 0.5,
    borderBottomColor: '#eee',
  },
  modalRowSelected: { backgroundColor: ApprovalTheme.primaryLight },
  modalRowName: { fontSize: rpx(28), color: Theme.textPrimary },
  modalRowCheck: { fontSize: rpx(28), color: ApprovalTheme.primary, fontWeight: '600' },
  modalEmpty: { fontSize: rpx(28), color: Theme.textSecondary, padding: rpx(24), textAlign: 'center' },
  modalLabel: { fontSize: rpx(26), color: Theme.textSecondary, marginBottom: rpx(8) },
  modalInput: {
    borderWidth: 1,
    borderColor: ApprovalTheme.border,
    borderRadius: rpx(8),
    padding: rpx(16),
    fontSize: rpx(28),
    color: Theme.textPrimary,
    minHeight: rpx(80),
    textAlignVertical: 'top',
    marginBottom: rpx(20),
  },
  modalActions: { flexDirection: 'row', gap: rpx(24) },
  modalBtn: { flex: 1, height: rpx(88), borderRadius: rpx(8), alignItems: 'center', justifyContent: 'center' },
  modalBtnCancel: { backgroundColor: '#f0f0f0' },
  modalBtnCancelText: { fontSize: rpx(30), color: Theme.textSecondary },
  modalBtnSubmit: { backgroundColor: ApprovalTheme.primary },
  modalBtnSubmitText: { color: '#fff', fontSize: rpx(30), fontWeight: '600' },
});
