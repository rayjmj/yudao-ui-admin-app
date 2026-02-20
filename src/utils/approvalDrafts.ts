/**
 * 审批申请草稿 - 本地临时保存，在「已提交」列表中展示
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const APPROVAL_DRAFTS_KEY = 'approval_drafts';

export type ApprovalDraftNode = { id: string; name: string };

export type ApprovalDraft = {
  id: string;
  definitionId: string;
  definitionName: string;
  values: Record<string, string | number>;
  selectedAssignees: Record<string, number[]>;
  selectedAssigneeNames: Record<string, string>;
  startUserSelectNodes: ApprovalDraftNode[];
  createTime: string;
};

export async function getApprovalDrafts(): Promise<ApprovalDraft[]> {
  try {
    const raw = await AsyncStorage.getItem(APPROVAL_DRAFTS_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as ApprovalDraft[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export async function saveApprovalDraft(draft: Omit<ApprovalDraft, 'id' | 'createTime'>): Promise<ApprovalDraft> {
  const full: ApprovalDraft = {
    ...draft,
    id: `draft-${Date.now()}`,
    createTime: new Date().toISOString(),
  };
  const list = await getApprovalDrafts();
  list.unshift(full);
  await AsyncStorage.setItem(APPROVAL_DRAFTS_KEY, JSON.stringify(list));
  return full;
}

export async function getApprovalDraftById(draftId: string): Promise<ApprovalDraft | null> {
  const list = await getApprovalDrafts();
  return list.find((d) => d.id === draftId) ?? null;
}

export async function removeApprovalDraft(draftId: string): Promise<void> {
  const list = await getApprovalDrafts();
  const next = list.filter((d) => d.id !== draftId);
  await AsyncStorage.setItem(APPROVAL_DRAFTS_KEY, JSON.stringify(next));
}
