/**
 * Metro bundler 配置（RN 0.72 + HarmonyOS RNOH）
 *
 * 重要：RN 0.72 的 CLI 自带默认 Metro 配置（sourceExts / platforms / resolver 等），
 * 不需要也不应该使用 @react-native/metro-config（那是 RN 0.75+ 的包）。
 * 这里只需导出增量覆盖项，CLI 会自动合并到默认配置上。
 */
const path = require('path');
const fs = require('fs');
const {
  createHarmonyMetroConfig,
} = require('@react-native-oh/react-native-harmony/metro.config');

const projectRoot = __dirname;
const shimsDir = path.resolve(projectRoot, 'shims');

const harmonyConfig = createHarmonyMetroConfig({
  reactNativeHarmonyPackageName: '@react-native-oh/react-native-harmony',
});

const harmonyResolveRequest = harmonyConfig.resolver?.resolveRequest;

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
  transformer: {
    ...harmonyConfig.transformer,
    getTransformOptions: async () => ({
      transform: {
        experimentalImportSupport: false,
        inlineRequires: true,
      },
    }),
  },
  resolver: {
    ...harmonyConfig.resolver,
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
