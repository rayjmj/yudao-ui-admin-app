import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { IconFA } from '@/src/platform/IconFA';
import type { ProcessDefinitionItem } from '@/src/services/bpm/definition';
import type { ProcessInstanceMyItem } from '@/src/services/bpm/processInstance';
import { getDefinitionStyle } from '@/src/features/approval/approvalConstants';
import {
  formatTimeShort,
  getInstanceStatusLabelKey,
} from '@/src/features/approval/approvalUtils';
import type { SubmittedListItem } from '@/src/hooks/approval';
import { Theme, ApprovalTheme } from '@/constants/theme';

type Props = {
  item: SubmittedListItem;
  definitions: ProcessDefinitionItem[];
  onPress: () => void;
  t: (key: string) => string;
};

export function SubmittedListCard({
  item,
  definitions,
  onPress,
  t,
}: Props) {
  const isDraft = !!item.isDraft;
  const inst = isDraft ? null : (item as ProcessInstanceMyItem);
  const def =
    !isDraft && inst
      ? definitions.find((d) => d.id === inst.processDefinitionId)
      : null;
  const { iconName, color } = getDefinitionStyle(
    def ?? ({ key: '', name: item.name, id: '' } as ProcessDefinitionItem),
    0
  );
  const processName = isDraft
    ? t('approval.status.draft')
    : (def?.name ?? t('approval.filter.process'));
  const statusLabel = isDraft
    ? t('approval.status.draft')
    : t('approval.status.' + getInstanceStatusLabelKey(inst!.status));
  const status = isDraft ? 'draft' : inst!.status;
  const statusIconAndColor: { icon: string; color: string } =
    status === 'draft' || status === 4
      ? { icon: 'minus-circle', color: Theme.textSecondary }
      : status === 1
        ? { icon: 'clock-o', color: '#fa8c16' }
        : status === 2
          ? { icon: 'check-circle', color: '#52c41a' }
          : status === 3
            ? { icon: 'times-circle', color: '#ff4d4f' }
            : { icon: 'circle-o', color: Theme.textSecondary };
  const showTitle = item.name && item.name !== processName;
  const titleText = showTitle
    ? item.name
    : inst?.startUser?.nickname
      ? `${t('approval.starterPrefix')}${inst.startUser.nickname}`
      : '';
  const displayTime = item.createTime ?? (inst?.startTime as string | undefined);

  return (
    <View style={styles.listCard}>
      <Pressable style={styles.listRow} onPress={onPress}>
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
              {formatTimeShort(displayTime) || '—'}
            </Text>
          </View>
          {titleText ? (
            <Text style={styles.cardTitle} numberOfLines={2}>
              {titleText}
            </Text>
          ) : null}
          <View style={styles.cardRow3}>
            <IconFA
              name={statusIconAndColor.icon}
              size={14}
              color={statusIconAndColor.color}
            />
            <Text
              style={[styles.cardStatus, { color: statusIconAndColor.color }]}
            >
              {statusLabel}
            </Text>
          </View>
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
