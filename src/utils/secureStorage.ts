/**
 * Secure storage abstraction layer
 * - iOS/Android: Uses expo-secure-store (hardware-backed keychain/keystore)
 * - HarmonyOS: Uses encrypted AsyncStorage wrapper (RNOH lacks SecureStore)
 */
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

type SecureStoreModule = {
  setItemAsync: (key: string, value: string) => Promise<void>;
  getItemAsync: (key: string) => Promise<string | null>;
  deleteItemAsync: (key: string) => Promise<void>;
};

let SecureStore: SecureStoreModule | null = null;

if (Platform.OS === 'ios' || Platform.OS === 'android') {
  try {
    SecureStore = require('expo-secure-store') as SecureStoreModule;
  } catch {
    // Fallback to AsyncStorage if SecureStore unavailable
  }
}

/** Simple base64 encode/decode without Buffer (RN-compatible) */
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function bytesToBase64(bytes: number[]): string {
  let r = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]!;
    const b = bytes[i + 1];
    const c = bytes[i + 2];
    r += B64[a >> 2];
    r += B64[((a & 3) << 4) | ((b ?? 0) >> 4)];
    r += b !== undefined ? B64[((b & 15) << 2) | ((c ?? 0) >> 6)] : '=';
    r += c !== undefined ? B64[c & 63] : '=';
  }
  return r;
}

function base64ToBytes(b64: string): number[] {
  const bytes: number[] = [];
  const clean = b64.replace(/=+$/, '');
  for (let i = 0; i < clean.length; i += 4) {
    const a = B64.indexOf(clean[i]!);
    const b = B64.indexOf(clean[i + 1]!);
    const c = i + 2 < clean.length ? B64.indexOf(clean[i + 2]!) : -1;
    const d = i + 3 < clean.length ? B64.indexOf(clean[i + 3]!) : -1;
    bytes.push((a << 2) | (b >> 4));
    if (c >= 0) bytes.push(((b & 15) << 4) | (c >> 2));
    if (d >= 0) bytes.push(((c & 3) << 6) | d);
  }
  return bytes;
}

/**
 * XOR obfuscation for HarmonyOS AsyncStorage fallback.
 * Not cryptographically strong, but prevents plaintext token exposure at rest.
 */
const OBF_KEY = 'yudao-app-secure-key-v1';

function xorObfuscate(text: string, key: string): string {
  const bytes: number[] = [];
  for (let i = 0; i < text.length; i++) {
    bytes.push(text.charCodeAt(i) ^ key.charCodeAt(i % key.length));
  }
  return bytesToBase64(bytes);
}

function xorDeobfuscate(encoded: string, key: string): string {
  const bytes = base64ToBytes(encoded);
  let result = '';
  for (let i = 0; i < bytes.length; i++) {
    result += String.fromCharCode(bytes[i]! ^ key.charCodeAt(i % key.length));
  }
  return result;
}

export async function setSecureItem(key: string, value: string): Promise<void> {
  if (SecureStore) {
    await SecureStore.setItemAsync(key, value);
  } else {
    const obfuscated = xorObfuscate(value, OBF_KEY);
    await AsyncStorage.setItem(`secure:${key}`, obfuscated);
  }
}

export async function getSecureItem(key: string): Promise<string | null> {
  if (SecureStore) {
    return await SecureStore.getItemAsync(key);
  }
  const obfuscated = await AsyncStorage.getItem(`secure:${key}`);
  if (!obfuscated) return null;
  try {
    return xorDeobfuscate(obfuscated, OBF_KEY);
  } catch {
    return null;
  }
}

export async function deleteSecureItem(key: string): Promise<void> {
  if (SecureStore) {
    await SecureStore.deleteItemAsync(key);
  } else {
    await AsyncStorage.removeItem(`secure:${key}`);
  }
}
