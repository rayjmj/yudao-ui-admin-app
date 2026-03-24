/**
 * 云盘文件选择器页面 — 从聊天加号菜单进入，选择云盘文件后发送卡片消息
 * 空间切换: 我的云盘 | 部门云盘 | 企业空间 + 文件夹导航 + 面包屑
 */
import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  Pressable,
  FlatList,
  ActivityIndicator,
  StyleSheet,
  Alert,
  DeviceEventEmitter,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { IconFA } from '@/src/platform/IconFA';
import { Theme } from '@/constants/theme';
import { SPACE_TYPE } from '@/src/services/cloud/constants';
import { formatFileSize } from '@/src/services/cloud/constants';
import { getCloudFolderContent } from '@/src/services/cloud/folder';
import { createCloudShare } from '@/src/services/cloud/share';
import { sendCustomMessage } from '@/src/services/im/rocketChat/messages';
import { getFileIcon } from '@/src/features/cloud/cloudUtils';
import type { CloudFolderVO, CloudFileVO } from '@/src/services/cloud/types';

type SpaceTab = { key: number; labelKey: string };

const SPACE_TABS: SpaceTab[] = [
  { key: SPACE_TYPE.PERSONAL, labelKey: 'cloud.spacePersonal' },
  { key: SPACE_TYPE.DEPARTMENT, labelKey: 'cloud.spaceDepartment' },
  { key: SPACE_TYPE.ENTERPRISE, labelKey: 'cloud.spaceEnterprise' },
];

type BreadcrumbItem = { id: number | null; name: string };

export default function CloudFilePickerScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const params = useAppLocalSearchParams<{ roomId: string }>();
  const roomId = params.roomId;

  const [spaceType, setSpaceType] = useState<number>(SPACE_TYPE.PERSONAL);
  const [folderId, setFolderId] = useState<number | null>(null);
  const [breadcrumb, setBreadcrumb] = useState<BreadcrumbItem[]>([{ id: null, name: '' }]);
  const [folders, setFolders] = useState<CloudFolderVO[]>([]);
  const [files, setFiles] = useState<CloudFileVO[]>([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const staleRef = useRef(0);

  const loadContent = useCallback(async (st: number, fid: number | null) => {
    const staleId = ++staleRef.current;
    setLoading(true);
    try {
      const data = await getCloudFolderContent(fid, { spaceType: st });
      if (staleRef.current !== staleId) return;
      setFolders(data.folders || []);
      setFiles(data.files || []);
    } catch {
      if (staleRef.current === staleId) {
        setFolders([]);
        setFiles([]);
      }
    } finally {
      if (staleRef.current === staleId) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadContent(spaceType, folderId);
  }, [spaceType, folderId, loadContent]);

  const handleSpaceChange = useCallback((st: number) => {
    setSpaceType(st);
    setFolderId(null);
    setBreadcrumb([{ id: null, name: '' }]);
  }, []);

  const handleFolderPress = useCallback((folder: CloudFolderVO) => {
    setBreadcrumb((prev) => [...prev, { id: folder.id, name: folder.name }]);
    setFolderId(folder.id);
  }, []);

  const handleBreadcrumbPress = useCallback((index: number) => {
    setBreadcrumb((prev) => prev.slice(0, index + 1));
    setFolderId(breadcrumb[index]?.id ?? null);
  }, [breadcrumb]);

  /** 创建分享链接并发送云盘文件卡片 */
  const sendWithShare = useCallback(async (file: CloudFileVO) => {
    setSending(true);
    try {
      const share = await createCloudShare({
        shareType: 1,
        resourceType: 1,
        resourceId: file.id,
      });
      const previewText = `[${t('im.cloudFile')}] ${file.originalName || file.name}`;
      const msg = await sendCustomMessage(roomId!, 'cloud_file_share', previewText, {
        fileId: file.id,
        fileName: file.originalName || file.name,
        fileSize: file.size,
        fileExtension: file.extension,
        spaceType: file.spaceType,
        shareCode: share.shareCode,
      });
      if (!msg) throw new Error('send failed');
      DeviceEventEmitter.emit('ImCustomMessageSent', { conversationId: roomId });
      router.back();
    } catch {
      Alert.alert(t('common.tip'), t('im.cloudFileSendFailed'));
    } finally {
      setSending(false);
    }
  }, [roomId, t, router]);

  const handleFileSelect = useCallback(async (file: CloudFileVO) => {
    if (sending || !roomId) return;

    // 个人/部门云盘：需要创建分享链接（个人文件默认仅自己可见，部门文件仅部门内可见）
    if (file.spaceType === SPACE_TYPE.PERSONAL || file.spaceType === SPACE_TYPE.DEPARTMENT) {
      const confirmMsg = file.spaceType === SPACE_TYPE.PERSONAL
        ? t('im.cloudFilePersonalShareConfirm')
        : t('im.cloudFileDeptShareConfirm');
      Alert.alert(
        t('common.tip'),
        confirmMsg,
        [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('im.cloudFileCreateShareAndSend'), onPress: () => sendWithShare(file) },
        ]
      );
      return;
    }

    // 企业空间：全员可见，直接发送
    setSending(true);
    try {
      const previewText = `[${t('im.cloudFile')}] ${file.originalName || file.name}`;
      const msg = await sendCustomMessage(roomId, 'cloud_file_share', previewText, {
        fileId: file.id,
        fileName: file.originalName || file.name,
        fileSize: file.size,
        fileExtension: file.extension,
        spaceType: file.spaceType,
      });
      if (!msg) throw new Error('send failed');
      DeviceEventEmitter.emit('ImCustomMessageSent', { conversationId: roomId });
      router.back();
    } catch {
      Alert.alert(t('common.tip'), t('im.cloudFileSendFailed'));
    } finally {
      setSending(false);
    }
  }, [sending, roomId, t, router, sendWithShare]);

  const renderItem = useCallback(({ item }: { item: CloudFolderVO | CloudFileVO }) => {
    const isFolder = !('extension' in item);
    if (isFolder) {
      const folder = item as CloudFolderVO;
      return (
        <Pressable
          style={({ pressed }) => [styles.item, pressed && styles.itemPressed]}
          onPress={() => handleFolderPress(folder)}
        >
          <View style={[styles.itemIcon, { backgroundColor: '#fff3e6' }]}>
            <IconFA name="folder" size={20} color="#fa8c16" />
          </View>
          <View style={styles.itemContent}>
            <Text style={styles.itemName} numberOfLines={1}>{folder.name}</Text>
          </View>
          <IconFA name="angle-right" size={16} color="#ccc" />
        </Pressable>
      );
    }
    const file = item as CloudFileVO;
    const fi = getFileIcon(file.originalName || file.name);
    return (
      <Pressable
        style={({ pressed }) => [styles.item, pressed && styles.itemPressed]}
        onPress={() => handleFileSelect(file)}
      >
        <View style={[styles.itemIcon, { backgroundColor: fi.color + '1A' }]}>
          <IconFA name={fi.icon} size={20} color={fi.color} />
        </View>
        <View style={styles.itemContent}>
          <Text style={styles.itemName} numberOfLines={1}>{file.originalName || file.name}</Text>
          <Text style={styles.itemMeta}>{formatFileSize(file.size)}</Text>
        </View>
      </Pressable>
    );
  }, [handleFolderPress, handleFileSelect]);

  const data = [...folders, ...files];

  return (
    <View style={[styles.page, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => {
            if (folderId != null) {
              // Navigate up in folder tree
              const bc = breadcrumb;
              if (bc.length >= 2) {
                setFolderId(bc[bc.length - 2].id);
                setBreadcrumb((prev) => prev.slice(0, -1));
              } else {
                setFolderId(null);
                setBreadcrumb([{ id: null, name: '' }]);
              }
            } else {
              router.back();
            }
          }}
          style={styles.headerBack}
          hitSlop={12}
        >
          <Text style={styles.headerBackIcon}>{'‹'}</Text>
        </Pressable>
        <Text style={styles.headerTitle}>{t('im.cloudFilePicker')}</Text>
        <View style={styles.headerRight} />
      </View>

      {/* Space Tabs */}
      <View style={styles.spaceTabs}>
        {SPACE_TABS.map((tab) => (
          <Pressable
            key={tab.key}
            style={[styles.spaceTab, spaceType === tab.key && styles.spaceTabActive]}
            onPress={() => handleSpaceChange(tab.key)}
          >
            <Text style={[styles.spaceTabText, spaceType === tab.key && styles.spaceTabTextActive]}>
              {t(tab.labelKey)}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Breadcrumb */}
      {breadcrumb.length > 1 && (
        <View style={styles.breadcrumb}>
          {breadcrumb.map((bc, idx) => (
            <React.Fragment key={idx}>
              {idx > 0 && <Text style={styles.breadcrumbSep}>/</Text>}
              <Pressable onPress={() => handleBreadcrumbPress(idx)}>
                <Text
                  style={[
                    styles.breadcrumbText,
                    idx === breadcrumb.length - 1 && styles.breadcrumbTextActive,
                  ]}
                  numberOfLines={1}
                >
                  {idx === 0 ? t(SPACE_TABS.find((s) => s.key === spaceType)?.labelKey || '') : bc.name}
                </Text>
              </Pressable>
            </React.Fragment>
          ))}
        </View>
      )}

      {/* List */}
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Theme.primary} />
        </View>
      ) : data.length === 0 ? (
        <View style={styles.centered}>
          <IconFA name="folder-open-o" size={48} color="#ccc" />
          <Text style={styles.emptyText}>{t('im.cloudFileNoData')}</Text>
        </View>
      ) : (
        <FlatList
          data={data}
          keyExtractor={(item) => ('extension' in item ? `f-${item.id}` : `d-${item.id}`)}
          renderItem={renderItem}
          contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
          keyboardShouldPersistTaps="handled"
        />
      )}

      {/* Sending overlay */}
      {sending && (
        <View style={styles.sendingOverlay}>
          <ActivityIndicator size="large" color="#fff" />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#fff' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e0e0e0',
  },
  headerBack: { width: 44, justifyContent: 'center', alignItems: 'center' },
  headerBackIcon: { fontSize: 32, lineHeight: 34, color: '#333', fontWeight: '300' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '600', color: '#333' },
  headerRight: { width: 44 },
  spaceTabs: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  spaceTab: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#f0f0f0',
  },
  spaceTabActive: {
    backgroundColor: '#e6f4ff',
  },
  spaceTabText: { fontSize: 13, color: '#666' },
  spaceTabTextActive: { color: '#1890ff', fontWeight: '600' },
  breadcrumb: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e0e0e0',
  },
  breadcrumbSep: { fontSize: 12, color: '#999', marginHorizontal: 4 },
  breadcrumbText: { fontSize: 13, color: '#1890ff', maxWidth: 100 },
  breadcrumbTextActive: { color: '#333', fontWeight: '500' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 8 },
  emptyText: { fontSize: 14, color: '#999' },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#f0f0f0',
  },
  itemPressed: { backgroundColor: '#f5f5f5' },
  itemIcon: {
    width: 40,
    height: 40,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  itemContent: { flex: 1, minWidth: 0 },
  itemName: { fontSize: 15, color: '#333' },
  itemMeta: { fontSize: 12, color: '#999', marginTop: 2 },
  sendingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
