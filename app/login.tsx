import React, { useState, useRef } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Theme, rpx } from '@/constants/theme';
import { login } from '@/src/services/auth';
import { saveAuth, isLoggedIn } from '@/src/store/auth';
import { registerForPushNotificationsAsync } from '@/src/utils/notificationSetup';

export default function LoginScreen() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const submittingRef = useRef(false);

  React.useEffect(() => {
    if (isLoggedIn()) {
      router.replace('/(tabs)');
    }
  }, [router]);

  const handleLogin = async () => {
    const u = username.trim();
    if (!u) {
      Alert.alert('提示', '请输入账号');
      return;
    }
    if (!password) {
      Alert.alert('提示', '请输入密码');
      return;
    }
    if (submittingRef.current) return;
    submittingRef.current = true;
    setLoading(true);
    try {
      const res = await login({ username: u, password });
      await saveAuth({
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
        tenantId: res.tenantId,
        userId: res.userId,
      });
      registerForPushNotificationsAsync();
      router.replace('/(tabs)');
    } catch (e) {
      const raw = e instanceof Error ? e.message : '登录失败';
      const msg =
        raw === 'Network request failed'
          ? '无法连接后台，请确认：\n1. 已配置 .env 中 EXPO_PUBLIC_API_BASE_URL 为后台地址\n2. Android 模拟器请用本机 IP（如 http://192.168.x.x:48080）\n3. 后台服务已启动'
          : raw;
      Alert.alert('登录失败', msg);
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  return (
    <View style={styles.page}>
      <View style={styles.header}>
        <View style={styles.logoWrap}>
          <Text style={styles.logo}>企</Text>
        </View>
        <Text style={styles.title}>芋道 App</Text>
        <Text style={styles.subtitle}>与后台统一账号，安全可靠</Text>
      </View>
      <View style={styles.form}>
        <View style={styles.formItem}>
          <TextInput
            style={styles.input}
            placeholder="请输入账号"
            placeholderTextColor={Theme.textPlaceholder}
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            editable={!loading}
          />
        </View>
        <View style={styles.formItem}>
          <TextInput
            style={styles.input}
            placeholder="请输入密码"
            placeholderTextColor={Theme.textPlaceholder}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            editable={!loading}
          />
        </View>
        <Pressable style={styles.btnLogin} onPress={handleLogin} disabled={loading}>
          {loading ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.btnLoginText}>登录</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: Theme.bgPage,
    justifyContent: 'center',
    paddingHorizontal: rpx(48),
  },
  header: { alignItems: 'center', marginBottom: rpx(80) },
  logoWrap: {
    width: rpx(128),
    height: rpx(128),
    borderRadius: rpx(24),
    backgroundColor: Theme.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: rpx(32),
  },
  logo: { fontSize: rpx(72), color: '#fff', fontWeight: 'bold' },
  title: { fontSize: rpx(40), fontWeight: '600', color: Theme.textPrimary, marginBottom: rpx(16) },
  subtitle: { fontSize: rpx(26), color: Theme.textSecondary },
  form: {},
  formItem: { marginBottom: rpx(24) },
  input: {
    height: rpx(88),
    borderRadius: rpx(8),
    backgroundColor: Theme.bgWhite,
    paddingHorizontal: rpx(32),
    fontSize: rpx(30),
    color: Theme.textPrimary,
  },
  btnLogin: {
    height: rpx(88),
    borderRadius: rpx(8),
    backgroundColor: Theme.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: rpx(48),
  },
  btnLoginText: { fontSize: rpx(32), color: '#fff', fontWeight: '600' },
});
