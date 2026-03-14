import React from 'react';
import { View, type TextInput } from 'react-native';
import { INPUT_BAR_BG } from '@/src/features/im/roomConstants';
import { ImRoomInputBar } from './ImRoomInputBar';
import { ImRoomActionPanel } from './ImRoomActionPanel';
import { ImRoomEmojiPanel } from './ImRoomEmojiPanel';
import { CallTypeSheet } from './CallTypeSheet';
import { MsgActionMenu } from './MsgActionMenu';
import { EditMessageModal } from './EditMessageModal';
import type { RcMessage } from '@/src/services/im/rocketChat';

interface ImRoomInputSectionProps {
  insets: { top: number; bottom: number };
  input: string;
  setInput: React.Dispatch<React.SetStateAction<string>>;
  voiceMode: boolean;
  isRecording: boolean;
  sending: boolean;
  hasText: boolean;
  showPanel: boolean;
  showEmojiPanel: boolean;
  showCallTypeSheet: boolean;
  actionItems: { icon: string; label: string; onPress: () => void }[];
  longPressMsg: RcMessage | null;
  menuPosition: { x: number; y: number; w: number; h: number } | null;
  menuRenderedHeight: number;
  editMsg: RcMessage | null;
  editText: string;
  winW: number;
  winH: number;
  inputRef: React.RefObject<TextInput | null>;
  t: (key: string, opts?: Record<string, string>) => string;
  onVoiceToggle: () => void;
  onVoicePressIn: () => void;
  onVoicePressOut: () => void;
  onEmojiToggle: () => void;
  onSend: () => void;
  onPlusPress: () => void;
  setShowPanel: (v: boolean) => void;
  setShowEmojiPanel: (v: boolean) => void;
  setShowCallTypeSheet: React.Dispatch<React.SetStateAction<boolean>>;
  onEmojiPress: (emoji: string) => void;
  onVideoCall: () => void;
  onVoiceCall: () => void;
  canStartGroupCall: boolean;
  callStarting: boolean;
  currentRcUserId: string;
  voiceTranscriptionMap: Record<string, string | 'loading'>;
  onCopy: () => void;
  onForward: () => void;
  onDelete: () => void;
  onQuote: () => void;
  onMultiSelect: () => void;
  onRecall: () => void;
  onVoiceToText: () => void;
  onCancelVoiceToText: () => void;
  closeMenu: () => void;
  setMenuRenderedHeight: (v: number) => void;
  setEditMsg: (v: RcMessage | null) => void;
  setEditText: (v: string) => void;
  handleEditConfirm: () => void;
}

export function ImRoomInputSection(props: ImRoomInputSectionProps) {
  const {
    insets,
    input,
    setInput,
    voiceMode,
    isRecording,
    sending,
    hasText,
    showPanel,
    showEmojiPanel,
    showCallTypeSheet,
    actionItems,
    longPressMsg,
    menuPosition,
    menuRenderedHeight,
    editMsg,
    editText,
    winW,
    winH,
    inputRef,
    t,
    onVoiceToggle,
    onVoicePressIn,
    onVoicePressOut,
    onEmojiToggle,
    onSend,
    onPlusPress,
    setShowPanel,
    setShowEmojiPanel,
    setShowCallTypeSheet,
    onEmojiPress,
    onVideoCall,
    onVoiceCall,
    canStartGroupCall,
    callStarting,
    currentRcUserId,
    voiceTranscriptionMap,
    onCopy,
    onForward,
    onDelete,
    onQuote,
    onMultiSelect,
    onRecall,
    onVoiceToText,
    onCancelVoiceToText,
    closeMenu,
    setMenuRenderedHeight,
    setEditMsg,
    setEditText,
    handleEditConfirm,
  } = props;

  return (
    <>
      <ImRoomInputBar
        input={input}
        setInput={setInput}
        voiceMode={voiceMode}
        isRecording={isRecording}
        sending={sending}
        hasText={hasText}
        onVoiceToggle={onVoiceToggle}
        onVoicePressIn={onVoicePressIn}
        onVoicePressOut={onVoicePressOut}
        onEmojiToggle={onEmojiToggle}
        onSend={onSend}
        onPlusPress={onPlusPress}
        showEmojiPanel={showEmojiPanel}
        setShowPanel={setShowPanel}
        setShowEmojiPanel={setShowEmojiPanel}
        inputRef={inputRef}
        t={t}
      />

      {showPanel && (
        <ImRoomActionPanel
          actionItems={actionItems}
          paddingBottom={Math.max(insets.bottom, 16)}
        />
      )}

      <CallTypeSheet
        visible={showCallTypeSheet}
        onClose={() => setShowCallTypeSheet(false)}
        onVideoCall={onVideoCall}
        onVoiceCall={onVoiceCall}
        canStartGroupCall={canStartGroupCall}
        callStarting={callStarting}
        paddingBottom={Math.max(insets.bottom, 12)}
        t={t}
      />

      {showEmojiPanel && (
        <ImRoomEmojiPanel
          onEmojiPress={onEmojiPress}
          paddingBottom={Math.max(insets.bottom, 16)}
        />
      )}

      <MsgActionMenu
        visible={!!longPressMsg}
        msg={longPressMsg}
        menuPosition={menuPosition}
        menuRenderedHeight={menuRenderedHeight}
        currentRcUserId={currentRcUserId}
        voiceTranscriptionMap={voiceTranscriptionMap}
        winW={winW}
        winH={winH}
        insets={insets}
        onClose={closeMenu}
        onCopy={onCopy}
        onForward={onForward}
        onDelete={onDelete}
        onQuote={onQuote}
        onMultiSelect={onMultiSelect}
        onRecall={onRecall}
        onVoiceToText={onVoiceToText}
        onCancelVoiceToText={onCancelVoiceToText}
        onLayout={setMenuRenderedHeight}
        t={t}
      />

      {!showPanel && !showEmojiPanel && insets.bottom > 0 && (
        <View style={{ height: insets.bottom, backgroundColor: INPUT_BAR_BG }} />
      )}

      <EditMessageModal
        visible={!!editMsg}
        editText={editText}
        onEditTextChange={setEditText}
        onConfirm={handleEditConfirm}
        onCancel={() => {
          setEditMsg(null);
          setEditText('');
        }}
        paddingBottom={insets.bottom + 16}
        t={t}
      />
    </>
  );
}
