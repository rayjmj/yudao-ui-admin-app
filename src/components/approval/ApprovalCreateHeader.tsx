import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { approvalCreateStyles as styles } from '@/src/features/approval/createStyles';

type Props = {
  title: string;
  onBack: () => void;
  paddingTop: number;
};

export function ApprovalCreateHeader({ title, onBack, paddingTop }: Props) {
  return (
    <View style={[styles.navWrapper, { paddingTop }]}>
      <View style={styles.navBar}>
        <Pressable onPress={onBack} style={styles.navLeft}>
          <Text style={styles.navBackIcon}>{'‹'}</Text>
        </Pressable>
        <Text style={styles.navTitle} numberOfLines={1}>
          {title}
        </Text>
        <View style={styles.navRight} />
      </View>
    </View>
  );
}
