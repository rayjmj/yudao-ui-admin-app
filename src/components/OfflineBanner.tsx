import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNetworkState } from '@/src/hooks/useNetworkState';

export function OfflineBanner() {
  const { isOnline } = useNetworkState();
  if (isOnline) return null;
  return (
    <View style={styles.banner}>
      <Text style={styles.text}>当前无网络连接</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: '#ff6b6b',
    paddingVertical: 6,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  text: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '500',
  },
});
