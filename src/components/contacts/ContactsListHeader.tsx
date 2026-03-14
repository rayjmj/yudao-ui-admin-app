import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { IconFA } from '@/src/platform/IconFA';
import { rpx } from '@/constants/theme';
import { ACCENT } from '@/src/features/contacts';
import { contactsStyles } from '@/src/features/contacts';

type ContactsListHeaderProps = {
  t: (key: string) => string;
  onSavedGroupsPress: () => void;
  onOrgStructurePress: () => void;
};

export function ContactsListHeader({
  t,
  onSavedGroupsPress,
  onOrgStructurePress,
}: ContactsListHeaderProps) {
  return (
    <View>
      <Pressable style={contactsStyles.orgRow} onPress={onSavedGroupsPress}>
        <View style={contactsStyles.orgIconWrapColored}>
          <IconFA name="comments" size={rpx(40)} color={ACCENT} />
        </View>
        <View style={contactsStyles.userInfo}>
          <Text style={contactsStyles.userName}>{t('contacts.savedGroups')}</Text>
          <Text style={contactsStyles.userMeta}>{t('contacts.savedGroupsHint')}</Text>
        </View>
      </Pressable>
      <Pressable style={contactsStyles.orgRow} onPress={onOrgStructurePress}>
        <View style={contactsStyles.orgIconWrapColored}>
          <IconFA name="sitemap" size={rpx(40)} color={ACCENT} />
        </View>
        <View style={contactsStyles.userInfo}>
          <Text style={contactsStyles.userName}>{t('contacts.orgStructure')}</Text>
          <Text style={contactsStyles.userMeta}>{t('contacts.orgStructureHint')}</Text>
        </View>
      </Pressable>
    </View>
  );
}
