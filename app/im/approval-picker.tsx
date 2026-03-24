/**
 * 审批选择器页面 — 从聊天加号菜单进入，选择审批后发送卡片消息
 * Tab: 我发起的 | 待我审批 | 我已审批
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
import SafeTextInput from '@/src/platform/SafeTextInput';
import { Theme } from '@/constants/theme';
import { getProcessInstanceMyPage, type ProcessInstanceMyItem } from '@/src/services/bpm/processInstance';
import { getTaskTodoPage, getTaskDonePage, type TaskTodoItem, type TaskDoneItem } from '@/src/services/bpm/task';
import { sendCustomMessage } from '@/src/services/im/rocketChat/messages';
import { extractList } from '@/src/utils/apiResponse';
import { formatTimeShort } from '@/src/features/approval/approvalUtils';

type PickerTab = 'submitted' | 'todo' | 'done';

const TABS: { key: PickerTab; labelKey: string }[] = [
  { key: 'submitted', labelKey: 'im.approvalPickerMySubmitted' },
  { key: 'todo', labelKey: 'im.approvalPickerTodo' },
  { key: 'done', labelKey: 'im.approvalPickerDone' },
];

/** 将 summary 统一转为字符串（后端可能返回 string 或 {key,value}[] ） */
function flattenSummary(s: unknown): string | undefined {
  if (!s) return undefined;
  if (typeof s === 'string') return s;
  if (Array.isArray(s)) return s.map((i: any) => `${i.key ?? ''}: ${i.value ?? ''}`).join(', ');
  return undefined;
}

/** 从 ProcessInstanceMyItem / TaskTodoItem / TaskDoneItem 中统一提取审批信息 */
function normalizeItem(tab: PickerTab, item: any): {
  processInstanceId: string;
  processInstanceName: string;
  status: number;
  startUserName: string;
  startUserAvatar?: string;
  summary?: string;
  createTime?: string;
} {
  if (tab === 'submitted') {
    const pi = item as ProcessInstanceMyItem;
    return {
      processInstanceId: pi.id,
      processInstanceName: pi.name || '',
      status: pi.status ?? 1,
      startUserName: pi.startUser?.nickname || '',
      startUserAvatar: pi.startUser?.avatar,
      summary: flattenSummary(pi.summary),
      createTime: pi.createTime || pi.startTime,
    };
  }
  // todo / done
  const task = item as TaskTodoItem | TaskDoneItem;
  const pi = task.processInstance;
  return {
    processInstanceId: pi?.id || task.processInstanceId || '',
    processInstanceName: pi?.name || task.name || '',
    status: (tab === 'todo') ? 1 : ((item as TaskDoneItem).status === 2 ? 2 : (item as TaskDoneItem).status === 3 ? 3 : 1),
    startUserName: pi?.startUser?.nickname || '',
    startUserAvatar: pi?.startUser?.avatar,
    summary: pi?.summary?.map((s: { key: string; value: string }) => `${s.key}: ${s.value}`).join(', ') || undefined,
    createTime: pi?.createTime || task.createTime,
  };
}

function getStatusLabel(status: number, t: (k: string) => string): string {
  if (status === 1) return t('im.approvalStatusPending');
  if (status === 2) return t('im.approvalStatusApproved');
  if (status === 3) return t('im.approvalStatusRejected');
  if (status === 4) return t('im.approvalStatusCancelled');
  return t('im.approvalStatusPending');
}

function getStatusColor(status: number): string {
  if (status === 1) return '#1890ff';
  if (status === 2) return '#52c41a';
  if (status === 3) return '#ff4d4f';
  if (status === 4) return '#999';
  return '#1890ff';
}

export default function ApprovalPickerScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const params = useAppLocalSearchParams<{ roomId: string }>();
  const roomId = params.roomId;

  const [tab, setTab] = useState<PickerTab>('submitted');
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<any[]>([]);
  const [sending, setSending] = useState(false);
  const staleRef = useRef(0);

  const loadData = useCallback(async (currentTab: PickerTab, search: string) => {
    const staleId = ++staleRef.current;
    setLoading(true);
    try {
      const pageParams = { pageNo: 1, pageSize: 50, name: search || undefined };
      let list: any[] = [];
      if (currentTab === 'submitted') {
        const res = await getProcessInstanceMyPage(pageParams);
        if (staleRef.current !== staleId) return;
        list = extractList(res);
      } else if (currentTab === 'todo') {
        const res = await getTaskTodoPage(pageParams);
        if (staleRef.current !== staleId) return;
        list = extractList(res);
      } else {
        const res = await getTaskDonePage(pageParams);
        if (staleRef.current !== staleId) return;
        list = extractList(res);
      }
      setItems(list);
    } catch {
      if (staleRef.current === staleId) setItems([]);
    } finally {
      if (staleRef.current === staleId) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(tab, keyword);
  }, [tab, keyword, loadData]);

  const handleSelect = useCallback(async (item: any) => {
    if (sending || !roomId) return;
    setSending(true);
    try {
      const info = normalizeItem(tab, item);
      const previewText = `[${t('im.approval')}] ${info.processInstanceName}`;
      const msg = await sendCustomMessage(roomId, 'approval_share', previewText, {
        processInstanceId: info.processInstanceId,
        processInstanceName: info.processInstanceName,
        status: info.status,
        startUserName: info.startUserName,
        startUserAvatar: info.startUserAvatar,
        summary: info.summary,
      });
      if (!msg) throw new Error('send failed');
      DeviceEventEmitter.emit('ImCustomMessageSent', { conversationId: roomId });
      router.back();
    } catch {
      Alert.alert(t('common.tip'), t('im.approvalSendFailed'));
    } finally {
      setSending(false);
    }
  }, [sending, roomId, tab, t, router]);

  const renderItem = useCallback(({ item }: { item: any }) => {
    const info = normalizeItem(tab, item);
    return (
      <Pressable
        style={({ pressed }) => [styles.item, pressed && styles.itemPressed]}
        onPress={() => handleSelect(item)}
      >
        <View style={styles.itemHeader}>
          <Text style={styles.itemTitle} numberOfLines={1}>{info.processInstanceName}</Text>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(info.status) + '1A' }]}>
            <Text style={[styles.statusText, { color: getStatusColor(info.status) }]}>
              {getStatusLabel(info.status, t)}
            </Text>
          </View>
        </View>
        {info.summary ? (
          <Text style={styles.itemSummary} numberOfLines={1}>{info.summary}</Text>
        ) : null}
        <View style={styles.itemFooter}>
          <Text style={styles.itemMeta}>{info.startUserName}</Text>
          <Text style={styles.itemMeta}>{formatTimeShort(info.createTime)}</Text>
        </View>
      </Pressable>
    );
  }, [tab, handleSelect, t]);

  return (
    <View style={[styles.page, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.headerBack} hitSlop={12}>
          <Text style={styles.headerBackIcon}>{'‹'}</Text>
        </Pressable>
        <Text style={styles.headerTitle}>{t('im.approvalPicker')}</Text>
        <View style={styles.headerRight} />
      </View>

      {/* Tab Bar */}
      <View style={styles.tabBar}>
        {TABS.map((tb) => (
          <Pressable
            key={tb.key}
            style={[styles.tab, tab === tb.key && styles.tabActive]}
            onPress={() => setTab(tb.key)}
          >
            <Text style={[styles.tabText, tab === tb.key && styles.tabTextActive]}>{t(tb.labelKey)}</Text>
            {tab === tb.key && <View style={styles.tabIndicator} />}
          </Pressable>
        ))}
      </View>

      {/* Search */}
      <View style={styles.searchBar}>
        <SafeTextInput
          style={styles.searchInput}
          placeholder={t('im.approvalSearchPlaceholder')}
          placeholderTextColor={Theme.textPlaceholder}
          value={keyword}
          onChangeText={setKeyword}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
      </View>

      {/* List */}
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Theme.primary} />
        </View>
      ) : items.length === 0 ? (
        <View style={styles.centered}>
          <Text style={styles.emptyText}>{t('im.approvalNoData')}</Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item, idx) => item.id || String(idx)}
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
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e0e0e0',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    position: 'relative',
  },
  tabActive: {},
  tabText: { fontSize: 14, color: '#666' },
  tabTextActive: { color: '#1890ff', fontWeight: '600' },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    width: 24,
    height: 2,
    backgroundColor: '#1890ff',
    borderRadius: 1,
  },
  searchBar: {
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchInput: {
    height: 36,
    backgroundColor: '#f0f0f0',
    borderRadius: 18,
    paddingHorizontal: 14,
    fontSize: 14,
    color: '#333',
  },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { fontSize: 14, color: '#999' },
  item: {
    backgroundColor: '#fff',
    marginHorizontal: 12,
    marginTop: 8,
    borderRadius: 10,
    padding: 14,
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  itemPressed: { opacity: 0.7 },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  itemTitle: { flex: 1, fontSize: 15, fontWeight: '600', color: '#333', marginRight: 8 },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  statusText: { fontSize: 12, fontWeight: '500' },
  itemSummary: { fontSize: 13, color: '#666', marginBottom: 4 },
  itemFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemMeta: { fontSize: 12, color: '#999' },
  sendingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
