import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconFA } from '@/src/platform/IconFA';
import { rpx } from '@/constants/theme';
import { Theme } from '@/constants/theme';
import type { ApprovalDetailActivityNode } from '@/src/services/bpm/processInstance';
import { approvalCreateStyles as styles } from '@/src/features/approval/createStyles';

type Props = {
  startUserSelectNodes: ApprovalDetailActivityNode[];
  selectedAssigneeNames: Record<string, string>;
  onOpenApproverPicker: (node: ApprovalDetailActivityNode) => void;
};

export function ApprovalCreateSelectApprovers({
  startUserSelectNodes,
  selectedAssigneeNames,
  onOpenApproverPicker,
}: Props) {
  const { t } = useTranslation();

  if (startUserSelectNodes.length === 0) return null;

  return (
    <View style={styles.fieldItem}>
      <Text style={styles.fieldLabel}>{t('approval.create.selectApprovers')}</Text>
      {startUserSelectNodes.map((node) => {
        const nodeId = String(node.id);
        const name = selectedAssigneeNames[nodeId];
        const label = name ?? t('approval.create.selectFromContacts');
        const isPlaceholder = !name;
        return (
          <Pressable
            key={nodeId}
            style={styles.dateTouch}
            onPress={() => onOpenApproverPicker(node)}
          >
            <Text style={[styles.dateTouchText, isPlaceholder && styles.dateTouchPlaceholder]}>
              {node.name}：{label}
            </Text>
            <IconFA name="angle-right" size={rpx(24)} color={Theme.textPlaceholder} />
          </Pressable>
        );
      })}
    </View>
  );
}
