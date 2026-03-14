/**
 * 消息转发页 — 参考新建群聊风格：选择成员 → 完成 → 显示消息输入框 → 发送
 */
import React, { useCallback, useRef } from 'react';
import {
  View,
  Text,
  Pressable,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Modal,
  useWindowDimensions,
} from 'react-native';
import type { TextInput } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { Theme } from '@/constants/theme';
import { forwardStyles as s } from '@/src/components/im/ForwardStyles';
import { ForwardSelectStep } from '@/src/components/im/ForwardSelectStep';
import { ForwardInputStep } from '@/src/components/im/ForwardInputStep';
import { useForwardPayload } from '@/src/hooks/im/useForwardPayload';
import { useForwardSelect } from '@/src/hooks/im/useForwardSelect';
import { useForwardSend } from '@/src/hooks/im/useForwardSend';

export default function ForwardScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const contentWidth = windowWidth - 32;
  const sendBtnWidth = Math.max(50, Math.round((contentWidth - 44 - 12) / 6));
  const extraInputRef = useRef<TextInput>(null);

  const { payload, users, postMap, loading } = useForwardPayload();
  const { selected, setSelected, keyword, setKeyword, filtered, toggle } = useForwardSelect(users);
  const [step, setStep] = React.useState<'select' | 'input'>('select');
  const { extraText, setExtraText, sending, onSend } = useForwardSend(payload, selected);

  const onConfirmSelect = useCallback(() => {
    if (selected.size === 0) {
      Alert.alert(t('common.tip'), t('group.selectAtLeastOne'));
      return;
    }
    setStep('input');
  }, [selected, t]);

  const onStepBack = useCallback(() => setStep('select'), []);

  const unknownLabel = t('common.unknown');
  const showConfirmModal = step === 'input';

  if (payload === null && !loading) {
    return (
      <View style={s.centered}>
        <Text style={s.errorText}>{t('im.forwardNoPayload')}</Text>
        <Pressable onPress={() => router.back()} style={s.backLink}>
          <Text style={s.backLinkText}>{t('im.back')}</Text>
        </Pressable>
      </View>
    );
  }

  if (loading && users.length === 0) {
    return (
      <View style={s.centered}>
        <ActivityIndicator size="large" color={Theme.primaryBlue} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={s.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[s.header, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={() => router.back()} style={s.backBtn}>
          <Text style={s.backText}>{t('group.cancel')}</Text>
        </Pressable>
        <Text style={s.title}>{t('group.selectMembers')}</Text>
        <Pressable onPress={onConfirmSelect} style={s.confirmBtn} disabled={selected.size === 0}>
          <Text style={[s.confirmText, selected.size > 0 && s.confirmTextActive]}>
            {selected.size > 0 ? t('group.doneCount', { n: selected.size }) : t('group.done')}
          </Text>
        </Pressable>
      </View>

      <ForwardSelectStep
        filtered={filtered}
        selected={selected}
        keyword={keyword}
        onKeywordChange={setKeyword}
        onToggle={toggle}
        postMap={postMap}
        unknownLabel={unknownLabel}
      />

      <Modal
        visible={showConfirmModal}
        transparent
        animationType="slide"
        onRequestClose={onStepBack}
      >
        <View style={s.modalOverlay}>
          <Pressable style={s.modalBackdrop} onPress={onStepBack} />
          <KeyboardAvoidingView
            style={s.modalContentWrap}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <ForwardInputStep
              payload={payload}
              users={users}
              selected={selected}
              extraText={extraText}
              setExtraText={setExtraText}
              sending={sending}
              onSend={onSend}
              onStepBack={onStepBack}
              sendBtnWidth={sendBtnWidth}
              unknownLabel={unknownLabel}
              extraInputRef={extraInputRef}
            />
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}
