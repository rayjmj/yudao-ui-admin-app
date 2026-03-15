/**
 * IM 聊天室操作面板 Handlers（图片、相机、文件、通话/会议入口）
 */
import { useCallback, useMemo } from 'react';
import { Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { uploadFile } from '@/src/services/im/rocketChat';
import type { RcMessage } from '@/src/services/im/rocketChat';

export interface UseImRoomActionsParams {
  ensureRoomId: () => Promise<string | null>;
  setShowPanel: (v: boolean) => void;
  setSending: (v: boolean) => void;
  setUploadProgress: (v: number) => void;
  appendUploaded: (msg: RcMessage | null, rid?: string) => void;
  onUploadProgress: (loaded: number, total: number) => void;
  t: (key: string) => string;
  canStartCall: boolean;
  canStartGroupCall: boolean;
  canStartMeeting: boolean;
  handleOpenCallTypeSheet: () => void;
  handleOpenGroupCallInvite: (mode: 'audio' | 'video') => void;
  handleStartMeeting: () => void;
}

export interface UseImRoomActionsResult {
  actionItems: { icon: string; label: string; onPress: () => void }[];
  handlePickImage: () => Promise<void>;
  handleCamera: () => Promise<void>;
  handlePickFile: () => Promise<void>;
}

export function useImRoomActions({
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
}: UseImRoomActionsParams): UseImRoomActionsResult {
  const handlePickImage = useCallback(async () => {
    setShowPanel(false);
    const rid = await ensureRoomId();
    if (!rid) {
      Alert.alert(t('common.tip'), t('im.imNotReadySendFirst'));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const a = result.assets[0];
    setSending(true);
    setUploadProgress(0);
    try {
      const msg = await uploadFile(
        rid,
        a.uri,
        a.fileName || 'image.jpg',
        (a as { mimeType?: string }).mimeType || 'image/jpeg',
        undefined,
        onUploadProgress
      );
      appendUploaded(msg, rid);
    } catch {
      Alert.alert(t('common.tip'), t('im.imageUploadFailed'));
    } finally {
      setSending(false);
      setUploadProgress(0);
    }
  }, [
    ensureRoomId,
    setShowPanel,
    setSending,
    setUploadProgress,
    appendUploaded,
    onUploadProgress,
    t,
  ]);

  const handleCamera = useCallback(async () => {
    setShowPanel(false);
    const rid = await ensureRoomId();
    if (!rid) {
      Alert.alert(t('common.tip'), t('im.imNotReadySendFirst'));
      return;
    }
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(t('common.tip'), t('im.cameraPermission'));
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.8 });
    if (result.canceled || !result.assets?.[0]) return;
    const a = result.assets[0];
    setSending(true);
    setUploadProgress(0);
    try {
      const msg = await uploadFile(
        rid,
        a.uri,
        a.fileName || `photo_${Date.now()}.jpg`,
        (a as { mimeType?: string }).mimeType || 'image/jpeg',
        undefined,
        onUploadProgress
      );
      appendUploaded(msg, rid);
    } catch {
      Alert.alert(t('common.tip'), t('im.captureFailed'));
    } finally {
      setSending(false);
      setUploadProgress(0);
    }
  }, [
    ensureRoomId,
    setShowPanel,
    setSending,
    setUploadProgress,
    appendUploaded,
    onUploadProgress,
    t,
  ]);

  const handlePickFile = useCallback(async () => {
    setShowPanel(false);
    const rid = await ensureRoomId();
    if (!rid) {
      Alert.alert(t('common.tip'), t('im.imNotReadySendFirst'));
      return;
    }
    try {
      const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
      if (result.canceled || !result.assets?.[0]) return;
      const a = result.assets[0];
      setSending(true);
      setUploadProgress(0);
      const msg = await uploadFile(
        rid,
        a.uri,
        a.name || 'file',
        a.mimeType || 'application/octet-stream',
        undefined,
        onUploadProgress
      );
      appendUploaded(msg, rid);
    } catch {
      Alert.alert(t('common.tip'), t('im.fileUploadFailed'));
    } finally {
      setSending(false);
      setUploadProgress(0);
    }
  }, [
    ensureRoomId,
    setShowPanel,
    setSending,
    setUploadProgress,
    appendUploaded,
    onUploadProgress,
    t,
  ]);

  const actionItems = useMemo(
    (): { icon: string; label: string; onPress: () => void }[] => [
      { icon: 'image-outline', label: t('im.photo'), onPress: handlePickImage },
      { icon: 'camera-outline', label: t('im.camera'), onPress: handleCamera },
      { icon: 'folder-outline', label: t('im.file'), onPress: handlePickFile },
      ...(canStartCall
        ? [{ icon: 'videocam-outline' as const, label: t('im.videoCall'), onPress: handleOpenCallTypeSheet }]
        : []),
      ...(canStartGroupCall
        ? [{ icon: 'call-outline' as const, label: t('im.groupCall'), onPress: () => handleOpenGroupCallInvite('audio') }]
        : []),
      ...(canStartMeeting
        ? [{ icon: 'calendar-outline' as const, label: t('im.startMeeting'), onPress: handleStartMeeting }]
        : []),
    ],
    [
      t,
      handlePickImage,
      handleCamera,
      handlePickFile,
      canStartCall,
      canStartGroupCall,
      canStartMeeting,
      handleOpenCallTypeSheet,
      handleStartMeeting,
    ]
  );

  return {
    actionItems,
    handlePickImage,
    handleCamera,
    handlePickFile,
  };
}
