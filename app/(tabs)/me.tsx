import { StyleSheet, Pressable, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Text, View } from '@/components/Themed';
import { Theme } from '@/constants/theme';
import { clearAuth, isLoggedIn } from '@/src/store/auth';

export default function MeScreen() {
  const router = useRouter();

  const handleLogout = () => {
    Alert.alert('确认退出', '确定要退出登录吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '退出',
        style: 'destructive',
        onPress: async () => {
          // clearAuth() 触发 subscribeAuth → tabs 布局自动 Redirect 到登录页
          await clearAuth();
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>我</Text>
      <Text style={styles.subtitle}>个人设置与账号</Text>
      {isLoggedIn() && (
        <>
          <Pressable style={styles.menuBtn} onPress={() => router.push('/notify')}>
            <Text style={styles.menuText}>站内信</Text>
          </Pressable>
          <Pressable style={styles.logoutBtn} onPress={handleLogout}>
          <Text style={styles.logoutText}>退出登录</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    opacity: 0.7,
    marginBottom: 24,
  },
  menuBtn: {
    marginTop: 8,
    paddingVertical: 12,
    paddingHorizontal: 24,
    backgroundColor: Theme.bgPage,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Theme.border,
  },
  menuText: {
    fontSize: 16,
    color: Theme.text,
  },
  logoutBtn: {
    marginTop: 16,
    paddingVertical: 12,
    paddingHorizontal: 24,
    backgroundColor: Theme.bgPage,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Theme.textSecondary,
  },
  logoutText: {
    fontSize: 16,
    color: Theme.textSecondary,
  },
});
