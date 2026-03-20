const path = require('path');
const fs = require('fs');

/**
 * Metro bundler（Expo / 鸿蒙 RNOH 共用）
 *
 * 根因说明（鸿蒙曾出现大量「打补丁」问题）：
 * 1. 用 Babel 把 `react-native/Libraries/*` 改成绝对路径后，Metro 无法再按 `.ios.js` / `.harmony.js` 等平台后缀解析，
 *    导致 Platform、legacySendAccessibilityEvent 等只有平台文件、无无后缀入口的模块反复报错。
 * 2. `nodeModulesPaths` 只锁单一目录时，会破坏从深层 node_modules 向上的层级解析。
 *
 * 策略：在 **本文件唯一入口** `resolveRequest` 里统一处理 `react-native/Libraries/*`（按 platform 试全后缀），
 * 再处理 `@/`、`shims`，最后交给 `createHarmonyMetroConfig`。
 */
let baseConfig;
/** 来自 createHarmonyMetroConfig / getDefaultConfig 的原始 resolveRequest，须最后委托给它 */
let upstreamResolveRequest = null;

try {
  // eslint-disable-next-line import/no-extraneous-dependencies
  const { createHarmonyMetroConfig } = require('@react-native-oh/react-native-harmony/metro.config');
  baseConfig = createHarmonyMetroConfig({
    reactNativeHarmonyPackageName: '@react-native-oh/react-native-harmony',
  });
  upstreamResolveRequest = baseConfig.resolver?.resolveRequest ?? null;
} catch (e) {
  const { getDefaultConfig } = require('expo/metro-config');
  baseConfig = getDefaultConfig(__dirname);
  upstreamResolveRequest = baseConfig.resolver?.resolveRequest ?? null;
}

const metroResolverResolve = require('metro-resolver').resolve;

const projectRoot = __dirname;
const shimsDir = path.resolve(projectRoot, 'shims');

function resolveShim(moduleName) {
  const candidates = [
    path.resolve(shimsDir, moduleName + '.js'),
    path.resolve(shimsDir, moduleName, 'index.js'),
  ];
  const parts = moduleName.split('/');
  if (parts.length >= 2 && parts[0].startsWith('@')) {
    candidates.push(path.resolve(shimsDir, moduleName + '.js'));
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

function getReactNativePackageRoot() {
  try {
    return path.dirname(require.resolve('react-native/package.json', { paths: [projectRoot] }));
  } catch {
    return path.join(projectRoot, 'node_modules', 'react-native');
  }
}

function platformSuffixOrder(platform) {
  const pl = platform == null || platform === '' ? 'harmony' : platform;
  if (pl === 'harmony') {
    return ['.harmony.js', '.native.js', '.js', '.ios.js', '.android.js', '.tsx', '.ts'];
  }
  if (pl === 'ios') {
    return ['.ios.js', '.native.js', '.js', '.tsx', '.ts'];
  }
  if (pl === 'android') {
    return ['.android.js', '.native.js', '.js', '.tsx', '.ts'];
  }
  return ['.js', '.native.js', '.ios.js', '.android.js', '.harmony.js', '.tsx', '.ts'];
}

function indexSuffixOrder(platform) {
  const pl = platform == null || platform === '' ? 'harmony' : platform;
  if (pl === 'harmony') {
    return ['index.harmony.js', 'index.js', 'index.ios.js', 'index.android.js'];
  }
  if (pl === 'ios') {
    return ['index.ios.js', 'index.js'];
  }
  if (pl === 'android') {
    return ['index.android.js', 'index.js'];
  }
  return ['index.js', 'index.ios.js', 'index.android.js'];
}

function trySourceFile(p) {
  if (fs.existsSync(p) && fs.statSync(p).isFile()) {
    return { type: 'sourceFile', filePath: p };
  }
  return null;
}

/**
 * 解析逻辑路径 `react-native/Libraries/...`（无扩展名）
 */
function resolveReactNativeLibrariesSpecifier(specifier, platform) {
  if (!specifier.startsWith('react-native/Libraries/')) {
    return null;
  }
  const rel = specifier.slice('react-native/'.length);
  const base = path.join(getReactNativePackageRoot(), rel);
  return resolveBasePathWithoutExtension(base, platform);
}

/**
 * 对「已落在磁盘上的路径、且无扩展名」尝试平台后缀（用于兜底绝对路径 import）
 */
function resolveBasePathWithoutExtension(absBase, platform) {
  for (const ext of platformSuffixOrder(platform)) {
    const hit = trySourceFile(absBase + ext);
    if (hit) {
      return hit;
    }
  }
  for (const idx of indexSuffixOrder(platform)) {
    const hit = trySourceFile(path.join(absBase, idx));
    if (hit) {
      return hit;
    }
  }
  return null;
}

/** tsconfig paths: `@/*` -> 项目根下相对路径，须补扩展名 */
function resolveAtPathAlias(moduleName) {
  let rel = null;
  if (moduleName.startsWith('@/')) {
    rel = moduleName.slice(2);
  } else if (moduleName.startsWith('@src/')) {
    rel = path.join('src', moduleName.slice('@src/'.length));
  }
  if (rel == null) {
    return null;
  }
  const absBase = path.resolve(projectRoot, rel);
  const candidates = [
    absBase,
    absBase + '.tsx',
    absBase + '.ts',
    absBase + '.jsx',
    absBase + '.js',
    path.join(absBase, 'index.tsx'),
    path.join(absBase, 'index.ts'),
    path.join(absBase, 'index.jsx'),
    path.join(absBase, 'index.js'),
  ];
  for (const p of candidates) {
    const hit = trySourceFile(p);
    if (hit) {
      return hit;
    }
  }
  return null;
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
    // 不要覆盖为单一 nodeModulesPaths：会破坏从各层 node_modules 向上的解析（官方 hierarchical lookup）
    resolveRequest: (context, moduleName, platform) => {
      // 0a. 逻辑路径 react-native/Libraries/*（保持字符串形式，便于按平台选 .ios/.harmony 等）
      if (typeof moduleName === 'string' && moduleName.startsWith('react-native/Libraries/')) {
        const rn = resolveReactNativeLibrariesSpecifier(moduleName, platform);
        if (rn) {
          return rn;
        }
      }

      // 0b. 历史遗留：若依赖仍是「绝对路径且指向 react-native/Libraries、无扩展名」，按平台补后缀
      if (typeof moduleName === 'string' && path.isAbsolute(moduleName)) {
        const norm = path.normalize(moduleName);
        const libRoot = path.join(getReactNativePackageRoot(), 'Libraries');
        const noExt = norm.replace(/\.(tsx|ts|jsx|js)$/i, '');
        if (noExt === libRoot || noExt.startsWith(libRoot + path.sep)) {
          const hit = resolveBasePathWithoutExtension(noExt, platform);
          if (hit) {
            return hit;
          }
        }
      }

      // 1. @/ / @src/
      const atResolved = resolveAtPathAlias(moduleName);
      if (atResolved) {
        return atResolved;
      }

      // 2. harmony + shims
      if (platform === 'harmony' && hasShim(moduleName)) {
        return { type: 'sourceFile', filePath: resolveShim(moduleName) };
      }

      // 3. 委托给上游（RNOH：react-native → react-native-harmony 等；Expo：自带解析链）
      if (upstreamResolveRequest) {
        return upstreamResolveRequest(context, moduleName, platform);
      }
      return metroResolverResolve(context, moduleName, platform);
    },
  },
};
