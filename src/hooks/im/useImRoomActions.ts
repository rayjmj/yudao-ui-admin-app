/**
 * IM 聊天室操作面板 Handlers（图片、相机、文件、通话/会议/审批入口）
 */
import { useCallback, useMemo, useState } from 'react';
import { Alert, Platform } from 'react-native';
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
  router: { push: (path: any) => void };
  roomId: string | undefined;
}

export interface UseImRoomActionsResult {
  actionItems: { icon: string; label: string; onPress: () => void }[];
  handlePickImage: () => Promise<void>;
  handleCamera: () => Promise<void>;
  handlePickFile: () => Promise<void>;
  fileSourceSheetVisible: boolean;
  closeFileSourceSheet: () => void;
  handleLocalFile: () => void;
  handleOpenCloudFilePicker: () => void;
  androidFilePickerVisible: boolean;
  closeAndroidFilePicker: () => void;
  handleAndroidFileSelected: (file: { uri: string; name: string; mimeType: string }) => void;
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
  router,
  roomId,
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

  const [fileSourceSheetVisible, setFileSourceSheetVisible] = useState(false);
  const closeFileSourceSheet = useCallback(() => setFileSourceSheetVisible(false), []);

  // Android 自定义文件选择器状态
  const [androidFilePickerVisible, setAndroidFilePickerVisible] = useState(false);
  const closeAndroidFilePicker = useCallback(() => setAndroidFilePickerVisible(false), []);

  // 点击"文件"按钮：不关闭加号面板，弹出文件来源选择弹窗叠加在面板上方
  const handlePickFile = useCallback(async () => {
    setFileSourceSheetVisible(true);
  }, []);

  // 选择本地文件：Android 显示自定义文件选择器，iOS/鸿蒙 使用系统 DocumentPicker
  const pickFileViaDocumentPicker = useCallback(async () => {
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
  }, [ensureRoomId, setSending, setUploadProgress, appendUploaded, onUploadProgress, t]);

  const handleLocalFile = useCallback(() => {
    setFileSourceSheetVisible(false);
    setShowPanel(false);
    if (Platform.OS === 'android') {
      // Android：显示自定义底部弹窗文件选择器
      setAndroidFilePickerVisible(true);
      return;
    }
    if (Platform.OS === 'ios') {
      // iOS：等 ActionSheet 动画完成后再打开系统 DocumentPicker，避免冲突
      setTimeout(() => pickFileViaDocumentPicker(), 300);
      return;
    }
    // 鸿蒙等其他平台：直接使用系统 DocumentPicker（无 iOS ActionSheet 动画冲突）
    pickFileViaDocumentPicker();
  }, [
    setShowPanel,
    pickFileViaDocumentPicker,
  ]);

  // Android 自定义文件选择器选中文件后的处理
  const handleAndroidFileSelected = useCallback(async (file: { uri: string; name: string; mimeType: string }) => {
    setAndroidFilePickerVisible(false);
    const rid = await ensureRoomId();
    if (!rid) {
      Alert.alert(t('common.tip'), t('im.imNotReadySendFirst'));
      return;
    }
    setSending(true);
    setUploadProgress(0);
    try {
      const msg = await uploadFile(
        rid,
        file.uri,
        file.name || 'file',
        file.mimeType || 'application/octet-stream',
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
    setSending,
    setUploadProgress,
    appendUploaded,
    onUploadProgress,
    t,
  ]);

  // 选择云盘文件：关闭弹窗+面板，跳转云盘选择页
  const handleOpenCloudFilePicker = useCallback(() => {
    setFileSourceSheetVisible(false);
    setShowPanel(false);
    if (!roomId) {
      Alert.alert(t('common.tip'), t('im.imNotReadySendFirst'));
      return;
    }
    router.push({ pathname: '/im/cloud-file-picker', params: { roomId } });
  }, [setShowPanel, roomId, router, t]);

  const handleOpenApprovalPicker = useCallback(() => {
    setShowPanel(false);
    if (!roomId) {
      Alert.alert(t('common.tip'), t('im.imNotReadySendFirst'));
      return;
    }
    router.push({ pathname: '/im/approval-picker', params: { roomId } });
  }, [setShowPanel, roomId, router, t]);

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
      { icon: 'document-text-outline', label: t('im.approval'), onPress: handleOpenApprovalPicker },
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
      handleOpenApprovalPicker,
    ]
  );

  return {
    actionItems,
    handlePickImage,
    handleCamera,
    handlePickFile,
    fileSourceSheetVisible,
    closeFileSourceSheet,
    handleLocalFile,
    handleOpenCloudFilePicker,
    androidFilePickerVisible,
    closeAndroidFilePicker,
    handleAndroidFileSelected,
  };
}
