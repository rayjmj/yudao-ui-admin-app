/**
 * Android 自定义文件选择器底部弹窗
 * 使用 expo-media-library 读取设备文件，按类型分 tab 展示，支持搜索
 * 仅在 Android 平台使用，iOS 保持系统 DocumentPicker
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  Modal,
  Pressable,
  FlatList,
  ActivityIndicator,
  StyleSheet,
  Dimensions,
  TextInput,
} from 'react-native';
import * as MediaLibrary from 'expo-media-library';
import type { MediaTypeValue } from 'expo-media-library';
import { IconFA } from '@/src/platform/IconFA';
import { getFileIcon, fmtDate } from '@/src/features/cloud/cloudUtils';

const SCREEN_HEIGHT = Dimensions.get('window').height;
const SHEET_HEIGHT = Math.round(SCREEN_HEIGHT * 0.6);
const PAGE_SIZE = 50;

type TabKey = 'recent' | 'document' | 'image' | 'video' | 'audio';

interface TabDef {
  key: TabKey;
  mediaType: MediaTypeValue[];
}

const TABS: TabDef[] = [
  { key: 'recent', mediaType: ['photo', 'video', 'audio', 'unknown'] },
  { key: 'document', mediaType: ['unknown'] },
  { key: 'image', mediaType: ['photo'] },
  { key: 'video', mediaType: ['video'] },
  { key: 'audio', mediaType: ['audio'] },
];

interface FileItem {
  id: string;
  uri: string;
  filename: string;
  mediaType: MediaTypeValue;
  creationTime: number;
  modificationTime: number;
  duration: number;
  width: number;
  height: number;
}

interface AndroidFilePickerProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (file: { uri: string; name: string; mimeType: string }) => void;
  t: (key: string, opts?: Record<string, string>) => string;
  bottomInset?: number;
}

function guessMimeType(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  const map: Record<string, string> = {
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ppt: 'application/vnd.ms-powerpoint',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    txt: 'text/plain',
    csv: 'text/csv',
    zip: 'application/zip',
    rar: 'application/x-rar-compressed',
    '7z': 'application/x-7z-compressed',
    json: 'application/json',
    xml: 'application/xml',
    html: 'text/html',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    gif: 'image/gif',
    webp: 'image/webp',
    bmp: 'image/bmp',
    svg: 'image/svg+xml',
    heic: 'image/heic',
    heif: 'image/heif',
    mp4: 'video/mp4',
    mov: 'video/quicktime',
    avi: 'video/x-msvideo',
    mkv: 'video/x-matroska',
    webm: 'video/webm',
    '3gp': 'video/3gpp',
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    aac: 'audio/aac',
    ogg: 'audio/ogg',
    flac: 'audio/flac',
    m4a: 'audio/mp4',
    wma: 'audio/x-ms-wma',
    amr: 'audio/amr',
  };
  return map[ext] || 'application/octet-stream';
}

const DOC_EXTS = new Set([
  'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
  'txt', 'csv', 'zip', 'rar', '7z', 'json', 'xml', 'html',
  'rtf', 'odt', 'ods', 'odp', 'pages', 'numbers', 'key',
  'md', 'log', 'apk',
]);

function isDocFile(filename: string): boolean {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  return DOC_EXTS.has(ext);
}

export function AndroidFilePicker({
  visible,
  onClose,
  onSelect,
  t,
  bottomInset = 0,
}: AndroidFilePickerProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('recent');
  const [files, setFiles] = useState<FileItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [searchKeyword, setSearchKeyword] = useState('');
  const endCursorRef = useRef<string | undefined>(undefined);
  const loadingRef = useRef(false);

  const loadFiles = useCallback(async (tab: TabKey, after: string | undefined) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    try {
      const tabDef = TABS.find((td) => td.key === tab)!;
      const result = await MediaLibrary.getAssetsAsync({
        mediaType: tabDef.mediaType,
        first: PAGE_SIZE,
        after,
        sortBy: ['modificationTime'],
      });

      let newItems: FileItem[] = result.assets.map((a) => ({
        id: a.id,
        uri: a.uri,
        filename: a.filename,
        mediaType: a.mediaType,
        creationTime: a.creationTime,
        modificationTime: a.modificationTime,
        duration: a.duration,
        width: a.width,
        height: a.height,
      }));

      if (tab === 'document') {
        newItems = newItems.filter((f) => isDocFile(f.filename));
      }

      endCursorRef.current = result.endCursor;
      setHasMore(result.hasNextPage);

      if (after) {
        setFiles((prev) => [...prev, ...newItems]);
      } else {
        setFiles(newItems);
      }
    } catch {
      // Silently handle errors
    } finally {
      setLoading(false);
      loadingRef.current = false;
    }
  }, []);

  const resetAndLoad = useCallback(async (tab: TabKey) => {
    setFiles([]);
    setHasMore(true);
    endCursorRef.current = undefined;
    loadingRef.current = false;
    setSearchKeyword('');
    await loadFiles(tab, undefined);
  }, [loadFiles]);

  useEffect(() => {
    if (visible) {
      setActiveTab('recent');
      (async () => {
        const { status } = await MediaLibrary.requestPermissionsAsync();
        if (status !== 'granted') {
          setPermissionDenied(true);
          return;
        }
        setPermissionDenied(false);
        await loadFiles('recent', undefined);
      })();
    } else {
      setFiles([]);
      setHasMore(true);
      endCursorRef.current = undefined;
      loadingRef.current = false;
      setPermissionDenied(false);
      setSearchKeyword('');
    }
  }, [visible, loadFiles]);

  const handleLoadMore = useCallback(() => {
    if (!hasMore || loadingRef.current) return;
    loadFiles(activeTab, endCursorRef.current);
  }, [activeTab, hasMore, loadFiles]);

  const handleTabChange = useCallback((tab: TabKey) => {
    setActiveTab(tab);
    resetAndLoad(tab);
  }, [resetAndLoad]);

  const handleSelect = useCallback((file: FileItem) => {
    onSelect({
      uri: file.uri,
      name: file.filename,
      mimeType: guessMimeType(file.filename),
    });
  }, [onSelect]);

  const filteredFiles = useMemo(() => {
    const kw = searchKeyword.trim().toLowerCase();
    if (!kw) return files;
    return files.filter((f) => f.filename.toLowerCase().includes(kw));
  }, [files, searchKeyword]);

  const renderFileItem = useCallback(({ item }: { item: FileItem }) => {
    const fi = getFileIcon(item.filename);
    const modTime = item.modificationTime
      ? fmtDate(item.modificationTime)
      : '';
    return (
      <Pressable
        style={({ pressed }) => [st.fileRow, pressed && st.fileRowPressed]}
        onPress={() => handleSelect(item)}
      >
        <View style={[st.fileIconWrap, { backgroundColor: fi.color + '1A' }]}>
          <IconFA name={fi.icon} size={22} color={fi.color} />
        </View>
        <View style={st.fileInfo}>
          <Text style={st.fileName} numberOfLines={1}>{item.filename}</Text>
          <Text style={st.fileMeta} numberOfLines={1}>
            {modTime}
          </Text>
        </View>
      </Pressable>
    );
  }, [handleSelect]);

  const keyExtractor = useCallback((item: FileItem) => item.id, []);

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={st.overlay} onPress={onClose}>
        <View />
      </Pressable>
      <View style={[st.sheet, { paddingBottom: bottomInset || 16 }]}>
        {/* Header */}
        <View style={st.header}>
          <View style={st.handle} />
          <View style={st.headerRow}>
            <Text style={st.title}>{t('im.selectLocalFile')}</Text>
            <Pressable onPress={onClose} hitSlop={12}>
              <IconFA name="times" size={20} color="#999" />
            </Pressable>
          </View>
        </View>

        {/* Tabs */}
        <View style={st.tabs}>
          {TABS.map((tab) => (
            <Pressable
              key={tab.key}
              style={[st.tab, activeTab === tab.key && st.tabActive]}
              onPress={() => handleTabChange(tab.key)}
            >
              <Text style={[st.tabText, activeTab === tab.key && st.tabTextActive]}>
                {t(`im.fileTab.${tab.key}`)}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Search */}
        <View style={st.searchBar}>
          <IconFA name="search" size={14} color="#999" />
          <TextInput
            style={st.searchInput}
            placeholder={t('im.searchLocalFile')}
            placeholderTextColor="#999"
            value={searchKeyword}
            onChangeText={setSearchKeyword}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="done"
          />
          {searchKeyword.length > 0 && (
            <Pressable onPress={() => setSearchKeyword('')} hitSlop={8}>
              <IconFA name="times-circle" size={16} color="#ccc" />
            </Pressable>
          )}
        </View>

        {/* Content */}
        {permissionDenied ? (
          <View style={st.emptyWrap}>
            <IconFA name="lock" size={40} color="#ccc" />
            <Text style={st.emptyText}>{t('im.storagePermissionRequired')}</Text>
          </View>
        ) : (
          <FlatList
            data={filteredFiles}
            keyExtractor={keyExtractor}
            renderItem={renderFileItem}
            style={st.list}
            contentContainerStyle={filteredFiles.length === 0 ? st.listEmpty : undefined}
            onEndReached={handleLoadMore}
            onEndReachedThreshold={0.3}
            ListEmptyComponent={
              loading ? (
                <View style={st.emptyWrap}>
                  <ActivityIndicator size="large" color="#1890ff" />
                </View>
              ) : (
                <View style={st.emptyWrap}>
                  <IconFA name="file-o" size={40} color="#ccc" />
                  <Text style={st.emptyText}>{t('im.noLocalFiles')}</Text>
                </View>
              )
            }
            ListFooterComponent={
              hasMore && files.length > 0 && loading ? (
                <View style={st.footerLoading}>
                  <ActivityIndicator size="small" color="#1890ff" />
                </View>
              ) : null
            }
          />
        )}
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sheet: {
    height: SHEET_HEIGHT,
    backgroundColor: '#fff',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    overflow: 'hidden',
  },
  header: {
    alignItems: 'center',
    paddingTop: 8,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#ddd',
    marginBottom: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 8,
    width: '100%',
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    color: '#333',
  },
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#eee',
  },
  tab: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: '#f5f5f5',
  },
  tabActive: {
    backgroundColor: '#e6f4ff',
  },
  tabText: {
    fontSize: 13,
    color: '#666',
  },
  tabTextActive: {
    color: '#1890ff',
    fontWeight: '500',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 12,
    marginVertical: 8,
    paddingHorizontal: 12,
    height: 36,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#333',
    paddingVertical: 0,
    height: 36,
  },
  list: {
    flex: 1,
  },
  listEmpty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#f0f0f0',
  },
  fileRowPressed: {
    backgroundColor: '#f7f7f7',
  },
  fileIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  fileInfo: {
    flex: 1,
    minWidth: 0,
  },
  fileName: {
    fontSize: 15,
    color: '#333',
    fontWeight: '400',
  },
  fileMeta: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  emptyWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingBottom: 40,
    gap: 12,
  },
  emptyText: {
    fontSize: 14,
    color: '#999',
  },
  footerLoading: {
    paddingVertical: 16,
    alignItems: 'center',
  },
});
