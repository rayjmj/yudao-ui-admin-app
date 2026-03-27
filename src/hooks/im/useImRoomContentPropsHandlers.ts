/**
 * IM 聊天室 UI 交互 handlers（语音切换、面板、表情等）
 */
import { useCallback } from 'react';
import { Alert, Keyboard } from 'react-native';
import { requestRecordingPermissionsAsync } from 'expo-audio';

export interface UseImRoomContentPropsHandlersParams {
  voiceMode: boolean;
  showPanel: boolean;
  setVoiceMode: (v: boolean) => void;
  setShowPanel: (v: boolean) => void;
  setShowEmojiPanel: React.Dispatch<React.SetStateAction<boolean>>;
  setInput: React.Dispatch<React.SetStateAction<string>>;
  inputRef: React.RefObject<{ focus: () => void } | null>;
  setIncomingGroupCallData: (v: unknown) => void;
  t: (key: string, opts?: Record<string, string>) => string;
}

export function useImRoomContentPropsHandlers({
  voiceMode,
  showPanel,
  setVoiceMode,
  setShowPanel,
  setShowEmojiPanel,
  setInput,
  inputRef,
  setIncomingGroupCallData,
  t,
}: UseImRoomContentPropsHandlersParams) {
  const handleVoiceToggle = useCallback(async () => {
    if (voiceMode) {
      setVoiceMode(false);
      setTimeout(() => inputRef.current?.focus(), 100);
      return;
    }
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(t('common.tip'), t('im.micPermissionForRecord'));
      return;
    }
    Keyboard.dismiss();
    setShowPanel(false);
    setVoiceMode(true);
  }, [voiceMode, setVoiceMode, setShowPanel, t, inputRef]);

  const handlePlusPress = useCallback(() => {
    if (showPanel) setShowPanel(false);
    else {
      Keyboard.dismiss();
      setShowEmojiPanel(false);
      setShowPanel(true);
    }
  }, [showPanel, setShowPanel, setShowEmojiPanel]);

  const handleEmojiToggle = useCallback(() => {
    setShowEmojiPanel((prev) => {
      if (prev) return false;
      Keyboard.dismiss();
      setShowPanel(false);
      return true;
    });
  }, [setShowPanel, setShowEmojiPanel]);

  const dismissPanels = useCallback(() => {
    Keyboard.dismiss();
    setShowPanel(false);
    setShowEmojiPanel(false);
  }, [setShowPanel, setShowEmojiPanel]);

  const onEmojiPress = useCallback(
    (emoji: string) => {
      setInput((prev) => {
        const next = prev + emoji;
        return next.length > 2000 ? prev : next;
      });
    },
    [setInput]
  );

  const handleDismissGroupCallBanner = useCallback(
    () => setIncomingGroupCallData(null),
    [setIncomingGroupCallData]
  );

  return {
    handleVoiceToggle,
    handlePlusPress,
    handleEmojiToggle,
    dismissPanels,
    onEmojiPress,
    handleDismissGroupCallBanner,
  };
}
