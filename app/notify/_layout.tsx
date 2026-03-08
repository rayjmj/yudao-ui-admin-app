import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** 与聊天页 room/[roomId] 一致的自定义 Header（无系统白底） */
function NotifyHeader({ title }: { title?: string }) {
  const router = useAppRouter();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.headerWrap, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          activeOpacity={0.5}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={styles.headerBack}
        >
          <Text style={styles.headerBackIcon}>{'‹'}</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {title ?? ''}
        </Text>
        <View style={styles.headerBack} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerWrap: {
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E0E0E0',
  },
  headerBack: {
    width: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerBackIcon: {
    fontSize: 32,
    lineHeight: 34,
    color: '#333',
    fontWeight: '300',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '600',
    color: '#333',
  },
});

export default function NotifyLayout() {
  const { t } = useTranslation();
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen
        name="index"
        options={{
          headerShown: true,
          header: () => <NotifyHeader title={t('notify.title')} />,
        }}
      />
      <Stack.Screen
        name="detail/[id]"
        options={{
          headerShown: true,
          header: () => <NotifyHeader title={t('notify.detailTitle')} />,
        }}
      />
    </Stack>
  );
}
