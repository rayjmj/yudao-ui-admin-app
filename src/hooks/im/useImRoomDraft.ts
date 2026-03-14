/**
 * IM 聊天室草稿 Hook：进入时加载草稿，离开时保存草稿，输入时防抖保存
 */
import { useCallback, useEffect } from 'react';
import { useAppFocusEffect } from '@/src/platform/useFocusEffect';
import { getDraftKey, getDraftMap, saveDraft } from '@/src/utils/imDrafts';

export interface UseImRoomDraftParams {
  effectiveRoomId: string;
  otherUserId?: string;
  input: string;
  inputValueRef: React.MutableRefObject<string>;
  setInput: React.Dispatch<React.SetStateAction<string>>;
}

/**
 * 草稿 load/save on focus.
 * - 进入时：从 getDraftMap 加载草稿到 input
 * - 离开时：将 inputValueRef.current 保存到 saveDraft
 * - 输入时：300ms 防抖保存（防竞态）
 */
export function useImRoomDraft({
  effectiveRoomId,
  otherUserId,
  input,
  inputValueRef,
  setInput,
}: UseImRoomDraftParams): void {
  useEffect(() => {
    inputValueRef.current = input;
  }, [input, inputValueRef]);

  // 输入时实时保存草稿（防竞态：离开时再存可能未完成，列表已先加载）
  useEffect(() => {
    const key = getDraftKey(effectiveRoomId, otherUserId);
    if (!key) return;
    const t = setTimeout(() => saveDraft(key, input), 300);
    return () => clearTimeout(t);
  }, [input, effectiveRoomId, otherUserId]);

  useAppFocusEffect(
    useCallback(() => {
      const key = getDraftKey(effectiveRoomId, otherUserId);
      if (key) {
        getDraftMap().then((map) => {
          const draft = map[key];
          if (draft) setInput(draft);
        });
      }
      return () => {
        const text = inputValueRef.current;
        if (text && text.trim()) {
          const k = getDraftKey(effectiveRoomId, otherUserId);
          if (k) saveDraft(k, text);
        }
      };
    }, [effectiveRoomId, otherUserId, setInput, inputValueRef])
  );
}
