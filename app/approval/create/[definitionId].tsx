/**
 * 发起申请 - 动态表单页
 * 根据 Web 端流程定义的表单配置（formFields）动态渲染表单并提交。
 * 若流程中有「发起人自选」节点，则展示「选择审批人」并从通讯录选人。
 */
import React, { useState, useCallback, useEffect, useRef } from 'react';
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
  KeyboardAvoidingView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useAppFocusEffect } from '@/src/platform/useFocusEffect';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Theme, rpx } from '@/constants/theme';
import {
  getApprovalDraftById,
  saveApprovalDraft,
  removeApprovalDraft,
  type ApprovalDraft,
} from '@/src/utils/approvalDrafts';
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
import { getCachedUserProfile } from '@/src/store/userProfile';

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
  const router = useAppRouter();
  const params = useAppLocalSearchParams<{ definitionId: string; name?: string; draftId?: string }>();
  const definitionId = params.definitionId;
  const draftId = params.draftId ?? '';
  /** 从申请页跳转时传入的流程名称，用于顶栏标题 */
  const routeName = params.name ? decodeURIComponent(params.name) : '';
  const draftRestored = useRef(false);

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

  /** 草稿恢复：在 definition/fields 加载完成后根据 draftId 填充表单 */
  useEffect(() => {
    if (!draftId || !definition?.id || draftRestored.current) return;
    let cancelled = false;
    (async () => {
      const draft = await getApprovalDraftById(draftId);
      if (cancelled || !draft || draft.definitionId !== definitionId) return;
      draftRestored.current = true;
      setValues(draft.values ?? {});
      setSelectedAssignees(draft.selectedAssignees ?? {});
      setSelectedAssigneeNames(draft.selectedAssigneeNames ?? {});
    })();
    return () => {
      cancelled = true;
    };
  }, [draftId, definition?.id, definitionId]);

  const updateValue = useCallback((field: string, v: string | number) => {
    setValues((prev) => ({ ...prev, [field]: v }));
  }, []);

  const validate = useCallback(
    (isDraft: boolean): boolean => {
      if (!definition?.id) return false;
      if (!isDraft) {
        for (const f of fields) {
          if (f.required) {
            const v = values[f.field];
            if (v === undefined || v === '' || (typeof v === 'string' && !v.trim())) {
              Alert.alert('提示', `请填写${f.label}`);
              return false;
            }
          }
        }
        for (const node of startUserSelectNodes) {
          const assignees = selectedAssignees[String(node.id)];
          if (!assignees || assignees.length === 0) {
            Alert.alert('提示', `请选择「${node.name}」的审批人`);
            return false;
          }
        }
      }
      return true;
    },
    [definition?.id, fields, values, startUserSelectNodes, selectedAssignees]
  );

  const handleSubmit = useCallback(
    async (isDraft: boolean) => {
      if (!definition?.id) return;
      if (!validate(isDraft)) return;
      if (isDraft) {
        try {
          await saveApprovalDraft({
            definitionId: definition.id,
            definitionName: definition.name?.trim() || '申请',
            values: { ...values },
            selectedAssignees: { ...selectedAssignees },
            selectedAssigneeNames: { ...selectedAssigneeNames },
            startUserSelectNodes: startUserSelectNodes.map((n) => ({ id: String(n.id), name: n.name || '审批人' })),
          });
          Alert.alert('提示', '草稿已保存', [{ text: '确定', onPress: () => router.back() }]);
        } catch (e) {
          Alert.alert('保存失败', e instanceof Error ? e.message : '请稍后重试');
        }
        return;
      }
      setSubmitting(true);
      try {
        const nickname = getCachedUserProfile()?.nickname?.trim();
        const processName = definition?.name?.trim();
        const instanceName =
          (nickname || '我') + '的' + (processName || '申请');
        await createProcessInstance({
          processDefinitionId: definition.id,
          variables: { ...values },
          startUserSelectAssignees:
            startUserSelectNodes.length > 0 ? selectedAssignees : undefined,
          name: instanceName,
        });
        if (draftId) await removeApprovalDraft(draftId);
        Alert.alert('提交成功', '已发起申请', [
          { text: '确定', onPress: () => router.back() },
        ]);
      } catch (e) {
        Alert.alert('提交失败', e instanceof Error ? e.message : '请重试');
      } finally {
        setSubmitting(false);
      }
    },
    [
      definition?.id,
      definition?.name,
      fields,
      values,
      router,
      startUserSelectNodes,
      selectedAssignees,
      selectedAssigneeNames,
      validate,
      draftId,
    ]
  );

  const { setPendingNode, selectResult, setSelectResult } = useApprovalSelect();

  useAppFocusEffect(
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
        <ActivityIndicator size="large" color={Theme.primary} />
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
    <KeyboardAvoidingView
      style={styles.page}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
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
        {startUserSelectNodes.length > 0 && (
          <View style={styles.fieldItem}>
            <Text style={styles.fieldLabel}>选择审批人</Text>
            {startUserSelectNodes.map((node) => {
              const nodeId = String(node.id);
              const name = selectedAssigneeNames[nodeId];
              const label = name ?? '审批: 请从通讯录选择';
              return (
                <Pressable
                  key={nodeId}
                  style={styles.dateTouch}
                  onPress={() => openApproverPicker(node)}
                >
                  <Text style={styles.dateTouchText}>{node.name}：{label}</Text>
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
            <View key={f.field} style={styles.fieldItem}>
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
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, rpx(24)) }]}>
        <Pressable
          style={[styles.btn, styles.draftBtn]}
          onPress={() => handleSubmit(true)}
          disabled={submitting}
        >
          <Text style={styles.draftBtnText}>保存草稿</Text>
        </Pressable>
        <Pressable
          style={[styles.btn, styles.submitBtn]}
          onPress={() => handleSubmit(false)}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.submitBtnText}>发起</Text>
          )}
        </Pressable>
      </View>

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
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Theme.bgPage },
  centered: { justifyContent: 'center', alignItems: 'center' },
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
  bodyContent: { padding: rpx(24), paddingBottom: rpx(32) },
  fieldItem: {
    backgroundColor: Theme.bgWhite,
    borderRadius: rpx(12),
    padding: rpx(28),
    marginBottom: rpx(16),
  },
  fieldLabel: {
    fontSize: rpx(28),
    color: Theme.textPrimary,
    marginBottom: rpx(16),
    fontWeight: '500',
  },
  required: { color: '#f56c6c' },
  input: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Theme.border,
    borderRadius: rpx(8),
    paddingHorizontal: rpx(20),
    paddingVertical: rpx(16),
    fontSize: rpx(28),
    color: Theme.textPrimary,
  },
  textarea: { minHeight: rpx(160), paddingTop: rpx(16), textAlignVertical: 'top' },
  dateTouch: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Theme.border,
    borderRadius: rpx(8),
    paddingHorizontal: rpx(20),
    paddingVertical: rpx(16),
  },
  dateTouchText: { fontSize: rpx(28), color: Theme.textPrimary },
  dateTouchArrow: { fontSize: rpx(28), color: Theme.textPlaceholder },
  selectWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: rpx(16) },
  selectOpt: {
    paddingHorizontal: rpx(28),
    paddingVertical: rpx(16),
    borderRadius: rpx(8),
    borderWidth: 1,
    borderColor: Theme.border,
  },
  selectOptActive: { borderColor: Theme.primary, backgroundColor: Theme.primary + '15' },
  selectOptText: { fontSize: rpx(28), color: Theme.textPrimary },
  selectOptTextActive: { color: Theme.primary, fontWeight: '600' },
  footer: {
    flexDirection: 'row',
    paddingHorizontal: rpx(24),
    paddingVertical: rpx(20),
    backgroundColor: Theme.bgWhite,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Theme.border,
  },
  btn: {
    flex: 1,
    paddingVertical: rpx(24),
    borderRadius: rpx(8),
    alignItems: 'center',
    justifyContent: 'center',
  },
  draftBtn: { backgroundColor: '#f5f5f5', marginRight: rpx(16) },
  draftBtnText: { fontSize: rpx(30), color: Theme.textPrimary },
  submitBtn: { backgroundColor: Theme.primary },
  submitBtnText: { fontSize: rpx(30), color: '#fff', fontWeight: '600' },
  emptyForm: { paddingVertical: rpx(24), alignItems: 'center' },
  emptyFormText: { fontSize: rpx(28), color: Theme.textSecondary },
  emptyText: { fontSize: rpx(28), color: Theme.textSecondary, marginBottom: 16 },
  backBtn: { paddingHorizontal: 20, paddingVertical: 10, backgroundColor: Theme.primary, borderRadius: 8 },
  backBtnText: { color: '#fff', fontSize: 14 },
});
