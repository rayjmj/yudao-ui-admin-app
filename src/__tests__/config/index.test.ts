/**
 * Tests for src/config/index.ts — URL construction and env handling
 */
import { Platform } from 'react-native';

// Save original env
const originalEnv = { ...process.env };

beforeEach(() => {
  jest.resetModules();
  process.env = { ...originalEnv };
});

afterAll(() => {
  process.env = originalEnv;
});

describe('config', () => {
  it('API_BASE_URL appends /admin-api suffix', () => {
    process.env.EXPO_PUBLIC_API_BASE_URL = 'http://localhost:48080';
    const { config } = require('@/src/config/index');
    expect(config.API_BASE_URL).toContain('/admin-api');
  });

  it('does not double-append /admin-api', () => {
    process.env.EXPO_PUBLIC_API_BASE_URL = 'http://localhost:48080/admin-api';
    const { config } = require('@/src/config/index');
    const matches = config.API_BASE_URL.match(/admin-api/g);
    expect(matches).toHaveLength(1);
  });

  it('TENCENT_MAP_KEY is empty when env not set', () => {
    delete process.env.EXPO_PUBLIC_TENCENT_MAP_KEY;
    const { config } = require('@/src/config/index');
    expect(config.TENCENT_MAP_KEY).toBe('');
  });

  it('uses development default when no env set', () => {
    delete process.env.EXPO_PUBLIC_API_BASE_URL;
    process.env.EXPO_PUBLIC_ENV = 'development';
    const { config } = require('@/src/config/index');
    expect(config.API_BASE_URL).toContain('localhost');
  });
});
