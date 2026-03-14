import React from 'react';
import { View, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { TASK_STATUS, NODE_TYPE_COLOR } from '@/src/features/approval/detailConstants';
import {
  getDisplayNodes,
  inferNodeType,
  getNodeDisplayName,
  getNodeTimeText,
} from '@/src/features/approval/detailUtils';
import type { ApprovalDetailActivityNode } from '@/src/services/bpm/processInstance';
import { approvalDetailStyles as styles } from './ApprovalDetailStyles';

type Props = {
  activityNodes?: ApprovalDetailActivityNode[] | null;
};

export function ApprovalDetailTimeline({ activityNodes }: Props) {
  const { t } = useTranslation();
  const displayNodes = getDisplayNodes(activityNodes ?? []);
  if (displayNodes.length === 0) return null;

  const isEndNode = (n: { name?: string }) =>
    (n.name ?? '') === '结束' ||
    /^结束$/i.test(n.name ?? '') ||
    (n.name ?? '') === 'End';
  const isPending = (s: number) =>
    s === TASK_STATUS.NOT_START || s === TASK_STATUS.PENDING || s === TASK_STATUS.RUNNING;
  const labels = {
    approver: t('approval.selectApprovers.approver'),
    initiator: t('approval.detail.nodeInitiator'),
    end: t('approval.detail.nodeEnd'),
  };

  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle}>{t('approval.detail.progress')}</Text>
      {displayNodes.map((node, index) => {
        const nodeType = inferNodeType(node);
        const endNode = isEndNode(node);
        const isLast = index === displayNodes.length - 1;
        const status = node.status ?? TASK_STATUS.NOT_START;
        const assignees =
          node.tasks?.map((t) => t.assigneeUser?.nickname ?? '').filter(Boolean) ?? [];
        const assigneeNames = assignees.length > 0 ? assignees.join('、') : '-';
        const timeText = getNodeTimeText(node);
        const firstTask = node.tasks?.[0];
        const done =
          status === TASK_STATUS.APPROVE || status === TASK_STATUS.REJECT;
        const dotColor = endNode
          ? '#909398'
          : isPending(status)
            ? '#ff9500'
            : done
              ? '#34c759'
              : (NODE_TYPE_COLOR[nodeType] ?? '#3f73f7');

        return (
          <View key={String(node.id)} style={styles.timelineItem}>
            <View style={styles.timelineLeft}>
              {index > 0 && <View style={styles.timelineLineSegment} />}
              <View style={styles.timelineDotWrap}>
                <View style={[styles.timelineDot, { backgroundColor: dotColor }]} />
              </View>
              {!isLast && <View style={styles.timelineLineSegment} />}
            </View>
            <View style={styles.timelineContent}>
              <Text style={styles.timelineName}>
                {getNodeDisplayName(node.name, labels)}
              </Text>
              {endNode ? null : isPending(status) ? (
                <Text style={styles.timelineStatusPending}>
                  {t('approval.detail.pendingApproval', { names: assigneeNames })}
                </Text>
              ) : done ? (
                <>
                  <Text style={styles.timelineStatusDone}>
                    {t('approval.detail.approved')}
                  </Text>
                  {firstTask && (
                    <View style={styles.timelineApprover}>
                      <Text style={styles.timelineApproverName}>
                        {firstTask.assigneeUser?.nickname ?? ''}
                        {timeText ? ` · ${timeText}` : ''}
                      </Text>
                      <Text
                        style={[
                          styles.timelineResult,
                          status === TASK_STATUS.APPROVE
                            ? styles.timelineResultApprove
                            : styles.timelineResultReject,
                        ]}
                      >
                        {status === TASK_STATUS.APPROVE
                          ? t('approval.detail.agree')
                          : t('approval.detail.reject')}
                      </Text>
                    </View>
                  )}
                </>
              ) : (
                assigneeNames !== '-' && (
                  <Text style={styles.timelinePillPlaceholder}>{assigneeNames}</Text>
                )
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}
