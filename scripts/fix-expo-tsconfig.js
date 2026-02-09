/**
 * 修复 node_modules 里 Expo 包 tsconfig 引用不存在的 expo-module-scripts/tsconfig.base 导致的 IDE 报错
 * 在 postinstall 时运行，将 extends 改为 expo/tsconfig.base，并补全 declaration
 */
const fs = require('fs');
const path = require('path');

const nodeModules = path.join(__dirname, '..', 'node_modules');
if (!fs.existsSync(nodeModules)) return;

function fixTsconfig(dir) {
  const file = path.join(dir, 'tsconfig.json');
  if (!fs.existsSync(file)) return;
  let content = fs.readFileSync(file, 'utf8');
  if (!content.includes('expo-module-scripts/tsconfig.base')) return;
  content = content.replace(
    /"extends"\s*:\s*"expo-module-scripts\/tsconfig\.base"/g,
    '"extends": "expo/tsconfig.base"'
  );
  content = content.replace(/expo-module-scripts\/tsconfig\.base/g, 'expo/tsconfig.base');
  try {
    const parsed = JSON.parse(content);
    if (parsed.compilerOptions?.emitDeclarationOnly && !parsed.compilerOptions?.declaration) {
      parsed.compilerOptions.declaration = true;
      content = JSON.stringify(parsed, null, 2);
    }
  } catch (_) {}
  fs.writeFileSync(file, content, 'utf8');
}

function walk(d) {
  try {
    const names = fs.readdirSync(d);
    for (const name of names) {
      if (name === 'node_modules') continue;
      const full = path.join(d, name);
      const stat = fs.statSync(full);
      if (stat.isDirectory()) {
        fixTsconfig(full);
        walk(full);
      }
    }
  } catch (_) {}
}

walk(nodeModules);
console.log('[fix-expo-tsconfig] done');
