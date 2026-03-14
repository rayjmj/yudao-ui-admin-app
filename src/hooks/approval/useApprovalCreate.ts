import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useAppFocusEffect } from '@/src/platform/useFocusEffect';
import {
  getApprovalDraftById,
  saveApprovalDraft,
  removeApprovalDraft,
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
import {
  BPM_MODEL_FORM_TYPE_NORMAL,
  type FormFieldSchema,
} from '@/src/features/approval/createConstants';
import {
  parseFormFields,
  getFieldDisplayLabel,
  getOptionDisplayLabel,
} from '@/src/features/approval/createUtils';

export type DatePickerState = {
  field: string;
  mode: 'date' | 'time' | 'datetime';
  pendingDate?: Date;
} | null;

export function useApprovalCreate() {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const router = useAppRouter();
  const params = useAppLocalSearchParams<{ definitionId: string; name?: string; draftId?: string }>();
  const definitionId = params.definitionId;
  const draftId = params.draftId ?? '';
  const routeName = params.name ? decodeURIComponent(params.name) : '';
  const draftRestored = useRef(false);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [definition, setDefinition] = useState<ProcessDefinitionDetail | null>(null);
  const [fields, setFields] = useState<FormFieldSchema[]>([]);
  const [values, setValues] = useState<Record<string, string | number>>({});
  const [datePicker, setDatePicker] = useState<DatePickerState>(null);
  const skipDateCloseRef = useRef(false);
  const [startUserSelectNodes, setStartUserSelectNodes] = useState<ApprovalDetailActivityNode[]>([]);
  const [selectedAssignees, setSelectedAssignees] = useState<Record<string, number[]>>({});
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

  const fieldsWithI18n = useMemo(() => {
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
        const instanceName = (nickname || '我') + '的' + (processName || '申请');
        await createProcessInstance({
          processDefinitionId: definition.id,
          variables: { ...values },
          startUserSelectAssignees: startUserSelectNodes.length > 0 ? selectedAssignees : undefined,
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

  return {
    t,
    insets,
    definitionId,
    draftId,
    routeName,
    loading,
    submitting,
    definition,
    fields,
    fieldsWithI18n,
    values,
    updateValue,
    datePicker,
    setDatePicker,
    skipDateCloseRef,
    startUserSelectNodes,
    selectedAssignees,
    selectedAssigneeNames,
    validate,
    handleSubmit,
    openApproverPicker,
    router,
  };
}
