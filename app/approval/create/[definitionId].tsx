/**
 * 发起申请 - 动态表单页
 * 根据 Web 端流程定义的表单配置（formFields）动态渲染表单并提交。
 * 若流程中有「发起人自选」节点，则展示「选择审批人」并从通讯录选人。
 */
import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Theme } from '@/constants/theme';
import {
  getProcessDefinition,
  type ProcessDefinitionDetail,
} from '@/src/services/bpm/definition';
import {
  createProcessInstance,
  getApprovalDetail,
  BPM_CANDIDATE_STRATEGY_START_USER_SELECT,
  type ApprovalDetailActivityNode,
} from '@/src/services/bpm/processInstance';
import { useApprovalSelect } from '@/src/contexts/ApprovalSelectContext';

const BLUE = '#1890ff';

// 将 form-create 规则解析为简单表单项（便于 RN 渲染）
export type FormFieldSchema = {
  field: string;
  label: string;
  type: 'input' | 'textarea' | 'date' | 'datetime' | 'time' | 'select';
  required?: boolean;
  value?: string | number;
  placeholder?: string;
  options?: { label: string; value: string | number }[];
};

function parseFormFields(formFields: string[] | undefined): FormFieldSchema[] {
  if (!formFields || !Array.isArray(formFields)) return [];
  const list: FormFieldSchema[] = [];
  for (const str of formFields) {
    try {
      const rule = typeof str === 'string' ? JSON.parse(str) : str;
      const field = rule.field;
      const title = rule.title ?? rule.label ?? field;
      const value = rule.value ?? '';
      const props = rule.props ?? {};
      const validate = rule.validate ?? [];
      const required = validate.some((v: { required?: boolean }) => v?.required);
      const placeholder = props.placeholder ?? '';

      let type: FormFieldSchema['type'] = 'input';
      const t = (rule.type ?? '').toLowerCase();
      if (t.includes('date') && !t.includes('time')) type = 'date';
      else if (t.includes('time') && !t.includes('date')) type = 'time';
      else if (t.includes('date') && t.includes('time')) type = 'datetime';
      else if (t.includes('select') || t.includes('picker')) {
        type = 'select';
        const opts = props.options ?? rule.options ?? [];
        const options = Array.isArray(opts)
          ? opts.map((o: { label?: string; value?: string | number }) => ({
              label: o.label ?? String(o.value ?? ''),
              value: o.value ?? o.label ?? '',
            }))
          : [];
        list.push({
          field,
          label: title,
          type: 'select',
          required: !!required,
          value: value ?? (options[0]?.value ?? ''),
          placeholder,
          options,
        });
        continue;
      } else if (t.includes('input')) {
        type = props.type === 'textarea' ? 'textarea' : 'input';
      }

      list.push({
        field,
        label: title,
        type,
        required: !!required,
        value: typeof value === 'string' || typeof value === 'number' ? value : '',
        placeholder,
      });
    } catch {
      // 单条解析失败则跳过
    }
  }
  return list;
}

// 流程表单类型：10 表示流程表单（动态表单）
const BPM_MODEL_FORM_TYPE_NORMAL = 10;

export default function ApprovalCreateScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ definitionId: string; name?: string }>();
  const definitionId = params.definitionId;
  /** 从申请页跳转时传入的流程名称，用于顶栏标题 */
  const routeName = params.name ? decodeURIComponent(params.name) : '';

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [definition, setDefinition] = useState<ProcessDefinitionDetail | null>(null);
  const [fields, setFields] = useState<FormFieldSchema[]>([]);
  const [values, setValues] = useState<Record<string, string | number>>({});
  const [datePicker, setDatePicker] = useState<{ field: string; mode: 'date' | 'time' } | null>(null);
  /** 需要发起人选择审批人的节点（规则类型=发起人自选） */
  const [startUserSelectNodes, setStartUserSelectNodes] = useState<ApprovalDetailActivityNode[]>([]);
  /** 发起人自选审批人：taskId -> 选中的用户 ID 列表 */
  const [selectedAssignees, setSelectedAssignees] = useState<Record<string, number[]>>({});
  /** 已选审批人展示名：taskId -> 姓名（用于展示） */
  const [selectedAssigneeNames, setSelectedAssigneeNames] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    if (!definitionId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      let def = await getProcessDefinition({ id: definitionId });
      // 若 get 未返回表单配置，尝试从列表中按 id 取（与 Web 列表一致）
      if ((!def?.formFields || def.formFields.length === 0) && def?.id) {
        const { getProcessDefinitionList } = await import('@/src/services/bpm/definition');
        const list = await getProcessDefinitionList({ suspensionState: 1 });
        const fromList = list?.find((d: { id: string }) => d.id === definitionId);
        if (fromList && (fromList as any).formFields?.length) {
          def = { ...def, ...(fromList as any) };
        }
      }
      setDefinition(def ?? null);
      if (def?.formFields && (def.formType === BPM_MODEL_FORM_TYPE_NORMAL || def.formType == null)) {
        const parsed = parseFormFields(def.formFields);
        setFields(parsed);
        const initial: Record<string, string | number> = {};
        parsed.forEach((f) => {
          if (f.value !== undefined && f.value !== '') initial[f.field] = f.value;
        });
        setValues((prev) => ({ ...initial, ...prev }));
      } else {
        setFields([]);
      }
      // 获取预测节点，判断是否有「发起人自选」审批人（与 Web 一致：传 activityId 便于后端返回预测节点）
      try {
        const detail = await getApprovalDetail({
          processDefinitionId: definitionId,
          activityId: 'StartUserNode',
        });
        const nodes = detail?.activityNodes ?? [];
        const needSelect = nodes
          .filter((n) => n.candidateStrategy === BPM_CANDIDATE_STRATEGY_START_USER_SELECT)
          .map((n) => ({ ...n, id: String(n.id), name: n.name || '审批人' }));
        setStartUserSelectNodes(needSelect);
      } catch {
        setStartUserSelectNodes([]);
      }
    } catch (e) {
      Alert.alert('加载失败', e instanceof Error ? e.message : '请重试');
    } finally {
      setLoading(false);
    }
  }, [definitionId]);

  useEffect(() => {
    load();
  }, [load]);

  const updateValue = useCallback((field: string, v: string | number) => {
    setValues((prev) => ({ ...prev, [field]: v }));
  }, []);

  const handleSubmit = useCallback(async () => {
    if (!definition?.id) return;
    // 简单必填校验
    for (const f of fields) {
      if (f.required) {
        const v = values[f.field];
        if (v === undefined || v === '' || (typeof v === 'string' && !v.trim())) {
          Alert.alert('提示', `请填写${f.label}`);
          return;
        }
      }
    }
    // 发起人自选：校验每个节点已选审批人
    for (const node of startUserSelectNodes) {
      const assignees = selectedAssignees[String(node.id)];
      if (!assignees || assignees.length === 0) {
        Alert.alert('提示', `请选择「${node.name}」的审批人`);
        return;
      }
    }
    setSubmitting(true);
    try {
      await createProcessInstance({
        processDefinitionId: definition.id,
        variables: { ...values },
        startUserSelectAssignees:
          startUserSelectNodes.length > 0 ? selectedAssignees : undefined,
      });
      Alert.alert('提交成功', '已发起申请', [
        { text: '确定', onPress: () => router.back() },
      ]);
    } catch (e) {
      Alert.alert('提交失败', e instanceof Error ? e.message : '请重试');
    } finally {
      setSubmitting(false);
    }
  }, [definition?.id, fields, values, router, startUserSelectNodes, selectedAssignees]);

  const { setPendingNode, selectResult, setSelectResult } = useApprovalSelect();

  useFocusEffect(
    useCallback(() => {
      if (!selectResult) return;
      setSelectedAssignees((prev) => ({
        ...prev,
        [selectResult.nodeId]: selectResult.userIds,
      }));
      setSelectedAssigneeNames((prev) => ({
        ...prev,
        [selectResult.nodeId]: selectResult.users
          .map((u) => u.nickname || u.username || String(u.id))
          .join('、'),
      }));
      setSelectResult(null);
    }, [selectResult, setSelectResult])
  );

  const openApproverPicker = useCallback(
    (node: ApprovalDetailActivityNode) => {
      setPendingNode({
        nodeId: String(node.id),
        nodeName: node.name,
        initialIds: selectedAssignees[String(node.id)] ?? [],
      });
      router.push('/approval/select-approvers');
    },
    [setPendingNode, selectedAssignees, router]
  );

  if (loading) {
    return (
      <View style={[styles.page, styles.centered]}>
        <ActivityIndicator size="large" color={BLUE} />
      </View>
    );
  }

  if (!definition) {
    return (
      <View style={[styles.page, styles.centered]}>
        <Text style={styles.emptyText}>流程不存在或未发布</Text>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>返回</Text>
        </Pressable>
      </View>
    );
  }

  const headerTitle = routeName || definition?.name?.trim() || '申请';

  return (
    <View style={[styles.page, { paddingBottom: Math.max(insets.bottom, 16) }]}>
      {/* 与申请页一致：navWrapper（安全区+容器）+ navBar（固定高度 44） */}
      <View style={[styles.navWrapper, { paddingTop: insets.top }]}>
        <View style={styles.navBar}>
          <Pressable onPress={() => router.back()} style={styles.navLeft}>
            <Text style={styles.navBackIcon}>{'‹'}</Text>
          </Pressable>
          <Text style={styles.navTitle} numberOfLines={1}>
            {headerTitle}
          </Text>
          <View style={styles.navRight} />
        </View>
      </View>

      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.bodyContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* 发起人自选：选择审批人（从通讯录） */}
        {startUserSelectNodes.length > 0 && (
          <View style={styles.fieldRow}>
            <Text style={styles.fieldLabel}>选择审批人</Text>
            {startUserSelectNodes.map((node) => {
              const nodeId = String(node.id);
              const name = selectedAssigneeNames[nodeId];
              const label = name ?? '请从通讯录选择';
              return (
                <Pressable
                  key={nodeId}
                  style={styles.dateTouch}
                  onPress={() => openApproverPicker(node)}
                >
                  <Text style={styles.dateTouchText}>
                    {node.name}：{label}
                  </Text>
                  <Text style={styles.dateTouchArrow}>{'>'}</Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {fields.length === 0 ? (
          <View style={styles.emptyForm}>
            <Text style={styles.emptyFormText}>暂无表单配置，可直接提交</Text>
          </View>
        ) : (
          fields.map((f) => (
            <View key={f.field} style={styles.fieldRow}>
              <Text style={styles.fieldLabel}>
                {f.label}
                {f.required ? <Text style={styles.required}> *</Text> : null}
              </Text>
              {f.type === 'input' && (
                <TextInput
                  style={styles.input}
                  placeholder={f.placeholder}
                  placeholderTextColor={Theme.textPlaceholder}
                  value={String(values[f.field] ?? '')}
                  onChangeText={(t) => updateValue(f.field, t)}
                />
              )}
              {f.type === 'textarea' && (
                <TextInput
                  style={[styles.input, styles.textarea]}
                  placeholder={f.placeholder}
                  placeholderTextColor={Theme.textPlaceholder}
                  value={String(values[f.field] ?? '')}
                  onChangeText={(t) => updateValue(f.field, t)}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                />
              )}
              {(f.type === 'date' || f.type === 'datetime' || f.type === 'time') && (
                <Pressable
                  style={styles.dateTouch}
                  onPress={() =>
                    setDatePicker({
                      field: f.field,
                      mode: f.type === 'time' ? 'time' : 'date',
                    })
                  }
                >
                  <Text style={styles.dateTouchText}>
                    {values[f.field]
                      ? String(values[f.field])
                      : f.placeholder || '请选择'}
                  </Text>
                  <Text style={styles.dateTouchArrow}>{'>'}</Text>
                </Pressable>
              )}
              {f.type === 'select' && (
                <View style={styles.selectWrap}>
                  {(f.options ?? []).map((opt) => (
                    <Pressable
                      key={String(opt.value)}
                      style={[
                        styles.selectOpt,
                        values[f.field] === opt.value && styles.selectOptActive,
                      ]}
                      onPress={() => updateValue(f.field, opt.value)}
                    >
                      <Text
                        style={[
                          styles.selectOptText,
                          values[f.field] === opt.value && styles.selectOptTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          ))
        )}

        <Pressable
          style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
          onPress={handleSubmit}
          disabled={submitting}
        >
          <Text style={styles.submitBtnText}>
            {submitting ? '提交中...' : '发起'}
          </Text>
        </Pressable>
      </ScrollView>

      {datePicker && (
        <DateTimePicker
          value={
            values[datePicker.field]
              ? new Date(String(values[datePicker.field]))
              : new Date()
          }
          mode={datePicker.mode}
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(_, d) => {
            if (d) {
              const str =
                datePicker.mode === 'time'
                  ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
                  : d.toISOString().slice(0, 10);
              updateValue(datePicker.field, str);
            }
            setDatePicker(null);
          }}
        />
      )}

    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Theme.bgPage },
  centered: { justifyContent: 'center', alignItems: 'center' },
  // 与申请页一致：navWrapper 仅容器+安全区，navBar 固定高度 44
  navWrapper: {
    backgroundColor: Theme.bgWhite,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 44,
    paddingHorizontal: 16,
  },
  navLeft: { width: 44, alignItems: 'flex-start', justifyContent: 'center' },
  navBackIcon: { fontSize: 28, color: Theme.textPrimary, marginTop: -2 },
  navTitle: { fontSize: 17, fontWeight: '600', color: Theme.textPrimary },
  navRight: { width: 44 },
  body: { flex: 1 },
  bodyContent: { padding: 16, paddingBottom: 32 },
  fieldRow: { marginBottom: 16 },
  fieldLabel: { fontSize: 14, color: Theme.textPrimary, marginBottom: 8, fontWeight: '500' },
  required: { color: '#f5222d' },
  input: {
    backgroundColor: Theme.bgWhite,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Theme.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: Theme.textPrimary,
  },
  textarea: { minHeight: 100, paddingTop: 10 },
  dateTouch: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Theme.bgWhite,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Theme.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  dateTouchText: { fontSize: 15, color: Theme.textPrimary },
  dateTouchArrow: { fontSize: 14, color: Theme.textPlaceholder },
  selectWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  selectOpt: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Theme.border,
  },
  selectOptActive: { borderColor: BLUE, backgroundColor: BLUE + '15' },
  selectOptText: { fontSize: 14, color: Theme.textPrimary },
  selectOptTextActive: { color: BLUE, fontWeight: '600' },
  submitBtn: {
    marginTop: 24,
    paddingVertical: 14,
    borderRadius: 8,
    backgroundColor: BLUE,
    alignItems: 'center',
  },
  submitBtnDisabled: { opacity: 0.6 },
  submitBtnText: { fontSize: 16, color: '#fff', fontWeight: '600' },
  emptyForm: { paddingVertical: 24, alignItems: 'center' },
  emptyFormText: { fontSize: 14, color: Theme.textSecondary },
  emptyText: { fontSize: 14, color: Theme.textSecondary, marginBottom: 16 },
  backBtn: { paddingHorizontal: 20, paddingVertical: 10, backgroundColor: BLUE, borderRadius: 8 },
  backBtnText: { color: '#fff', fontSize: 14 },
});
