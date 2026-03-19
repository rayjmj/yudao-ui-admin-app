/**
 * expo-sqlite shim for HarmonyOS
 * HarmonyOS 端不使用 expo-sqlite（改用 localDb.harmony.ts 的 AsyncStorage 回退）
 * 此 shim 仅防止 Metro 在 harmony 平台解析 expo-sqlite 时报错
 */

function notAvailable() {
  throw new Error('expo-sqlite is not available on HarmonyOS');
}

module.exports = {
  openDatabaseAsync: notAvailable,
  openDatabaseSync: notAvailable,
  deleteDatabaseAsync: notAvailable,
  deleteDatabaseSync: notAvailable,
  SQLiteDatabase: function () {},
};
