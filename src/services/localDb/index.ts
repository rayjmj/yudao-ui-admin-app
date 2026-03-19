/**
 * LocalDb 统一入口
 *
 * Metro 会根据平台自动选择实现文件：
 *  - iOS/Android → localDb.ts (SQLite via expo-sqlite)
 *  - HarmonyOS   → localDb.harmony.ts (AsyncStorage 回退)
 */
export { localDb } from './localDb';
export type { LocalDbApi, DbConversation, DbMessage } from './types';
export {
  subscriptionToDbRow,
  dbRowToSubscription,
  messageToDbRow,
  dbRowToMessage,
} from './mappers';
