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
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Theme, rpx } from '@/constants/theme';
import { getApprovalDetail, type ApprovalDetail } from '@/src/services/bpm/processInstance';
import { approveTask, rejectTask } from '@/src/services/bpm/task';

function formatTime(s?: string): string {
  if (!s) return '';
  return new Date(s).toLocaleString('zh-CN');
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
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.card}>
          <Text style={styles.title}>{processInstance.name}</Text>
          <View style={styles.meta}>
            <Text style={styles.metaText}>
              {processInstance.startUser?.nickname ?? ''} · {formatTime(processInstance.startTime ?? '')} 提交
            </Text>
          </View>
        </View>
        {processInstance.formVariables && Object.keys(processInstance.formVariables).length > 0 && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>表单信息</Text>
            {Object.entries(processInstance.formVariables).map(([key, val]) => (
              <View key={key} style={styles.formRow}>
                <Text style={styles.formLabel}>{key}</Text>
                <Text style={styles.formValue}>{typeof val === 'object' ? JSON.stringify(val) : String(val ?? '')}</Text>
              </View>
            ))}
          </View>
        )}
        {activityNodes && activityNodes.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>审批进度</Text>
            {activityNodes.map((node) => (
              <View key={node.id} style={styles.timelineRow}>
                <Text style={styles.timelineName}>{node.name}</Text>
                <Text style={styles.timelineStatus}>
                  {node.tasks?.map((t) => t.assigneeUser?.nickname ?? '').filter(Boolean).join('、') || '-'}
                  {node.endTime ? ` · ${formatTime(node.endTime)}` : ''}
                </Text>
              </View>
            ))}
          </View>
        )}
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
  scroll: { flex: 1 },
  scrollContent: { padding: rpx(24), paddingBottom: rpx(60) },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { fontSize: rpx(28), color: '#c00', marginBottom: rpx(24) },
  retryBtn: { paddingHorizontal: rpx(32), paddingVertical: rpx(16), backgroundColor: Theme.primary, borderRadius: rpx(8) },
  retryText: { color: '#fff', fontSize: rpx(28) },
  card: { backgroundColor: Theme.bgWhite, borderRadius: rpx(12), padding: rpx(32), marginBottom: rpx(24) },
  title: { fontSize: rpx(34), fontWeight: '600', color: Theme.textPrimary, marginBottom: rpx(16) },
  meta: { marginBottom: rpx(8) },
  metaText: { fontSize: rpx(24), color: Theme.textSecondary },
  sectionTitle: { fontSize: rpx(26), color: Theme.textSecondary, marginBottom: rpx(16) },
  formRow: { flexDirection: 'row', marginBottom: rpx(12), flexWrap: 'wrap' },
  formLabel: { width: '30%', fontSize: rpx(26), color: Theme.textSecondary },
  formValue: { flex: 1, fontSize: rpx(26), color: Theme.textPrimary },
  timelineRow: { marginBottom: rpx(12) },
  timelineName: { fontSize: rpx(26), color: Theme.textPrimary },
  timelineStatus: { fontSize: rpx(22), color: Theme.textSecondary, marginTop: rpx(4) },
  input: { borderWidth: 1, borderColor: Theme.border, borderRadius: rpx(8), padding: rpx(24), fontSize: rpx(28), color: Theme.textPrimary, minHeight: rpx(120), textAlignVertical: 'top' },
  actions: { flexDirection: 'row', marginTop: rpx(24), gap: rpx(24) },
  btn: { flex: 1, height: rpx(88), borderRadius: rpx(8), alignItems: 'center', justifyContent: 'center' },
  btnApprove: { backgroundColor: Theme.primary },
  btnReject: { backgroundColor: '#ee0a24' },
  btnText: { color: '#fff', fontSize: rpx(30), fontWeight: '600' },
});
