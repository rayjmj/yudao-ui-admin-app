import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Theme, rpx } from '@/constants/theme';
import {
  getUnreadNotifyMessageList,
  parseNotifyBpmParams,
  type NotifyMessageVO,
} from '@/src/services/notify';

function formatDate(s?: string): string {
  if (!s) return '';
  return new Date(s).toLocaleString('zh-CN');
}

export default function NotifyListScreen() {
  const router = useRouter();
  const [list, setList] = useState<NotifyMessageVO[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await getUnreadNotifyMessageList();
      setList(data);
    } catch {
      setList([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onItemPress = (item: NotifyMessageVO) => {
    const bpm = parseNotifyBpmParams(item);
    if (bpm) {
      router.push({
        pathname: '/approval/[id]',
        params: { id: bpm.processInstanceId, ...(bpm.taskId && { taskId: bpm.taskId }) },
      });
    }
  };

  if (loading && list.length === 0) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (list.length === 0) {
    return (
      <View style={styles.centered}>
        <Text style={styles.emptyText}>暂无未读站内信</Text>
        <Text style={styles.emptyHint}>审批等通知会在此显示</Text>
      </View>
    );
  }

  return (
    <FlatList
      data={list}
      keyExtractor={(item) => String(item.id)}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />
      }
      renderItem={({ item }) => {
        const bpm = parseNotifyBpmParams(item);
        return (
          <Pressable
            style={styles.item}
            onPress={() => onItemPress(item)}
          >
            <Text style={styles.itemTitle} numberOfLines={2}>
              {item.templateNickname}：{item.templateContent}
            </Text>
            <View style={styles.itemRow}>
              <Text style={styles.itemTime}>{formatDate(item.createTime)}</Text>
              {bpm && (
                <Text style={styles.itemAction}>去审批</Text>
              )}
            </View>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  emptyText: {
    fontSize: 16,
    color: Theme.textSecondary,
  },
  emptyHint: {
    fontSize: 12,
    color: Theme.textSecondary,
    marginTop: 8,
  },
  item: {
    padding: rpx(24),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  itemTitle: {
    fontSize: 15,
    color: Theme.text,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  itemTime: {
    fontSize: 12,
    color: Theme.textSecondary,
  },
  itemAction: {
    fontSize: 14,
    color: Theme.primary,
  },
});
