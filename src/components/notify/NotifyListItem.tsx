import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  parseNotifyBpmParams,
  parseNotifyReportParams,
  getNotifyCategory,
  isApprovalCompleted,
  formatNotifyContent,
  type NotifyMessageVO,
} from '@/src/services/notify';
import { CATEGORY_LABEL_KEYS, TAG_STYLES } from '@/src/features/notify/notifyConstants';
import { formatNotifyDate } from '@/src/features/notify/notifyUtils';
import { notifyStyles } from '@/src/features/notify/notifyStyles';

type NotifyListItemProps = {
  item: NotifyMessageVO;
  showTag: boolean;
  onPress: () => void;
};

export function NotifyListItem({ item, showTag, onPress }: NotifyListItemProps) {
  const { t } = useTranslation();
  const bpm = parseNotifyBpmParams(item);
  const reportId = parseNotifyReportParams(item);
  const category = getNotifyCategory(item);
  const actionText = bpm
    ? isApprovalCompleted(item)
      ? t('notify.view')
      : t('notify.goApproval')
    : reportId
      ? t('notify.view')
      : category === 'attendance'
        ? t('notify.goCheckIn')
        : t('notify.view');
  const isPrimaryAction =
    actionText === t('notify.goApproval') || actionText === t('notify.goCheckIn');
  const unread = !item.readStatus;

  return (
    <Pressable style={[notifyStyles.card, unread && notifyStyles.cardUnread]} onPress={onPress}>
      {unread && <View style={notifyStyles.unreadDot} />}
      <View style={notifyStyles.cardInner}>
        <View style={notifyStyles.itemTitleRow}>
          {showTag && (
            <View style={[notifyStyles.tagWrap, { backgroundColor: TAG_STYLES[category].bg }]}>
              <Text style={[notifyStyles.tagText, { color: TAG_STYLES[category].text }]}>
                {t(CATEGORY_LABEL_KEYS[category] as any)}
              </Text>
            </View>
          )}
          <Text style={[notifyStyles.itemTitle, unread && notifyStyles.itemTitleUnread]} numberOfLines={2}>
            {item.templateNickname}：{formatNotifyContent(item)}
          </Text>
        </View>
        <View style={notifyStyles.itemRow}>
          <Text style={notifyStyles.itemTime}>{formatNotifyDate(item.createTime)}</Text>
          <View style={[notifyStyles.actionBtn, isPrimaryAction && notifyStyles.actionBtnPrimary]}>
            <Text
              style={[
                notifyStyles.actionBtnText,
                isPrimaryAction && notifyStyles.actionBtnTextPrimary,
              ]}
            >
              {actionText}
            </Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}
