import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { approvalDetailStyles as styles } from './ApprovalDetailStyles';

type Props = {
  onBack: () => void;
};

export function ApprovalDetailHeader({ onBack }: Props) {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  return (
    <>
      <View style={[styles.safeTop, { height: insets.top }]} />
      <View style={styles.header}>
        <Pressable style={styles.headerBack} onPress={onBack} hitSlop={12}>
          <Text style={styles.headerBackIcon}>{'‹'}</Text>
        </Pressable>
        <Text style={styles.headerTitle}>{t('approval.detail.title')}</Text>
        <View style={styles.headerRight} />
      </View>
    </>
  );
}
