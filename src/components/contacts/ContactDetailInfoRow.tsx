import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { IconFA } from '@/src/platform/IconFA';
import { Theme } from '@/constants/theme';
import { rpx } from '@/constants/theme';
import { contactDetailStyles as styles } from '@/src/features/contacts/contactDetailStyles';

export function ContactDetailInfoRow({
  iconName,
  iconColor,
  label,
  value,
  last,
  highlight,
  onPress,
}: {
  iconName: string;
  iconColor?: string;
  label: string;
  value: string;
  last?: boolean;
  highlight?: boolean;
  onPress?: () => void;
}) {
  const iconEl = (
    <IconFA name={iconName} size={rpx(36)} color={iconColor ?? Theme.textSecondary} style={styles.infoIcon} />
  );
  const content = (
    <View style={[styles.infoRow, !last && styles.infoRowBorder]}>
      {iconEl}
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={[styles.infoValue, highlight && styles.infoValueHighlight]} numberOfLines={1}>
        {value}
      </Text>
      {onPress && <Text style={styles.infoArrow}>›</Text>}
    </View>
  );
  return onPress ? <Pressable onPress={onPress}>{content}</Pressable> : content;
}
