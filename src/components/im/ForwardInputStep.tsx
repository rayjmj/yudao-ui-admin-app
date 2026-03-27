/**
 * 转发页：消息输入步骤 — 输入框、表情、发送
 */
import React, { useCallback } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Alert,
  Keyboard,
  Image,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  useAudioRecorder,
  useAudioRecorderState,
  RecordingPresets,
  setAudioModeAsync,
  requestRecordingPermissionsAsync,
} from 'expo-audio';
import type { TextInput } from 'react-native';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { IconIon } from '@/src/platform/IconIon';
import { Theme } from '@/constants/theme';
import { recognizeSpeech } from '@/src/services/speech';
import { forwardStyles as s } from './ForwardStyles';
import { ForwardDetailSheet } from './ForwardDetailSheet';
import { EMOJI_LIST } from '@/src/features/im/forwardConstants';
import { deleteLastChar } from '@/src/features/im/forwardUtils';
import type { SystemUserVO } from '@/src/services/systemUser';
import type { ForwardPayload } from '@/src/utils/imForwardPayload';

export interface ForwardInputStepProps {
  payload: ForwardPayload | null;
  users: SystemUserVO[];
  selected: Set<number>;
  extraText: string;
  setExtraText: (v: string | ((prev: string) => string)) => void;
  sending: boolean;
  onSend: () => void;
  onStepBack: () => void;
  sendBtnWidth: number;
  unknownLabel: string;
  extraInputRef: React.RefObject<TextInput | null>;
}

export function ForwardInputStep({
  payload,
  users,
  selected,
  extraText,
  setExtraText,
  sending,
  onSend,
  onStepBack,
  sendBtnWidth,
  unknownLabel,
  extraInputRef,
}: ForwardInputStepProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [showEmojiPanel, setShowEmojiPanel] = React.useState(false);
  const [showDetailInSheet, setShowDetailInSheet] = React.useState(false);
  const [isSpeechRecognizing, setIsSpeechRecognizing] = React.useState(false);
  const isRecordingRef = React.useRef(false);

  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(audioRecorder, 500);

  const msgCount = payload?.messages.length ?? 0;

  const onEmojiPress = useCallback((emoji: string) => {
    setExtraText((prev) => prev + emoji);
  }, [setExtraText]);

  const handleEmojiToggle = useCallback(() => {
    Keyboard.dismiss();
    setShowEmojiPanel((prev) => !prev);
  }, []);

  const handleVoicePressIn = useCallback(async () => {
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(t('common.tip'), t('im.micPermission'));
        return;
      }
      isRecordingRef.current = true;
      setIsSpeechRecognizing(true);
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      if (!isRecordingRef.current) return;
      await audioRecorder.prepareToRecordAsync();
      if (!isRecordingRef.current) return;
      audioRecorder.record();
    } catch {
      isRecordingRef.current = false;
      setIsSpeechRecognizing(false);
    }
  }, [audioRecorder, t]);

  const handleVoicePressOut = useCallback(async () => {
    if (!isRecordingRef.current) return;
    isRecordingRef.current = false;
    setIsSpeechRecognizing(false);
    try {
      const stopped = (await audioRecorder.stop()) as { uri?: string | null; durationMillis?: number } | undefined;
      const recAny = audioRecorder as { uri?: string | null; _getState?: () => { _durationMs?: number } };
      const uri = stopped?.uri ?? recAny.uri ?? null;
      const durMs =
        (typeof stopped?.durationMillis === 'number' ? stopped.durationMillis : undefined) ??
        recAny._getState?.()?._durationMs ??
        recorderState.durationMillis ??
        0;
      const dur = Math.max(0, Math.round(durMs / 1000));
      if (!uri || dur < 1) {
        if (uri && dur < 1) {
          Alert.alert(t('common.tip'), t('im.recordTooShort'));
        }
        return;
      }
      setIsSpeechRecognizing(true);
      const text = await recognizeSpeech(uri, 'audio/mp4', `voice_${Date.now()}.m4a`);
      if (text.trim()) {
        setExtraText((prev) => prev + text);
      } else {
        Alert.alert(t('common.tip'), t('im.noSpeechContent'));
      }
    } catch (e) {
      Alert.alert(t('common.tip'), e instanceof Error ? e.message : t('im.speechFailed'));
    } finally {
      setIsSpeechRecognizing(false);
    }
  }, [audioRecorder, recorderState.durationMillis, t, setExtraText]);

  if (showDetailInSheet) {
    return (
      <View style={[s.confirmSheet, { paddingBottom: insets.bottom + 16 }]}>
        <View style={s.confirmSheetHandle} />
        <ForwardDetailSheet payload={payload} onBack={() => setShowDetailInSheet(false)} />
      </View>
    );
  }

  return (
    <View style={[s.confirmSheet, { paddingBottom: insets.bottom + 16 }]}>
      <View style={s.confirmSheetHandle} />
      <Text style={s.confirmSheetTitle}>{t('im.sendTo')}</Text>

      <Pressable style={s.recipientRow} onPress={onStepBack}>
        {selected.size === 1 ? (
          (() => {
            const u = users.find((x) => selected.has(x.id));
            const name = u?.nickname || u?.username || unknownLabel;
            return (
              <>
                {u?.avatar ? (
                  <Image source={{ uri: u.avatar }} style={s.recipientAvatar} />
                ) : (
                  <View style={[s.recipientAvatar, s.recipientAvatarPlaceholder]}>
                    <Text style={s.recipientAvatarText}>{name[0]}</Text>
                  </View>
                )}
                <Text style={s.recipientName} numberOfLines={1}>{name}</Text>
                <IconIon name="chevron-forward" size={18} color="#999" />
              </>
            );
          })()
        ) : (
          <>
            <View style={s.recipientMultiAvatars}>
              {Array.from(selected)
                .slice(0, 3)
                .map((id, idx) => {
                  const u = users.find((x) => x.id === id);
                  const name = u?.nickname || u?.username || '?';
                  const overlapStyle = idx > 0 ? { marginLeft: -10 } : {};
                  return u?.avatar ? (
                    <Image key={id} source={{ uri: u.avatar }} style={[s.recipientMultiAvatarImg, overlapStyle]} />
                  ) : (
                    <View key={id} style={[s.recipientMultiAvatar, { backgroundColor: Theme.primary }, overlapStyle]}>
                      <Text style={s.recipientMultiAvatarText}>{name[0]}</Text>
                    </View>
                  );
                })}
            </View>
            <Text style={s.recipientName}>{t('im.selectedCount', { n: selected.size })}</Text>
            <IconIon name="chevron-forward" size={18} color="#999" />
          </>
        )}
      </Pressable>

      <View style={s.forwardSummaryRow}>
        <Text style={s.forwardSummaryText}>{t('im.forwardCount', { n: msgCount })}</Text>
        <Pressable onPress={() => setShowDetailInSheet(true)} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Text style={s.detailLink}>{t('im.detail')}</Text>
        </Pressable>
      </View>

      <View style={s.sendMessageRow}>
        {showEmojiPanel && (
          <Pressable style={s.collapseEmojiBtn} onPress={() => setShowEmojiPanel(false)}>
            <IconIon name="chevron-down" size={22} color="#666" />
          </Pressable>
        )}
        <SafeTextInput
          ref={extraInputRef as React.RefObject<TextInput>}
          style={s.sendMessageInput}
          placeholder={t('im.sendMessagePlaceholder')}
          placeholderTextColor={Theme.textPlaceholder}
          value={extraText}
          onChangeText={setExtraText}
          editable={!sending}
          onFocus={() => setShowEmojiPanel(false)}
        />
        <Pressable style={s.inputIconBtn} onPressIn={handleVoicePressIn} onPressOut={handleVoicePressOut}>
          <IconIon
            name={isSpeechRecognizing ? 'mic' : 'mic-outline'}
            size={22}
            color={isSpeechRecognizing ? '#409EFF' : '#666'}
          />
        </Pressable>
        <Pressable style={s.inputIconBtn} onPress={handleEmojiToggle}>
          <IconIon name="happy-outline" size={22} color={showEmojiPanel ? '#409EFF' : '#666'} />
        </Pressable>
      </View>

      {showEmojiPanel && (
        <View style={s.emojiPanel}>
          <ScrollView
            style={s.emojiScroll}
            contentContainerStyle={s.emojiGrid}
            showsVerticalScrollIndicator={true}
            nestedScrollEnabled
          >
            {EMOJI_LIST.map((emoji, index) => (
              <Pressable key={`${emoji}-${index}`} style={s.emojiItem} onPress={() => onEmojiPress(emoji)}>
                <Text style={s.emojiChar}>{emoji}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}

      <View style={s.confirmActions}>
        <View style={s.confirmActionsSpacer} />
        <Pressable
          style={[s.deleteBtn, sending && s.deleteBtnDisabled]}
          onPress={() => setExtraText((prev) => deleteLastChar(prev))}
          disabled={sending}
        >
          <IconIon name="close" size={20} color="#fff" />
        </Pressable>
        <Pressable
          style={[s.sendBtnWechat, { width: sendBtnWidth }, sending && s.sendBtnDisabled]}
          onPress={onSend}
          disabled={sending}
        >
          {sending ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={s.sendBtnText}>{t('im.send')}</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}
