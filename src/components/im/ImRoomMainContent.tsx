import React from 'react';
import {
  View,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  useWindowDimensions,
  DeviceEventEmitter,
} from 'react-native';
import { MessageBubble } from '@/src/components/im/MessageBubble';
import { GroupCallBanner } from '@/src/components/im/GroupCallBanner';
import { ImRoomHeader } from '@/src/components/im/ImRoomHeader';
import { ImRoomSkeleton } from '@/src/components/im/ImRoomSkeleton';
import { ImRoomMeetingBlock } from '@/src/components/im/ImRoomMeetingBlock';
import { ImRoomRecordOverlay } from '@/src/components/im/ImRoomRecordOverlay';
import { ImRoomMessageList } from '@/src/components/im/ImRoomMessageList';
import { ImRoomImagePreview } from '@/src/components/im/ImRoomImagePreview';
import { ImRoomTypingIndicator } from '@/src/components/im/ImRoomTypingIndicator';
import { ImRoomUploadProgress } from '@/src/components/im/ImRoomUploadProgress';
import { ImRoomMultiSelectBar } from '@/src/components/im/ImRoomMultiSelectBar';
import { ImRoomQuotedBar } from '@/src/components/im/ImRoomQuotedBar';
import { ImRoomInputSection } from '@/src/components/im/ImRoomInputSection';
import { FileSourceSheet } from '@/src/components/im/FileSourceSheet';
import { AndroidFilePicker } from '@/src/components/im/AndroidFilePicker';
import { FilePreviewModal } from '@/src/components/cloud/FilePreviewModal';
import { imRoomStyles as s } from '@/src/components/im/ImRoomStyles';
import type { ImRoomMainContentProps } from '@/src/components/im/ImRoomMainContentTypes';
import type { RcMessage } from '@/src/services/im/rocketChat';
import type { CloudFileVO } from '@/src/services/cloud/types';
import { getRoomMessagesMemory, setRoomMessagesMemory } from '@/src/services/im/imCache';
import { clearRecentSent } from '@/src/utils/imRecentSent';
import { markConversationNeedsListResort } from '@/src/utils/imPendingListResort';

export type { ImRoomMainContentProps } from '@/src/components/im/ImRoomMainContentTypes';

export function ImRoomMainContent(props: ImRoomMainContentProps) {
  const {
    insets,
    roomId,
    type,
    headerName,
    groupMemberNames,
    otherUserId,
    router,
    t,
    loading,
    messages,
    loadMoreHistory,
    loadingMore,
    loadFailed,
    loadHistory,
    multiSelectMode,
    selectedMsgIds,
    handleSelectToHere,
    setMessages,
    setMultiSelectMode,
    setSelectedMsgIds,
    flatListRef,
    onEndReachedCalledRef,
    viewabilityConfigRef,
    onViewableItemsChanged,
    trimSelectionToVisibleRange,
    showPanel,
    showEmojiPanel,
    dismissPanels,
    setShowPanel,
    setShowEmojiPanel,
    setLongPressMsg,
    setMenuPosition,
    canStartMeeting,
    meetings,
    effectiveRoomId,
    incomingGroupCallData,
    handleJoinFromBanner,
    handleDismissGroupCallBanner,
    isRecording,
    recordDurationSec,
    previewUrl,
    setPreviewUrl,
    typingUsername,
    uploadProgress,
    currentRcUserId,
    isOnline,
    avatarMapRef,
    quotedMsg,
    setQuotedMsg,
    input,
    setInput,
    voiceMode,
    handleVoiceToggle,
    handleVoicePressIn,
    handleVoicePressOut,
    handleEmojiToggle,
    handleSend,
    handlePlusPress,
    inputRef,
    actionItems,
    showCallTypeSheet,
    setShowCallTypeSheet,
    handleOpenGroupCallInvite,
    handleStartCall,
    callStarting,
    onEmojiPress,
    longPressMsg,
    menuPosition,
    menuRenderedHeight,
    setMenuRenderedHeight,
    voiceTranscriptionMap,
    handleCopy,
    handleForward,
    handleDelete,
    handleQuote,
    handleMultiSelect,
    handleRecall,
    handleVoiceToText,
    handleCancelVoiceToText,
    closeMenu,
    editMsg,
    editText,
    setEditMsg,
    setEditText,
    handleEditConfirm,
    sending,
    endedCallIds,
    getRcFileUrl,
    getRcImageSource,
    handleReEdit,
    handleJoinGroupCall,
    handleMsgLongPress,
    handleToggleSelect,
    playingUrl,
    voiceDurationMap,
    voicePlayFrame,
    readReceiptMap,
    msgMeasureRef,
    nameMapRef,
    playAudio,
    stopAudio,
    fileSourceSheetVisible,
    closeFileSourceSheet,
    handleLocalFile,
    handleOpenCloudFilePicker,
    androidFilePickerVisible,
    closeAndroidFilePicker,
    handleAndroidFileSelected,
  } = props;

  const { width: winW, height: winH } = useWindowDimensions();
  const hasText = input.trim().length > 0;
  const [cloudPreviewFile, setCloudPreviewFile] = React.useState<CloudFileVO | null>(null);
  const handleCloudFilePreview = React.useCallback((file: CloudFileVO) => {
    setCloudPreviewFile(file);
  }, []);

  const renderMessage = React.useCallback(
    ({ item, index }: { item: RcMessage; index: number }) => (
      <MessageBubble
        item={item}
        index={index}
        messages={messages}
        type={type}
        headerName={headerName}
        effectiveRoomId={effectiveRoomId}
        groupMemberNames={groupMemberNames}
        endedCallIds={endedCallIds}
        avatarMapRef={avatarMapRef}
        nameMapRef={nameMapRef}
        currentRcUserId={currentRcUserId}
        multiSelectMode={multiSelectMode}
        selectedMsgIds={selectedMsgIds}
        playingUrl={playingUrl}
        voiceTranscriptionMap={voiceTranscriptionMap}
        voiceDurationMap={voiceDurationMap}
        voicePlayFrame={voicePlayFrame}
        readReceiptMap={readReceiptMap}
        msgMeasureRef={msgMeasureRef}
        t={t}
        router={router}
        getRcFileUrl={getRcFileUrl}
        getRcImageSource={getRcImageSource}
        onReEdit={handleReEdit}
        onJoinGroupCall={handleJoinGroupCall}
        onLongPress={handleMsgLongPress}
        onToggleSelect={handleToggleSelect}
        setPreviewUrl={setPreviewUrl}
        playAudio={playAudio}
        stopAudio={stopAudio}
        onCloudFilePreview={handleCloudFilePreview}
      />
    ),
    [
      messages,
      type,
      headerName,
      groupMemberNames,
      effectiveRoomId,
      endedCallIds,
      currentRcUserId,
      multiSelectMode,
      selectedMsgIds,
      playingUrl,
      voiceTranscriptionMap,
      voiceDurationMap,
      voicePlayFrame,
      readReceiptMap,
      t,
      getRcFileUrl,
      getRcImageSource,
      handleReEdit,
      handleJoinGroupCall,
      handleMsgLongPress,
      handleToggleSelect,
      setPreviewUrl,
      playAudio,
      handleCloudFilePreview,
    ]
  );

  const handleScrollBeginDrag = React.useCallback(() => {
    onEndReachedCalledRef.current = false;
    Keyboard.dismiss();
    setShowPanel(false);
    setShowEmojiPanel(false);
    setLongPressMsg(null);
    setMenuPosition(null);
  }, [onEndReachedCalledRef, setShowPanel, setShowEmojiPanel, setLongPressMsg, setMenuPosition]);

  return (
    <View style={s.page}>
      <View style={{ height: insets.top, backgroundColor: '#fff' }} />
      <ImRoomHeader
        roomId={roomId}
        type={type}
        headerName={headerName}
        groupMemberNames={groupMemberNames}
        otherUserId={otherUserId}
        onBack={() => router.back()}
        router={router}
        t={t}
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top + 44 : 0}
      >
        {!loading && canStartMeeting && meetings.length > 0 && (
          <ImRoomMeetingBlock
            meetings={meetings}
            effectiveRoomId={effectiveRoomId}
            router={router}
            t={t}
          />
        )}

        {incomingGroupCallData && (
          <GroupCallBanner
            callId={incomingGroupCallData.callId}
            mode={incomingGroupCallData.mode}
            callerName={incomingGroupCallData.callerName}
            onJoin={handleJoinFromBanner}
            onDismiss={handleDismissGroupCallBanner}
            t={t}
          />
        )}

        {loading && messages.length === 0 ? (
          <ImRoomSkeleton />
        ) : (
          <ImRoomMessageList
            messages={messages}
            renderMessage={renderMessage}
            loadMoreHistory={loadMoreHistory}
            loadingMore={loadingMore}
            loadFailed={loadFailed}
            loadHistory={loadHistory}
            multiSelectMode={multiSelectMode}
            selectedMsgIds={selectedMsgIds}
            handleSelectToHere={handleSelectToHere}
            flatListRef={flatListRef}
            onEndReachedCalledRef={onEndReachedCalledRef}
            viewabilityConfigRef={viewabilityConfigRef}
            onViewableItemsChanged={onViewableItemsChanged}
            trimSelectionToVisibleRange={trimSelectionToVisibleRange}
            showPanel={showPanel}
            showEmojiPanel={showEmojiPanel}
            dismissPanels={dismissPanels}
            onScrollBeginDrag={handleScrollBeginDrag}
            t={t}
          />
        )}

        {isRecording && (
          <ImRoomRecordOverlay recordDurationSec={recordDurationSec} t={t} />
        )}

        {!!previewUrl && (
          <ImRoomImagePreview
            previewUrl={previewUrl}
            onClose={() => setPreviewUrl(null)}
            t={t}
          />
        )}

        {typingUsername && (
          <ImRoomTypingIndicator typingUsername={typingUsername} t={t} />
        )}

        {uploadProgress > 0 && uploadProgress < 100 && (
          <ImRoomUploadProgress progress={uploadProgress} />
        )}

        {multiSelectMode && (
          <ImRoomMultiSelectBar
            selectedCount={selectedMsgIds.size}
            selectedMsgIds={selectedMsgIds}
            messages={messages}
            roomId={roomId}
            currentRcUserId={currentRcUserId}
            isOnline={isOnline}
            avatarMapRef={avatarMapRef}
            paddingBottom={Math.max(insets.bottom, 12)}
            t={t}
            onCancel={() => setMultiSelectMode(false)}
            onDeleteComplete={async (deletedIds) => {
              setMessages((p) => p.filter((m) => !deletedIds.includes(m._id)));
              setMultiSelectMode(false);
              setSelectedMsgIds(new Set());
              const rt = type || 'd';
              const memCache = getRoomMessagesMemory(roomId, rt);
              if (memCache) {
                const filtered = memCache.filter((m) => !deletedIds.includes(m._id));
                setRoomMessagesMemory(roomId, rt, filtered);
              }
              try {
                await clearRecentSent(roomId);
                DeviceEventEmitter.emit('ImRecentSentChanged', { rid: roomId });
                markConversationNeedsListResort(roomId, rt);
                DeviceEventEmitter.emit('ImMessageDeleted', { rid: roomId, roomType: rt });
              } catch {
                // ignore
              }
            }}
            onForwardComplete={() => {
              setMultiSelectMode(false);
              setSelectedMsgIds(new Set());
              router.push('/im/forward');
            }}
          />
        )}

        {quotedMsg && !multiSelectMode && (
          <ImRoomQuotedBar
            quotedMsg={quotedMsg}
            onClose={() => setQuotedMsg(null)}
            t={t}
          />
        )}

        {!multiSelectMode && (
          <ImRoomInputSection
            insets={insets}
            input={input}
            setInput={setInput}
            voiceMode={voiceMode}
            isRecording={isRecording}
            sending={sending}
            hasText={hasText}
            showPanel={showPanel}
            showEmojiPanel={showEmojiPanel}
            showCallTypeSheet={showCallTypeSheet}
            actionItems={actionItems}
            longPressMsg={longPressMsg}
            menuPosition={menuPosition}
            menuRenderedHeight={menuRenderedHeight}
            editMsg={editMsg}
            editText={editText}
            winW={winW}
            winH={winH}
            inputRef={inputRef}
            t={t}
            onVoiceToggle={handleVoiceToggle}
            onVoicePressIn={handleVoicePressIn}
            onVoicePressOut={handleVoicePressOut}
            onEmojiToggle={handleEmojiToggle}
            onSend={handleSend}
            onPlusPress={handlePlusPress}
            setShowPanel={setShowPanel}
            setShowEmojiPanel={setShowEmojiPanel}
            setShowCallTypeSheet={setShowCallTypeSheet}
            onEmojiPress={onEmojiPress}
            onVideoCall={() => handleStartCall('video')}
            onVoiceCall={() => handleStartCall('audio')}
            callStarting={callStarting}
            currentRcUserId={currentRcUserId}
            voiceTranscriptionMap={voiceTranscriptionMap}
            onCopy={handleCopy}
            onForward={handleForward}
            onDelete={handleDelete}
            onQuote={handleQuote}
            onMultiSelect={handleMultiSelect}
            onRecall={handleRecall}
            onVoiceToText={handleVoiceToText}
            onCancelVoiceToText={handleCancelVoiceToText}
            closeMenu={closeMenu}
            setMenuRenderedHeight={setMenuRenderedHeight}
            setEditMsg={setEditMsg}
            setEditText={setEditText}
            handleEditConfirm={handleEditConfirm}
          />
        )}
      </KeyboardAvoidingView>

      <FileSourceSheet
        visible={fileSourceSheetVisible}
        onClose={closeFileSourceSheet}
        onLocalFile={handleLocalFile}
        onCloudFile={handleOpenCloudFilePicker}
        bottomInset={insets.bottom}
      />

      {Platform.OS === 'android' && (
        <AndroidFilePicker
          visible={androidFilePickerVisible}
          onClose={closeAndroidFilePicker}
          onSelect={handleAndroidFileSelected}
          t={t}
          bottomInset={insets.bottom}
        />
      )}

      <FilePreviewModal
        visible={!!cloudPreviewFile}
        file={cloudPreviewFile}
        onClose={() => setCloudPreviewFile(null)}
      />
    </View>
  );
}
