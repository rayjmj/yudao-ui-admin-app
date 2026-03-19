/**
 * IM 聊天室消息操作 Hook：复制、转发、删除、引用、多选、撤回、语音转文字、编辑
 */
import { useCallback, useRef, useState } from 'react';
import type { TextInput } from 'react-native';
import type { RcMessage } from '@/src/services/im/rocketChat';
import {
  getMessageEditableText,
  executeCopy,
  executeForward,
  executeDelete,
  executeQuote,
  executeMultiSelect,
  executeRecall,
  executeVoiceToText,
  executeCancelVoiceToText,
  executeReEdit,
  executeEditConfirm,
} from './imRoomMessageActionHandlers';
import {
  trimSelectionToVisibleRange as doTrimSelection,
  buildSelectToHereRange,
} from './imRoomMessageSelectionUtils';

export interface UseImRoomMessageActionsParams {
  messages: RcMessage[];
  setMessages: React.Dispatch<React.SetStateAction<RcMessage[]>>;
  roomId: string | undefined;
  effectiveRoomId: string;
  type: string;
  currentRcUserId: string;
  isOnline: boolean;
  inputRef: React.RefObject<TextInput | null>;
  setInput: React.Dispatch<React.SetStateAction<string>>;
  router: { push: (path: string | { pathname: string; params?: Record<string, string> }) => void };
  t: (key: string) => string;
  avatarMapRef: React.MutableRefObject<Record<string, string>>;
  setVoiceTranscriptionMap: React.Dispatch<React.SetStateAction<Record<string, string | 'loading'>>>;
}

export interface UseImRoomMessageActionsResult {
  handleCopy: () => Promise<void>;
  handleForward: () => void;
  handleDelete: () => Promise<void>;
  handleQuote: () => void;
  handleMultiSelect: () => void;
  handleRecall: () => Promise<void>;
  handleVoiceToText: () => Promise<void>;
  handleCancelVoiceToText: () => void;
  handleEditConfirm: () => Promise<void>;
  handleReEdit: (recalledText: string) => void;
  closeMenu: () => void;
  longPressMsg: RcMessage | null;
  menuPosition: { x: number; y: number; w: number; h: number } | null;
  setLongPressMsg: React.Dispatch<React.SetStateAction<RcMessage | null>>;
  setMenuPosition: React.Dispatch<React.SetStateAction<{ x: number; y: number; w: number; h: number } | null>>;
  quotedMsg: RcMessage | null;
  setQuotedMsg: React.Dispatch<React.SetStateAction<RcMessage | null>>;
  multiSelectMode: boolean;
  selectedMsgIds: Set<string>;
  setMultiSelectMode: React.Dispatch<React.SetStateAction<boolean>>;
  setSelectedMsgIds: React.Dispatch<React.SetStateAction<Set<string>>>;
  editMsg: RcMessage | null;
  editText: string;
  setEditMsg: React.Dispatch<React.SetStateAction<RcMessage | null>>;
  setEditText: React.Dispatch<React.SetStateAction<string>>;
  menuRenderedHeight: number;
  setMenuRenderedHeight: React.Dispatch<React.SetStateAction<number>>;
  trimSelectionToVisibleRange: () => void;
  handleSelectToHere: () => void;
  handleToggleSelect: (msgId: string) => void;
  handleMsgLongPress: (
    msg: RcMessage,
    e?: { nativeEvent?: { pageX?: number; pageY?: number; locationX?: number; locationY?: number } }
  ) => void;
  viewableIndicesRef: React.MutableRefObject<Set<number>>;
  onViewableItemsChanged: (info: { viewableItems: Array<{ index: number | null }> }) => void;
  viewabilityConfigRef: React.MutableRefObject<{ itemVisiblePercentThreshold: number }>;
}

export function useImRoomMessageActions({
  messages,
  setMessages,
  roomId,
  effectiveRoomId,
  type,
  currentRcUserId,
  isOnline,
  inputRef,
  setInput,
  router,
  t,
  avatarMapRef,
  setVoiceTranscriptionMap,
}: UseImRoomMessageActionsParams): UseImRoomMessageActionsResult {
  const [longPressMsg, setLongPressMsg] = useState<RcMessage | null>(null);
  const [menuPosition, setMenuPosition] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);
  const [quotedMsg, setQuotedMsg] = useState<RcMessage | null>(null);
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [selectedMsgIds, setSelectedMsgIds] = useState<Set<string>>(new Set());
  const [editMsg, setEditMsg] = useState<RcMessage | null>(null);
  const [editText, setEditText] = useState('');
  const [menuRenderedHeight, setMenuRenderedHeight] = useState(72);

  const multiSelectModeRef = useRef(false);
  const selectedMsgIdsRef = useRef<Set<string>>(new Set());
  const viewableIndicesRef = useRef<Set<number>>(new Set());
  multiSelectModeRef.current = multiSelectMode;
  selectedMsgIdsRef.current = selectedMsgIds;
  const viewabilityConfigRef = useRef({ itemVisiblePercentThreshold: 60 });

  const closeMenu = useCallback(() => {
    setLongPressMsg(null);
    setMenuPosition(null);
  }, []);

  const getMessageEditableTextFn = useCallback(
    (m: RcMessage) => getMessageEditableText(m, t),
    [t]
  );

  const handleCopy = useCallback(
    () => executeCopy(longPressMsg, closeMenu, t),
    [longPressMsg, closeMenu, t]
  );
  const handleForward = useCallback(
    () => executeForward(longPressMsg, closeMenu, avatarMapRef, router),
    [longPressMsg, closeMenu, router, avatarMapRef]
  );
  const handleDelete = useCallback(
    () =>
      executeDelete(
        longPressMsg,
        closeMenu,
        roomId,
        currentRcUserId,
        isOnline,
        setMessages,
        t,
        type
      ),
    [longPressMsg, closeMenu, roomId, currentRcUserId, isOnline, setMessages, t, type]
  );
  const handleQuote = useCallback(
    () => executeQuote(longPressMsg, closeMenu, setQuotedMsg, inputRef),
    [longPressMsg, closeMenu, inputRef]
  );
  const handleMultiSelect = useCallback(
    () => executeMultiSelect(longPressMsg, closeMenu, setMultiSelectMode, setSelectedMsgIds),
    [longPressMsg, closeMenu]
  );
  const handleRecall = useCallback(
    () =>
      executeRecall(
        longPressMsg,
        closeMenu,
        roomId,
        isOnline,
        getMessageEditableTextFn,
        setMessages,
        t,
        type
      ),
    [longPressMsg, closeMenu, roomId, isOnline, getMessageEditableTextFn, setMessages, t, type]
  );
  const handleVoiceToText = useCallback(
    () => executeVoiceToText(longPressMsg, closeMenu, setVoiceTranscriptionMap, t),
    [longPressMsg, closeMenu, setVoiceTranscriptionMap, t]
  );
  const handleCancelVoiceToText = useCallback(
    () => executeCancelVoiceToText(longPressMsg, closeMenu, setVoiceTranscriptionMap),
    [longPressMsg, closeMenu, setVoiceTranscriptionMap]
  );
  const handleReEdit = useCallback(
    (recalledText: string) => executeReEdit(recalledText, setInput, inputRef),
    [inputRef, setInput]
  );
  const handleEditConfirm = useCallback(
    () =>
      executeEditConfirm(
        editMsg,
        editText,
        roomId,
        isOnline,
        setMessages,
        setEditMsg,
        setEditText,
        t
      ),
    [editMsg, editText, roomId, isOnline, setMessages, t]
  );

  const trimSelectionToVisibleRange = useCallback(() => {
    if (!multiSelectModeRef.current || selectedMsgIdsRef.current.size === 0) return;
    doTrimSelection(
      messages,
      viewableIndicesRef.current,
      selectedMsgIdsRef.current,
      setSelectedMsgIds
    );
  }, [messages]);

  const trimSelectionRef = useRef(trimSelectionToVisibleRange);
  trimSelectionRef.current = trimSelectionToVisibleRange;

  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: Array<{ index: number | null }> }) => {
      viewableIndicesRef.current = new Set(
        viewableItems.map((v) => v.index).filter((i): i is number => i != null)
      );
      trimSelectionRef.current();
    },
    []
  );

  const handleSelectToHere = useCallback(() => {
    const next = buildSelectToHereRange(
      messages,
      viewableIndicesRef.current,
      selectedMsgIds
    );
    if (next.size > 0) setSelectedMsgIds(next);
  }, [messages, selectedMsgIds]);

  const handleToggleSelect = useCallback((msgId: string) => {
    setSelectedMsgIds((prev) => {
      const next = new Set(prev);
      if (next.has(msgId)) next.delete(msgId);
      else next.add(msgId);
      return next;
    });
  }, []);

  const handleMsgLongPress = useCallback(
    (
      msg: RcMessage,
      e?: {
        nativeEvent?: {
          pageX?: number;
          pageY?: number;
          locationX?: number;
          locationY?: number;
        };
      }
    ) => {
      if (multiSelectMode) return;
      setLongPressMsg(msg);
      const pageX = e?.nativeEvent?.pageX;
      const pageY = e?.nativeEvent?.pageY;
      const locY = e?.nativeEvent?.locationY ?? 0;
      if (pageX != null && pageY != null && pageY > 0) {
        const bubbleTop = pageY - locY;
        setMenuPosition({ x: pageX, y: bubbleTop, w: 0, h: 0 });
      } else {
        setMenuPosition(null);
      }
    },
    [multiSelectMode]
  );

  return {
    handleCopy,
    handleForward,
    handleDelete,
    handleQuote,
    handleMultiSelect,
    handleRecall,
    handleVoiceToText,
    handleCancelVoiceToText,
    handleEditConfirm,
    handleReEdit,
    closeMenu,
    longPressMsg,
    menuPosition,
    setLongPressMsg,
    setMenuPosition,
    quotedMsg,
    setQuotedMsg,
    multiSelectMode,
    selectedMsgIds,
    setMultiSelectMode,
    setSelectedMsgIds,
    editMsg,
    editText,
    setEditMsg,
    setEditText,
    menuRenderedHeight,
    setMenuRenderedHeight,
    trimSelectionToVisibleRange,
    handleSelectToHere,
    handleToggleSelect,
    handleMsgLongPress,
    viewableIndicesRef,
    onViewableItemsChanged,
    viewabilityConfigRef,
  };
}
