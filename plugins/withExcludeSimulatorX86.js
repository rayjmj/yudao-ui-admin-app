/**
 * Expo Config Plugin: Apple Silicon Mac 上排除模拟器 x86_64 架构
 *
 * Xcode 26 (Swift 6.2) 在 x86_64 模拟器切片构建时，混合 C/Swift 模块
 * 的 -import-underlying-module 机制存在兼容性问题（如 expo-sqlite）。
 * Apple Silicon 设备无需 x86_64 模拟器切片，直接排除即可。
 */
const { withXcodeProject } = require('@expo/config-plugins');

function withExcludeSimulatorX86(config) {
  return withXcodeProject(config, (config) => {
    const project = config.modResults;
    const configurations = project.pbxXCBuildConfigurationSection();

    for (const key in configurations) {
      const buildSettings = configurations[key].buildSettings;
      if (!buildSettings) continue;
      buildSettings['"EXCLUDED_ARCHS[sdk=iphonesimulator*]"'] = 'x86_64';
    }

    return config;
  });
}

module.exports = withExcludeSimulatorX86;
