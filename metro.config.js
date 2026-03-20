const path = require('path');
const fs = require('fs');

/**
 * Metro bundler 配置
 *
 * - 在安装了 Harmony 依赖（@react-native-oh/react-native-harmony）时：
 *   使用 RNOH 提供的 createHarmonyMetroConfig，并在 harmony 平台启用 shims 逻辑。
 * - 在纯 Expo / iOS / Android 环境下（当前这种情况）：
 *   如果找不到 Harmony 的 metro.config 包，则回退到 Expo 官方默认配置，
 *   确保不会因为缺少 Harmony 依赖而导致 Metro 直接启动失败。
 */

let baseConfig;
let harmonyResolveRequest = null;

try {
  // 首选：RNOH 提供的 Harmony 专用配置（仅在依赖存在时生效）
  // eslint-disable-next-line import/no-extraneous-dependencies
  const { createHarmonyMetroConfig } = require('@react-native-oh/react-native-harmony/metro.config');
  baseConfig = createHarmonyMetroConfig({
    reactNativeHarmonyPackageName: '@react-native-oh/react-native-harmony',
  });
  harmonyResolveRequest = baseConfig.resolver?.resolveRequest;
} catch (e) {
  // Fallback：在 iOS / Android / Web 等无 Harmony 依赖的环境，使用 Expo 默认配置
  // 这样 `npm run start` / `npm run ios` 不再依赖 Harmony 包。
  const { getDefaultConfig } = require('expo/metro-config');
  baseConfig = getDefaultConfig(__dirname);
}

const projectRoot = __dirname;
const shimsDir = path.resolve(projectRoot, 'shims');

/**
 * harmony 平台下，将 expo-* / @expo/* 重定向到 shims/ 目录的空壳模块。
 * 按优先级依次尝试：
 *   shims/<moduleName>.js
 *   shims/<moduleName>/index.js
 *   shims/<scope>/<rest>.js        （带作用域的子路径，如 @expo/vector-icons/FontAwesome）
 */
function resolveShim(moduleName) {
  const candidates = [
    path.resolve(shimsDir, moduleName + '.js'),
    path.resolve(shimsDir, moduleName, 'index.js'),
  ];
  const parts = moduleName.split('/');
  if (parts.length >= 2 && parts[0].startsWith('@')) {
    // @expo/vector-icons/FontAwesome → shims/@expo/vector-icons/FontAwesome.js
    candidates.push(path.resolve(shimsDir, moduleName + '.js'));
    // @expo/config-plugins/build/utils/generateCode → shims/@expo/config-plugins.js
    const scopedPkg = parts[0] + '/' + parts[1];
    candidates.push(path.resolve(shimsDir, scopedPkg + '.js'));
    candidates.push(path.resolve(shimsDir, scopedPkg, 'index.js'));
  }
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function hasShim(moduleName) {
  return resolveShim(moduleName) !== null;
}

module.exports = {
  ...baseConfig,
  transformer: {
    ...baseConfig.transformer,
    getTransformOptions: async () => ({
      transform: {
        experimentalImportSupport: false,
        inlineRequires: true,
      },
    }),
  },
  resolver: {
    ...baseConfig.resolver,
    nodeModulesPaths: [path.resolve(projectRoot, 'node_modules')],
    resolveRequest: (context, moduleName, platform) => {
      // 1. tsconfig @/* 路径别名 → 项目根目录相对路径
      if (moduleName.startsWith('@/')) {
        const realPath = path.resolve(projectRoot, moduleName.slice(2));
        return context.resolveRequest(context, realPath, platform);
      }

      // 2. harmony 平台：shims/ 目录有对应空壳的模块自动重定向
      if (platform === 'harmony' && hasShim(moduleName)) {
        return { type: 'sourceFile', filePath: resolveShim(moduleName) };
      }

      // 3. 其余交给 harmony 的 resolveRequest 处理
      if (harmonyResolveRequest) {
        return harmonyResolveRequest(context, moduleName, platform);
      }
      return context.resolveRequest(context, moduleName, platform);
    },
  },
};
