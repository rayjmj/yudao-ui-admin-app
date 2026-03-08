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
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useAppFocusEffect } from '@/src/platform/useFocusEffect';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Theme, ApprovalTheme, rpx } from '@/constants/theme';
import DatePickerSingleModal from '@/src/platform/DatePickerSingleModal';
import TimePickerModal from '@/src/platform/TimePickerModal';
import { IconFA } from '@/src/platform/IconFA';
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

      // 请假/出差等：开始、结束时间有 date 无 time 时，客户端升级为 datetime 支持半天等情况
      let effectiveType = type;
      if (type === 'date') {
        const tit = String(title).toLowerCase();
        const k = String(field).toLowerCase();
        const isStartEnd =
          tit.includes('时间') || tit.includes('开始') || tit.includes('结束') ||
          tit.includes('日期') || // 开始日期、结束日期
          k.includes('time') || k.includes('start') || k.includes('end') || k.includes('begin');
        if (isStartEnd) {
          effectiveType = 'datetime';
        }
      }

      list.push({
        field,
        label: title,
        type: effectiveType,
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

/** 字段 label 多语言兜底：若 approval.formFields.{field} 存在则用 t()，否则用后端返回值 */
function getFieldDisplayLabel(
  t: (key: string) => string,
  field: string,
  backendLabel: string
): string {
  const key = 'approval.formFields.' + field;
  const out = t(key);
  return out !== key ? out : backendLabel;
}

/** 选项 label 多语言兜底：若 approval.formFields.{field}_{value} 存在则用 t()，否则用后端返回值 */
function getOptionDisplayLabel(
  t: (key: string) => string,
  field: string,
  value: string | number,
  backendLabel: string
): string {
  const key = 'approval.formFields.' + field + '_' + String(value);
  const out = t(key);
  return out !== key ? out : backendLabel;
}

/** 格式化日期/时间展示：date=YYYY-MM-DD，time=HH:mm，datetime=YYYY-MM-DD HH:mm */
function formatDateTimeDisplay(val: string, type: 'date' | 'datetime' | 'time'): string {
  if (!val) return '';
  if (type === 'time') return val; // 已是 HH:mm
  if (type === 'date') return val.slice(0, 10); // 取 YYYY-MM-DD
  // datetime: 兼容 "YYYY-MM-DD"、"YYYY-MM-DD HH:mm"、"YYYY-MM-DDTHH:mm" 等
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{1,2}:\d{1,2}/.test(val)) {
    const m = val.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{1,2}):(\d{1,2})/);
    return m ? `${m[1]} ${m[2].padStart(2, '0')}:${m[3].padStart(2, '0')}` : val.slice(0, 16).replace('T', ' ');
  }
  return val.slice(0, 10);
}

export default function ApprovalCreateScreen() {
  const { t, i18n } = useTranslation();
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
  const [datePicker, setDatePicker] = useState<{
    field: string;
    mode: 'date' | 'time' | 'datetime';
    pendingDate?: Date;
  } | null>(null);
  /** datetime 流程：日期确定后要跳转到时间选择，跳过 DateSingleCalendar 触发的 onClose */
  const skipDateCloseRef = useRef(false);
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
      const lang = i18n.language?.startsWith('ja') ? 'ja' : i18n.language?.startsWith('en') ? 'en' : 'zh';
      let def = await getProcessDefinition({ id: definitionId, lang });
      // 若 get 未返回表单配置，尝试从列表中按 id 取（与 Web 列表一致）
      if ((!def?.formFields || def.formFields.length === 0) && def?.id) {
        const { getProcessDefinitionList } = await import('@/src/services/bpm/definition');
        const list = await getProcessDefinitionList({ suspensionState: 1, lang });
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
      Alert.alert(t('approval.create.loadFailed'), e instanceof Error ? e.message : t('approval.create.retry'));
    } finally {
      setLoading(false);
    }
  }, [definitionId, t, i18n.language]);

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

  /** 发起页表单项：label/选项 label 优先用 approval.formFields.* 做多语言兜底 */
  const fieldsWithI18n = React.useMemo(() => {
    return fields.map((f) => ({
      ...f,
      label: getFieldDisplayLabel(t, f.field, f.label),
      placeholder: f.placeholder,
      options: f.options?.map((o) => ({
        ...o,
        label: getOptionDisplayLabel(t, f.field, o.value, o.label),
      })),
    }));
  }, [fields, t]);

  const validate = useCallback(
    (isDraft: boolean): boolean => {
      if (!definition?.id) return false;
      if (!isDraft) {
        for (const f of fieldsWithI18n) {
          if (f.required) {
            const v = values[f.field];
            if (v === undefined || v === '' || (typeof v === 'string' && !v.trim())) {
              Alert.alert(t('settings.tip'), t('approval.create.fillField', { label: f.label }));
              return false;
            }
          }
        }
        for (const node of startUserSelectNodes) {
          const assignees = selectedAssignees[String(node.id)];
          if (!assignees || assignees.length === 0) {
            Alert.alert(t('settings.tip'), t('approval.create.selectApproverFor', { name: node.name || t('approval.selectApprovers.approver') }));
            return false;
          }
        }
      }
      return true;
    },
    [definition?.id, fieldsWithI18n, values, startUserSelectNodes, selectedAssignees, t]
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
          Alert.alert(t('settings.tip'), t('approval.create.draftSaved'), [{ text: t('settings.confirm'), onPress: () => router.back() }]);
        } catch (e) {
          Alert.alert(t('approval.create.saveFailed'), e instanceof Error ? e.message : t('common.retryLater'));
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
        Alert.alert(t('approval.create.submitSuccess'), t('approval.create.submitted'), [
          { text: t('settings.confirm'), onPress: () => router.back() },
        ]);
      } catch (e) {
        Alert.alert(t('approval.create.submitFailed'), e instanceof Error ? e.message : t('approval.create.retry'));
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
      const nodeId = String(node.id);
      const initialIds = selectedAssignees[nodeId] ?? [];
      setPendingNode({
        nodeId,
        nodeName: node.name ?? '审批人',
        initialIds,
      });
      router.push({
        pathname: '/approval/select-approvers',
        params: {
          nodeId,
          nodeName: node.name ?? '审批人',
          initialIds: initialIds.join(','),
        },
      });
    },
    [setPendingNode, selectedAssignees, router]
  );

  if (loading) {
    return (
      <View style={[styles.page, styles.centered]}>
        <ActivityIndicator size="large" color={ApprovalTheme.primary} />
      </View>
    );
  }

  if (!definition) {
    return (
      <View style={[styles.page, styles.centered]}>
        <Text style={styles.emptyText}>{t('approval.create.processNotFound')}</Text>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>{t('common.back')}</Text>
        </Pressable>
      </View>
    );
  }

  const headerTitle = routeName || definition?.name?.trim() || t('approval.create.apply');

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
            <Text style={styles.fieldLabel}>{t('approval.create.selectApprovers')}</Text>
            {startUserSelectNodes.map((node) => {
              const nodeId = String(node.id);
              const name = selectedAssigneeNames[nodeId];
              const label = name ?? t('approval.create.selectFromContacts');
              const isPlaceholder = !name;
              return (
                <Pressable
                  key={nodeId}
                  style={styles.dateTouch}
                  onPress={() => openApproverPicker(node)}
                >
                  <Text style={[styles.dateTouchText, isPlaceholder && styles.dateTouchPlaceholder]}>
                    {node.name}：{label}
                  </Text>
                  <IconFA name="angle-right" size={rpx(24)} color={Theme.textPlaceholder} />
                </Pressable>
              );
            })}
          </View>
        )}

        {fieldsWithI18n.length === 0 ? (
          <View style={styles.emptyForm}>
            <Text style={styles.emptyFormText}>{t('approval.create.noFormConfig')}</Text>
          </View>
        ) : (
          fieldsWithI18n.map((f) => (
            <View key={f.field} style={styles.fieldItem}>
              <Text style={styles.fieldLabel}>
                {f.label}
                {f.required ? <Text style={styles.required}> *</Text> : null}
              </Text>
              {f.type === 'input' && (
                <SafeTextInput
                  style={styles.input}
                  placeholder={f.placeholder}
                  placeholderTextColor={Theme.textPlaceholder}
                  value={String(values[f.field] ?? '')}
                  onChangeText={(t) => updateValue(f.field, t)}
                />
              )}
              {f.type === 'textarea' && (
                <SafeTextInput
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
                      mode: f.type === 'time' ? 'time' : f.type === 'datetime' ? 'datetime' : 'date',
                    })
                  }
                >
                  <Text style={[styles.dateTouchText, !values[f.field] && styles.dateTouchPlaceholder]}>
                    {values[f.field]
                      ? formatDateTimeDisplay(String(values[f.field]), f.type)
                      : (f.type === 'datetime' ? f.placeholder || t('common.selectDateTime') : f.placeholder || t('common.selectDate'))}
                  </Text>
                  <IconFA name="angle-right" size={rpx(24)} color={Theme.textPlaceholder} />
                </Pressable>
              )}
              {f.type === 'select' && (
                <View style={styles.selectWrap}>
                  {(f.options ?? []).map((opt) => (
                    <Pressable
                      key={String(opt.value)}
                      style={[
                        styles.selectOpt,
                        (f.options ?? []).length <= 2 && styles.selectOptWide,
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
          <Text style={styles.draftBtnText}>{t('approval.create.saveDraft')}</Text>
        </Pressable>
        <Pressable
          style={[styles.btn, styles.submitBtn]}
          onPress={() => handleSubmit(false)}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.submitBtnText}>{t('approval.create.start')}</Text>
          )}
        </Pressable>
      </View>

      {datePicker && ((Platform.OS as string) === 'harmony' || datePicker.mode === 'datetime') ? (
        datePicker.mode === 'time' || (datePicker.mode === 'datetime' && datePicker.pendingDate) ? (
          <TimePickerModal
            visible
            title={t('common.selectTime')}
            value={(() => {
              const v = datePicker.pendingDate
                ? `${datePicker.pendingDate.getHours()}:${datePicker.pendingDate.getMinutes()}`
                : String(values[datePicker.field] ?? '');
              const m = String(v).match(/(\d{1,2}):(\d{1,2})/);
              if (m) return { hours: parseInt(m[1], 10), minutes: parseInt(m[2], 10) };
              const now = new Date();
              return { hours: now.getHours(), minutes: now.getMinutes() };
            })()}
            onConfirm={({ hours, minutes }) => {
              if (datePicker.mode === 'datetime' && datePicker.pendingDate) {
                const d = datePicker.pendingDate;
                const str = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
                updateValue(datePicker.field, str);
              } else {
                updateValue(datePicker.field, `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`);
              }
              setDatePicker(null);
            }}
            onClose={() => setDatePicker(null)}
          />
        ) : (
          <DatePickerSingleModal
            visible
            title={t('common.selectDateLabel')}
            value={
              values[datePicker.field]
                ? new Date(String(values[datePicker.field]).replace(' ', 'T'))
                : new Date()
            }
            onConfirm={(d) => {
              if (datePicker.mode === 'datetime') {
                skipDateCloseRef.current = true;
                setDatePicker({ ...datePicker, pendingDate: d });
              } else {
                updateValue(datePicker.field, d.toISOString().slice(0, 10));
                setDatePicker(null);
              }
            }}
            onClose={() => {
              if (skipDateCloseRef.current) {
                skipDateCloseRef.current = false;
                return;
              }
              setDatePicker(null);
            }}
          />
        )
      ) : datePicker ? (
        <DateTimePicker
          value={(() => {
            const v = values[datePicker.field];
            if (!v) return new Date();
            const s = String(v);
            if ((datePicker.mode === 'datetime' && (s.includes(' ') || s.includes('T'))) || datePicker.mode === 'time') {
              return new Date(s.replace(' ', 'T'));
            }
            return new Date(s);
          })()}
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
      ) : null}
    </KeyboardAvoidingView>
  );
}

const CARD_RADIUS = rpx(16);
const SHADOW = Platform.select({
  ios: { shadowColor: ApprovalTheme.primary, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8 },
  android: { elevation: 3 },
  default: {},
});
const BTN_SHADOW = Platform.select({
  ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 6 },
  android: { elevation: 3 },
  default: {},
});

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: ApprovalTheme.bgPage },
  centered: { justifyContent: 'center', alignItems: 'center' },
  navWrapper: {
    backgroundColor: Theme.bgWhite,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: ApprovalTheme.border,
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
  navTitle: { fontSize: 17, fontWeight: '600', color: Theme.textPrimary, letterSpacing: 0.3 },
  navRight: { width: 44 },
  body: { flex: 1 },
  bodyContent: { padding: rpx(24), paddingBottom: rpx(48) },
  fieldItem: {
    backgroundColor: Theme.bgWhite,
    borderRadius: CARD_RADIUS,
    padding: rpx(28),
    marginBottom: rpx(20),
    ...SHADOW,
  },
  fieldLabel: {
    fontSize: rpx(28),
    color: Theme.textPrimary,
    marginBottom: rpx(18),
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  required: { color: '#ff4d4f' },
  input: {
    backgroundColor: ApprovalTheme.bgPage,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: rpx(12),
    paddingHorizontal: rpx(24),
    paddingVertical: rpx(18),
    fontSize: rpx(28),
    color: Theme.textPrimary,
  },
  textarea: { minHeight: rpx(180), paddingTop: rpx(18), textAlignVertical: 'top' },
  dateTouch: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: ApprovalTheme.bgPage,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: rpx(12),
    paddingHorizontal: rpx(24),
    paddingVertical: rpx(18),
  },
  dateTouchText: { fontSize: rpx(28), color: Theme.textPrimary },
  dateTouchPlaceholder: { color: Theme.textPlaceholder },
  selectWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: rpx(8) },
  selectOpt: {
    width: '23%',
    paddingHorizontal: rpx(12),
    paddingVertical: rpx(18),
    borderRadius: rpx(24),
    borderWidth: 1,
    borderColor: Theme.border,
    backgroundColor: ApprovalTheme.bgPage,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectOptWide: {
    width: undefined,
    minWidth: '45%',
    flex: 1,
  },
  selectOptActive: {
    borderWidth: 1,
    borderColor: ApprovalTheme.inputFocus,
    backgroundColor: ApprovalTheme.primaryLight,
  },
  selectOptText: { fontSize: rpx(28), color: Theme.textPrimary },
  selectOptTextActive: { color: ApprovalTheme.primary, fontWeight: '600' },
  footer: {
    flexDirection: 'row',
    paddingHorizontal: rpx(24),
    paddingVertical: rpx(24),
    paddingTop: rpx(20),
    backgroundColor: Theme.bgWhite,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: ApprovalTheme.border,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: -2 }, shadowOpacity: 0.04, shadowRadius: 8 },
      android: { elevation: 8 },
      default: {},
    }),
  },
  btn: {
    flex: 1,
    paddingVertical: rpx(24),
    borderRadius: rpx(12),
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: rpx(88),
  },
  draftBtn: {
    backgroundColor: ApprovalTheme.primaryLight,
    borderWidth: 1,
    borderColor: Theme.border,
    marginRight: rpx(20),
  },
  draftBtnText: { fontSize: rpx(30), color: ApprovalTheme.primary, fontWeight: '600' },
  submitBtn: {
    backgroundColor: ApprovalTheme.primary,
    ...BTN_SHADOW,
  },
  submitBtnText: { fontSize: rpx(30), color: '#fff', fontWeight: '600' },
  emptyForm: { paddingVertical: rpx(40), alignItems: 'center' },
  emptyFormText: { fontSize: rpx(28), color: Theme.textSecondary },
  emptyText: { fontSize: rpx(28), color: Theme.textSecondary, marginBottom: 16 },
  backBtn: { paddingHorizontal: 24, paddingVertical: 12, backgroundColor: ApprovalTheme.primary, borderRadius: rpx(12) },
  backBtnText: { color: '#fff', fontSize: 15, fontWeight: '600' },
});
