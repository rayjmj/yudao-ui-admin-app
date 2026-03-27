import React from 'react';
import {
  View,
  Text,
  Modal,
  Pressable,
  FlatList,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
} from 'react-native';
import { IconIon } from '@/src/platform/IconIon';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { MeetingStyles } from './MeetingStyles';
import { EMOJI_LIST } from '@/src/features/meeting/roomConstants';
import type { MeetingChatMessageResp } from '@/src/services/meeting/online';

interface MeetingChatModalProps {
  visible: boolean;
  onClose: () => void;
  chatMessages: MeetingChatMessageResp[];
  chatInput: string;
  setChatInput: (v: string) => void;
  chatSending: boolean;
  uploadProgress: number;
  showEmojiPanel: boolean;
  setShowEmojiPanel: (v: boolean) => void;
  chatFileSaving: string | null;
  insets: { top: number; bottom: number };
  sendChat: () => void;
  onEmojiPress: (emoji: string) => void;
  handlePickImage: (t: (k: string) => string) => Promise<null | void>;
  handlePickFile: (t: (k: string) => string) => Promise<null | void>;
  handleSaveToMyCloud: (url: string, fileName: string) => Promise<void>;
  chatListRef: React.RefObject<FlatList | null>;
  t: (key: string) => string;
}

export function MeetingChatModal({
  visible,
  onClose,
  chatMessages,
  chatInput,
  setChatInput,
  chatSending,
  uploadProgress,
  showEmojiPanel,
  setShowEmojiPanel,
  chatFileSaving,
  insets,
  sendChat,
  onEmojiPress,
  handlePickImage,
  handlePickFile,
  handleSaveToMyCloud,
  chatListRef,
  t,
}: MeetingChatModalProps) {
  const onPickImage = () => {
    handlePickImage(t).catch(() => {
      // Handle error - Alert.alert will be shown by caller
    });
  };
  const onPickFile = () => {
    handlePickFile(t).catch(() => {});
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={MeetingStyles.chatModalOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        <Pressable style={MeetingStyles.chatModalBackdrop} onPress={onClose} />
        <View style={[MeetingStyles.chatModalPanel, { paddingBottom: insets.bottom + 16 }]}>
          <View style={MeetingStyles.chatModalHeader}>
            <Text style={MeetingStyles.chatModalTitle}>{t('im.meetingChat')}</Text>
            <Pressable onPress={onClose} hitSlop={12}>
              <IconIon name="close" size={24} color="#fff" />
            </Pressable>
          </View>
          <FlatList
            ref={chatListRef as React.RefObject<FlatList>}
            data={chatMessages}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={MeetingStyles.chatListContent}
            onContentSizeChange={() =>
              chatListRef.current?.scrollToEnd({ animated: true })
            }
            ListEmptyComponent={
              <View style={MeetingStyles.chatEmpty}>
                <IconIon name="chatbubbles-outline" size={48} color="#555" />
                <Text style={MeetingStyles.chatEmptyText}>{t('im.noMessages')}</Text>
              </View>
            }
            renderItem={({ item }) => (
              <View style={MeetingStyles.chatBubble}>
                <Text style={MeetingStyles.chatBubbleSender}>
                  {item.senderName || String(item.senderId)}
                </Text>
                {item.msgType === 'IMAGE' && item.attachmentUrl ? (
                  <>
                    <Image
                      source={{ uri: item.attachmentUrl }}
                      style={MeetingStyles.chatBubbleImage}
                      resizeMode="cover"
                    />
                    {item.content ? (
                      <Text style={MeetingStyles.chatBubbleContent}>{item.content}</Text>
                    ) : null}
                    <Pressable
                      style={MeetingStyles.chatSaveBtn}
                      onPress={() =>
                        handleSaveToMyCloud(item.attachmentUrl!, item.attachmentName || 'image.jpg')
                      }
                      disabled={!!chatFileSaving}
                    >
                      <IconIon name="cloud-upload-outline" size={16} color="#7dd3fc" />
                      <Text style={MeetingStyles.chatSaveBtnText}>
                        {chatFileSaving === (item.attachmentName || 'image.jpg')
                          ? t('common.loading')
                          : t('meeting.chat.saveToMyCloud')}
                      </Text>
                    </Pressable>
                  </>
                ) : item.msgType === 'FILE' && item.attachmentUrl ? (
                  <>
                    <Pressable
                      style={MeetingStyles.chatFileRow}
                      onPress={() =>
                        handleSaveToMyCloud(item.attachmentUrl!, item.attachmentName || 'file')
                      }
                      disabled={!!chatFileSaving}
                    >
                      <IconIon name="document-outline" size={24} color="#7dd3fc" />
                      <Text style={MeetingStyles.chatFileLabel} numberOfLines={1}>
                        {item.attachmentName || item.content || t('meeting.chat.file')}
                      </Text>
                      <Text style={MeetingStyles.chatSaveBtnText}>
                        {chatFileSaving === (item.attachmentName || 'file')
                          ? t('common.loading')
                          : t('meeting.chat.saveToMyCloud')}
                      </Text>
                    </Pressable>
                  </>
                ) : (
                  <Text style={MeetingStyles.chatBubbleContent}>{item.content}</Text>
                )}
              </View>
            )}
          />
          <View style={MeetingStyles.chatInputRow}>
            <TouchableOpacity
              style={MeetingStyles.chatEmojiBtn}
              onPress={onPickImage}
              activeOpacity={0.6}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              disabled={chatSending}
            >
              <IconIon name="image-outline" size={24} color="#888" />
            </TouchableOpacity>
            <TouchableOpacity
              style={MeetingStyles.chatEmojiBtn}
              onPress={onPickFile}
              activeOpacity={0.6}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              disabled={chatSending}
            >
              <IconIon name="document-outline" size={24} color="#888" />
            </TouchableOpacity>
            <TouchableOpacity
              style={MeetingStyles.chatEmojiBtn}
              onPress={() => setShowEmojiPanel(!showEmojiPanel)}
              activeOpacity={0.6}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <IconIon
                name="happy-outline"
                size={24}
                color={showEmojiPanel ? '#409EFF' : '#888'}
              />
            </TouchableOpacity>
            <SafeTextInput
              style={MeetingStyles.chatInput}
              placeholder={t('im.sendMessagePlaceholder')}
              placeholderTextColor="#888"
              value={chatInput}
              onChangeText={setChatInput}
              multiline
              maxLength={500}
              returnKeyType="send"
              onSubmitEditing={sendChat}
              onFocus={() => setShowEmojiPanel(false)}
            />
            <Pressable
              style={[
                MeetingStyles.chatSendBtn,
                (!chatInput.trim() || chatSending) && MeetingStyles.chatSendBtnDisabled,
              ]}
              onPress={sendChat}
              disabled={!chatInput.trim() || chatSending}
            >
              {chatSending ? (
                <View style={MeetingStyles.chatSendProgress}>
                  {uploadProgress > 0 && uploadProgress < 100 ? (
                    <Text style={MeetingStyles.chatSendProgressText}>{uploadProgress}%</Text>
                  ) : (
                    <ActivityIndicator size="small" color="#fff" />
                  )}
                </View>
              ) : (
                <IconIon name="send" size={20} color="#fff" />
              )}
            </Pressable>
          </View>
          {showEmojiPanel && (
            <View style={[MeetingStyles.chatEmojiPanel, { paddingBottom: Math.max(insets.bottom, 16) }]}>
              <ScrollView
                style={MeetingStyles.chatEmojiScroll}
                contentContainerStyle={MeetingStyles.chatEmojiGrid}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {EMOJI_LIST.map((emoji, index) => (
                  <TouchableOpacity
                    key={`${emoji}-${index}`}
                    style={MeetingStyles.chatEmojiItem}
                    onPress={() => onEmojiPress(emoji)}
                    activeOpacity={0.5}
                    hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                  >
                    <Text style={MeetingStyles.chatEmojiChar}>{emoji}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
