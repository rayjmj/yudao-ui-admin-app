import React from 'react';
import { View, ActivityIndicator } from 'react-native';
import { ACCENT } from '@/src/features/contacts';
import { contactsStyles } from '@/src/features/contacts';

export function ContactsLoadingView() {
  return (
    <View style={contactsStyles.page}>
      <View style={contactsStyles.loadingWrap}>
        <ActivityIndicator size="large" color={ACCENT} />
      </View>
    </View>
  );
}
