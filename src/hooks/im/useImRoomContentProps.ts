/**
 * IM 聊天室主内容 Props Hook — 聚合所有子 hooks，返回 ImRoomMainContent 所需 props
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DeviceEventEmitter, FlatList, type TextInput } from 'react-native';
import { getRoomMessagesMemory, setRoomMessagesMemory } from '@/src/services/im/imCache';
import { useImRoomHistory } from './useImRoomHistory';
import { useImRoomRealtime } from './useImRoomRealtime';
import { useImRoomReadReceipts } from './useImRoomReadReceipts';
import { useImRoomVoice } from './useImRoomVoice';
import { useImRoomMessageActions } from './useImRoomMessageActions';
import { useImRoomDraft } from './useImRoomDraft';
import { useImRoomCallHandlers } from './useImRoomCallHandlers';
import { useImRoomActions } from './useImRoomActions';
import { useImRoomState } from './useImRoomState';
import { useImRoomSend } from './useImRoomSend';
import { useImRoomInit } from './useImRoomInit';
import { useImRoomEndedCallIds } from './useImRoomEndedCallIds';
import { useImRoomContentPropsHandlers } from './useImRoomContentPropsHandlers';
import { buildImRoomContentProps } from './buildImRoomContentProps';
import type { ImRoomMainContentProps } from '@/src/components/im/ImRoomMainContent';

export interface UseImRoomContentPropsParams {
  roomId: string | undefined;
  type: string;
  name: string | undefined;
  otherUserId: string | undefined;
  router: { back: () => void; push: (path: string | { pathname: string; params?: Record<string, string | number | undefined> }, params?: Record<string, string | number | undefined>) => void };
  meetingCtx: ReturnType<typeof import('@/src/contexts/MeetingContext').useMeetingContextOptional>;
  insets: { top: number; bottom: number };
  t: (key: string, opts?: Record<string, string | number>) => string;
}

export type UseImRoomContentPropsResult =
  | { invalid: true }
  | ({ invalid?: false } & ImRoomMainContentProps);

export function useImRoomContentProps({
  roomId,
  type,
  name,
  otherUserId,
  router,
  meetingCtx,
  insets,
  t,
}: UseImRoomContentPropsParams): UseImRoomContentPropsResult {
  const isNewChat = roomId === 'new' && !!otherUserId && type === 'd';

  const state = useImRoomState({
    initialHeaderName: name || (type === 'p' ? t('im.defaultGroupName') : t('im.defaultChatName')),
  });
  const {
    input,
    setInput,
    sending,
    setSending,
    uploadProgress,
    setUploadProgress,
    showPanel,
    setShowPanel,
    showEmojiPanel,
    setShowEmojiPanel,
    voiceMode,
    setVoiceMode,
    meetings,
    setMeetings,
    isOnline,
    setIsOnline,
    showCallTypeSheet,
    setShowCallTypeSheet,
    callStarting,
    setCallStarting,
    joiningGroupCall,
    setJoiningGroupCall,
    groupMemberNames,
    setGroupMemberNames,
    resolvedRoomId,
    setResolvedRoomId,
    headerName,
    setHeaderName,
    currentRcUserId,
    setCurrentRcUserId,
    previewUrl,
    setPreviewUrl,
  } = state;

  const effectiveRoomId = roomId !== 'new' ? (roomId ?? '') : (resolvedRoomId || roomId || '');
  const memMessages =
    effectiveRoomId && effectiveRoomId !== 'new' ? getRoomMessagesMemory(effectiveRoomId, type) : null;

  const avatarMapRef = useRef<Record<string, string>>({});
  const nameMapRef = useRef<Record<string, string>>({});
  const flatListRef = useRef<FlatList>(null);
  const inputRef = useRef<TextInput>(null);
  const onEndReachedCalledRef = useRef(true);
  const inputValueRef = useRef('');
  const msgMeasureRef = useRef<
    Record<string, {
      measure?: (f: (x: number, y: number, w: number, h: number, pageX: number, pageY: number) => void) => void;
      measureInWindow?: (f: (x: number, y: number, w: number, h: number) => void) => void;
    } | null>
  >({});

  const {
    loadHistory,
    loadMoreHistory,
    loading,
    setLoading,
    loadingMore,
    loadFailed,
    messages,
    setMessages,
    lastLoadHistoryAtRef,
  } = useImRoomHistory({ roomId, type, effectiveRoomId, memMessages, isNewChat });

  const [extraEndedCallIds, setExtraEndedCallIds] = useState<Set<number>>(new Set());
  useEffect(() => {
    if (!effectiveRoomId || effectiveRoomId === 'new') return;
    const sub = DeviceEventEmitter.addListener(
      'MeetingEnded',
      (e: { conversationId?: string; callId?: number }) => {
        if (e?.conversationId === effectiveRoomId && e?.callId != null && e.callId > 0) {
          setExtraEndedCallIds((prev) => new Set(prev).add(Number(e.callId)));
        }
      }
    );
    return () => sub.remove();
  }, [effectiveRoomId]);

  const mergedEndedCallIds = useMemo(() => {
    const s = new Set(extraEndedCallIds);
    meetingCtx?.locallyEndedCallIds?.forEach((id) => s.add(id));
    return s;
  }, [extraEndedCallIds, meetingCtx?.locallyEndedCallIds]);

  const endedCallIds = useImRoomEndedCallIds(messages, mergedEndedCallIds);

  const realtimeRouter = {
    push: (opts: { pathname: string; params?: Record<string, string> }) => {
      router.push(opts.pathname);
    },
  };

  const { typingUsername, incomingGroupCallData, setIncomingGroupCallData } = useImRoomRealtime({
    effectiveRoomId,
    type,
    input,
    setMessages,
    nameMapRef,
    router: realtimeRouter,
  });

  const { readReceiptMap, setReadReceiptMap } = useImRoomReadReceipts({
    messages,
    type,
    effectiveRoomId,
    currentRcUserId,
  });

  const setVoiceTranscriptionMapRef = useRef<
    React.Dispatch<React.SetStateAction<Record<string, string | 'loading'>>>
  >(null);

  const msgActions = useImRoomMessageActions({
    messages,
    setMessages,
    roomId,
    effectiveRoomId,
    type,
    currentRcUserId,
    isOnline,
    inputRef,
    setInput,
    router: router as unknown as {
      push: (path: string | { pathname: string; params?: Record<string, string> }) => void;
    },
    t,
    avatarMapRef,
    setVoiceTranscriptionMap: useCallback((v: React.SetStateAction<Record<string, string | 'loading'>>) => {
      setVoiceTranscriptionMapRef.current?.(v);
    }, []),
  });
  const {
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
    onViewableItemsChanged,
    viewabilityConfigRef,
  } = msgActions;

  const sendApi = useImRoomSend({
    roomId,
    resolvedRoomId,
    setResolvedRoomId,
    otherUserId,
    type,
    effectiveRoomId,
    isNewChat,
    input,
    setInput,
    sending,
    setSending,
    setUploadProgress,
    quotedMsg,
    setQuotedMsg,
    setMessages,
    loadHistory,
    t,
    isOnline,
  });
  const { ensureRoomId, handleSend, appendUploaded, getRcFileUrl, getRcImageSource, onUploadProgress } = sendApi;

  const {
    isRecording,
    recordDurationSec,
    handleVoicePressIn,
    handleVoicePressOut,
    playAudio,
    stopAudio,
    playingUrl,
    voicePlayFrame,
    voiceDurationMap,
    voiceTranscriptionMap,
    setVoiceTranscriptionMap,
  } = useImRoomVoice({
    ensureRoomId,
    appendUploaded,
    getRcFileUrl,
    t,
    onUploadProgress,
    onSendingChange: (s) => {
      setSending(s);
      if (!s) setUploadProgress(0);
    },
  });
  useEffect(() => {
    setVoiceTranscriptionMapRef.current = setVoiceTranscriptionMap;
  }, [setVoiceTranscriptionMap]);

  useImRoomDraft({ effectiveRoomId, otherUserId, input, inputValueRef, setInput });

  const canStartCall = type === 'd' && !!otherUserId && !!effectiveRoomId && effectiveRoomId !== 'new';
  const canStartGroupCall = type === 'p' && !!effectiveRoomId && effectiveRoomId !== 'new';
  const canStartMeeting = !!effectiveRoomId && effectiveRoomId !== 'new';

  const {
    handleStartCall,
    handleJoinGroupCall,
    handleOpenGroupCallInvite,
    handleStartMeeting,
    handleOpenCallTypeSheet,
    handleJoinFromBanner,
  } = useImRoomCallHandlers({
    effectiveRoomId: effectiveRoomId || null,
    otherUserId,
    headerName,
    meetingCtx,
    setShowPanel,
    setShowCallTypeSheet,
    setCallStarting,
    joiningGroupCall,
    setJoiningGroupCall,
    endedCallIds,
    incomingGroupCallData,
    setIncomingGroupCallData,
    t,
    router,
  });

  const { actionItems, fileSourceSheetVisible, closeFileSourceSheet, handleLocalFile, handleOpenCloudFilePicker, androidFilePickerVisible, closeAndroidFilePicker, handleAndroidFileSelected } = useImRoomActions({
    ensureRoomId,
    setShowPanel,
    setSending,
    setUploadProgress,
    appendUploaded,
    onUploadProgress,
    t,
    canStartCall,
    canStartGroupCall,
    canStartMeeting,
    handleOpenCallTypeSheet,
    handleOpenGroupCallInvite,
    handleStartMeeting,
    router,
    roomId,
  });

  const {
    handleVoiceToggle,
    handlePlusPress,
    handleEmojiToggle,
    dismissPanels,
    onEmojiPress,
    handleDismissGroupCallBanner,
  } = useImRoomContentPropsHandlers({
    voiceMode,
    showPanel,
    setVoiceMode,
    setShowPanel,
    setShowEmojiPanel,
    setInput,
    inputRef,
    setIncomingGroupCallData: (v) => setIncomingGroupCallData(v as any),
    t,
  });

  useEffect(() => {
    inputValueRef.current = input;
  }, [input]);

  useEffect(() => {
    if (!effectiveRoomId || effectiveRoomId === 'new' || !messages.length) return;
    setRoomMessagesMemory(effectiveRoomId, type, messages);
  }, [effectiveRoomId, type, messages]);

  useImRoomInit({
    roomId,
    type,
    effectiveRoomId,
    isNewChat,
    setLoading,
    setReadReceiptMap,
    loadHistory,
    lastLoadHistoryAtRef,
    setMessages,
    setIsOnline,
    setMeetings,
    setGroupMemberNames,
    setShowPanel,
    setShowEmojiPanel,
    setHeaderName,
    setCurrentRcUserId,
    avatarMapRef,
    nameMapRef,
    name,
  });

  if (!roomId) {
    return { invalid: true };
  }

  const contentProps = buildImRoomContentProps({
    insets, roomId, type, headerName, groupMemberNames, otherUserId, router, t,
    loading, messages, loadMoreHistory, loadingMore, loadFailed, loadHistory,
    multiSelectMode, selectedMsgIds, handleSelectToHere, setMessages, setMultiSelectMode, setSelectedMsgIds,
    flatListRef, onEndReachedCalledRef, viewabilityConfigRef, onViewableItemsChanged, trimSelectionToVisibleRange,
    showPanel, showEmojiPanel, dismissPanels, setShowPanel, setShowEmojiPanel, setLongPressMsg, setMenuPosition,
    canStartMeeting, meetings, effectiveRoomId, incomingGroupCallData, handleJoinFromBanner, handleDismissGroupCallBanner,
    isRecording, recordDurationSec, previewUrl, setPreviewUrl, typingUsername, uploadProgress, currentRcUserId, isOnline,
    avatarMapRef, quotedMsg, setQuotedMsg, input, setInput, voiceMode, handleVoiceToggle, handleVoicePressIn, handleVoicePressOut,
    handleEmojiToggle, handleSend, handlePlusPress, inputRef, actionItems, showCallTypeSheet, setShowCallTypeSheet,
    handleOpenGroupCallInvite, handleStartCall, callStarting, onEmojiPress, longPressMsg, menuPosition,
    menuRenderedHeight, setMenuRenderedHeight, voiceTranscriptionMap, handleCopy, handleForward, handleDelete, handleQuote,
    handleMultiSelect, handleRecall, handleVoiceToText, handleCancelVoiceToText, closeMenu, editMsg, editText, setEditMsg, setEditText,
    handleEditConfirm, sending, endedCallIds, getRcFileUrl, getRcImageSource, handleReEdit, handleJoinGroupCall, handleMsgLongPress,
    handleToggleSelect, playingUrl, voiceDurationMap, voicePlayFrame, readReceiptMap, msgMeasureRef, nameMapRef, playAudio, stopAudio,
    fileSourceSheetVisible, closeFileSourceSheet, handleLocalFile, handleOpenCloudFilePicker,
    androidFilePickerVisible, closeAndroidFilePicker, handleAndroidFileSelected,
  });
  return { invalid: false, ...contentProps };
}
