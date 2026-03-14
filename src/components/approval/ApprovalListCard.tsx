import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { IconFA } from '@/src/platform/IconFA';
import type { ProcessDefinitionItem } from '@/src/services/bpm/definition';
import type { TaskDoneItem, TaskTodoItem } from '@/src/services/bpm/task';
import { getDefinitionStyle } from '@/src/features/approval/approvalConstants';
import {
  formatTimeShort,
  getTaskDoneResult,
  getTaskStatusLabel,
} from '@/src/features/approval/approvalUtils';
import type { ApprovalSubTab } from '@/src/features/approval/approvalConstants';
import { Theme, ApprovalTheme } from '@/constants/theme';

type Props = {
  item: TaskTodoItem | TaskDoneItem;
  subTab: ApprovalSubTab;
  definitions: ProcessDefinitionItem[];
  batchMode: boolean;
  selected: boolean;
  onPress: () => void;
  t: (key: string) => string;
};

export function ApprovalListCard({
  item,
  subTab,
  definitions,
  batchMode,
  selected,
  onPress,
  t,
}: Props) {
  const key = item.processInstance?.processDefinitionKey;
  const def = definitions.find((d) => d.key === key);
  const { iconName, color } = getDefinitionStyle(
    def ?? ({ key: '', name: item.name, id: '' } as ProcessDefinitionItem),
    0
  );
  const processName = def?.name ?? t('approval.filter.process');
  const doneResult =
    subTab === 'done' ? getTaskDoneResult(item as TaskDoneItem) : null;
  const statusKey = getTaskStatusLabel(subTab, item);
  const statusLabel =
    statusKey === 'unknown' ? '—' : t('approval.status.' + statusKey);
  const titleText =
    item.processInstance?.name ??
    (item as { process_instance?: { name?: string } }).process_instance?.name ??
    item.name;

  let statusIcon: string = 'check-circle';
  let statusColor: string = Theme.textSecondary;
  if (subTab === 'pending') {
    statusIcon = 'clock-o';
    statusColor = '#fa8c16';
  } else if (subTab === 'cc') {
    statusIcon = 'share-square-o';
    statusColor = '#1890ff';
  } else if (subTab === 'done') {
    statusIcon = doneResult === 'reject' ? 'times-circle' : 'check-circle';
    statusColor =
      doneResult === 'approve'
        ? '#52c41a'
        : doneResult === 'reject'
          ? '#ff4d4f'
          : Theme.textSecondary;
  }
  const showStatusRow = statusKey !== 'unknown';

  return (
    <View style={styles.listCard}>
      <Pressable
        style={[styles.listRow, selected && styles.listRowSelected]}
        onPress={onPress}
      >
        {batchMode && subTab === 'pending' && (
          <View style={styles.checkWrap}>
            <Text style={styles.checkText}>{selected ? '✓' : ''}</Text>
          </View>
        )}
        <View style={styles.cardContent}>
          <View style={styles.cardRow1}>
            <View
              style={[styles.cardIconWrap, { backgroundColor: color + '22' }]}
            >
              <IconFA name={iconName} size={18} color={color} />
            </View>
            <Text style={styles.cardProcessName} numberOfLines={1}>
              {processName}
            </Text>
            <View style={styles.cardTimeSpacer} />
            <Text style={styles.cardTime} numberOfLines={1}>
              {formatTimeShort(item.createTime) || '—'}
            </Text>
          </View>
          <Text style={styles.cardTitle} numberOfLines={2}>
            {titleText}
          </Text>
          {showStatusRow && (
            <View style={styles.cardRow3}>
              <IconFA name={statusIcon} size={14} color={statusColor} />
              <Text style={styles.cardStatus}>{statusLabel}</Text>
            </View>
          )}
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  listCard: {
    marginBottom: 12,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: Theme.bgWhite,
    borderLeftWidth: 4,
    borderLeftColor: ApprovalTheme.primary,
    shadowColor: ApprovalTheme.primary,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: Theme.bgWhite,
  },
  listRowSelected: { backgroundColor: ApprovalTheme.primary + '20' },
  checkWrap: {
    width: 22,
    height: 22,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: ApprovalTheme.border,
    marginRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkText: {
    fontSize: 14,
    color: ApprovalTheme.primary,
    fontWeight: '600',
  },
  cardContent: { flex: 1, minWidth: 0 },
  cardRow1: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  cardProcessName: { fontSize: 13, color: Theme.textSecondary },
  cardTimeSpacer: { flex: 1, minWidth: 8 },
  cardTime: { fontSize: 12, color: Theme.textSecondary, flexShrink: 0 },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Theme.textPrimary,
    marginBottom: 10,
  },
  cardRow3: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  cardStatus: { fontSize: 12, color: Theme.textSecondary },
});
