import React from 'react';
import { View, Text } from 'react-native';
import { contactsStyles } from '@/src/features/contacts';

type ContactsEmptyViewProps = {
  message: string;
};

export function ContactsEmptyView({ message }: ContactsEmptyViewProps) {
  return (
    <View style={contactsStyles.emptyWrap}>
      <Text style={contactsStyles.emptyText}>{message}</Text>
    </View>
  );
}
