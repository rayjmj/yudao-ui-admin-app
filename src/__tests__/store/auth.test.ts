/**
 * Tests for src/store/auth.ts — token storage and refresh logic
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

// Must import after mocks are set up
import {
  initAuthFromStorage,
  saveAuth,
  updateTokens,
  clearAuth,
  getToken,
  getRefreshToken,
  getTenantId,
  getUserId,
  isLoggedIn,
  subscribeAuth,
} from '@/src/store/auth';

beforeEach(async () => {
  jest.clearAllMocks();
  (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
  (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);
  (AsyncStorage.removeItem as jest.Mock).mockResolvedValue(undefined);
  (SecureStore.getItemAsync as jest.Mock).mockResolvedValue(null);
  (SecureStore.setItemAsync as jest.Mock).mockResolvedValue(undefined);
  (SecureStore.deleteItemAsync as jest.Mock).mockResolvedValue(undefined);
  await clearAuth();
});

describe('auth store', () => {
  it('starts with no token', () => {
    expect(getToken()).toBeNull();
    expect(getRefreshToken()).toBeNull();
    expect(isLoggedIn()).toBe(false);
  });

  it('saveAuth stores tokens and notifies listeners', async () => {
    const listener = jest.fn();
    const unsub = subscribeAuth(listener);

    await saveAuth({
      accessToken: 'access-123',
      refreshToken: 'refresh-456',
      tenantId: '1',
      userId: 42,
    });

    expect(getToken()).toBe('access-123');
    expect(getRefreshToken()).toBe('refresh-456');
    expect(getTenantId()).toBe('1');
    expect(getUserId()).toBe(42);
    expect(isLoggedIn()).toBe(true);
    expect(listener).toHaveBeenCalled();

    unsub();
  });

  it('updateTokens updates only tokens', async () => {
    await saveAuth({
      accessToken: 'old-access',
      refreshToken: 'old-refresh',
      tenantId: '1',
      userId: 42,
    });

    await updateTokens('new-access', 'new-refresh');

    expect(getToken()).toBe('new-access');
    expect(getRefreshToken()).toBe('new-refresh');
    expect(getTenantId()).toBe('1');
    expect(getUserId()).toBe(42);
  });

  it('clearAuth clears everything and notifies', async () => {
    await saveAuth({
      accessToken: 'access-123',
      refreshToken: 'refresh-456',
      tenantId: '1',
      userId: 42,
    });

    const listener = jest.fn();
    const unsub = subscribeAuth(listener);

    await clearAuth();

    expect(getToken()).toBeNull();
    expect(getRefreshToken()).toBeNull();
    expect(getTenantId()).toBeNull();
    expect(getUserId()).toBeNull();
    expect(isLoggedIn()).toBe(false);
    expect(listener).toHaveBeenCalled();

    unsub();
  });

  it('initAuthFromStorage restores from secure storage', async () => {
    (SecureStore.getItemAsync as jest.Mock).mockImplementation((key: string) => {
      if (key === 'yudao_token') return Promise.resolve('restored-token');
      if (key === 'yudao_refresh_token') return Promise.resolve('restored-refresh');
      return Promise.resolve(null);
    });
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
      JSON.stringify({ tenantId: '5', userId: 99 })
    );

    await initAuthFromStorage();

    expect(getToken()).toBe('restored-token');
    expect(getRefreshToken()).toBe('restored-refresh');
    expect(getTenantId()).toBe('5');
    expect(getUserId()).toBe(99);
  });

  it('initAuthFromStorage handles missing token gracefully', async () => {
    (SecureStore.getItemAsync as jest.Mock).mockResolvedValue(null);

    await initAuthFromStorage();

    expect(getToken()).toBeNull();
    expect(isLoggedIn()).toBe(false);
  });

  it('subscribeAuth returns working unsubscribe function', async () => {
    const listener = jest.fn();
    const unsub = subscribeAuth(listener);

    await saveAuth({ accessToken: 'a' });
    expect(listener).toHaveBeenCalledTimes(1);

    unsub();
    await saveAuth({ accessToken: 'b' });
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
