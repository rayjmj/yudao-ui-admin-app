/**
 * Metro bundler 配置
 * - 保证 projectRoot 为本仓库，避免解析到其他项目路径
 * - 鸿蒙 RNOH：若使用 codegen-harmony，需在此或 harmony 侧补充 RNOH 所需配置，见 docs/RNOH_GITEE_README.md
 */
const path = require('path');

const projectRoot = __dirname;

module.exports = {
  projectRoot,
  watchFolders: [projectRoot],
  resolver: {
    nodeModulesPaths: [path.resolve(projectRoot, 'node_modules')],
    platforms: ['ios', 'android', 'harmony', 'native'],
  },
};
