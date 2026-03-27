/**
 * IM 聊天室输入栏：语音切换、文本输入/按住说话、表情、发送/加号
 */
import React from 'react';
import { View, Text, Pressable, TouchableOpacity } from 'react-native';
import type { TextInput } from 'react-native';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { IconIon } from '@/src/platform/IconIon';
import { imRoomStyles as s } from '@/src/components/im/ImRoomStyles';

export interface ImRoomInputBarProps {
  input: string;
  setInput: (v: string | ((prev: string) => string)) => void;
  voiceMode: boolean;
  isRecording: boolean;
  sending: boolean;
  hasText: boolean;
  onVoiceToggle: () => void;
  onVoicePressIn: () => void;
  onVoicePressOut: () => void;
  onEmojiToggle: () => void;
  onSend: () => void;
  onPlusPress: () => void;
  showEmojiPanel: boolean;
  setShowPanel: (v: boolean) => void;
  setShowEmojiPanel: (v: boolean | ((prev: boolean) => boolean)) => void;
  inputRef: React.RefObject<TextInput | null>;
  t: (key: string) => string;
  /** Extra bottom padding to absorb safe-area inset seamlessly */
  extraPaddingBottom?: number;
}

export function ImRoomInputBar({
  input,
  setInput,
  voiceMode,
  isRecording,
  sending,
  hasText,
  onVoiceToggle,
  onVoicePressIn,
  onVoicePressOut,
  onEmojiToggle,
  onSend,
  onPlusPress,
  showEmojiPanel,
  setShowPanel,
  setShowEmojiPanel,
  inputRef,
  t,
  extraPaddingBottom = 0,
}: ImRoomInputBarProps) {
  return (
    <View style={[s.inputBar, extraPaddingBottom > 0 && { paddingBottom: 8 + extraPaddingBottom }]}>
      <Pressable style={s.inputIcon} onPress={onVoiceToggle}>
        <IconIon
          name={voiceMode ? 'keypad-outline' : 'mic-outline'}
          size={26}
          color="#333"
        />
      </Pressable>

      {voiceMode ? (
        <Pressable
          style={({ pressed }) => [s.holdToTalk, pressed && s.holdToTalkActive]}
          onPressIn={onVoicePressIn}
          onPressOut={onVoicePressOut}
        >
          <Text style={s.holdToTalkText}>
            {isRecording ? t('im.releaseToSend') : t('im.holdToTalk')}
          </Text>
        </Pressable>
      ) : (
        <SafeTextInput
          ref={inputRef as React.RefObject<TextInput>}
          style={s.textInput}
          placeholder={t('im.inputPlaceholder')}
          placeholderTextColor="#bbb"
          value={input}
          onChangeText={setInput}
          multiline
          maxLength={2000}
          editable={!sending}
          onFocus={() => {
            setShowPanel(false);
            setShowEmojiPanel(false);
          }}
        />
      )}

      <TouchableOpacity
        style={s.inputIcon}
        onPress={onEmojiToggle}
        activeOpacity={0.6}
        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
      >
        <IconIon
          name="happy-outline"
          size={26}
          color={showEmojiPanel ? '#1aad19' : '#333'}
        />
      </TouchableOpacity>

      {hasText && !voiceMode ? (
        <Pressable
          style={[s.sendBtn, sending && s.sendBtnDisabled]}
          onPress={onSend}
          disabled={sending}
        >
          <Text style={s.sendBtnText}>{t('im.send')}</Text>
        </Pressable>
      ) : (
        <Pressable style={s.inputIcon} onPress={onPlusPress}>
          <IconIon name="add-circle-outline" size={28} color="#333" />
        </Pressable>
      )}
    </View>
  );
}
