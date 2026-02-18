/**
 * 注入 Android Maven 仓库（阿里云推送 aliyun-react-native-push 依赖）
 * prebuild 时会自动添加到 android/build.gradle
 */
const { withProjectBuildGradle } = require('@expo/config-plugins');

const REPOS_TO_ADD = `    maven { url 'https://maven.aliyun.com/nexus/content/repositories/releases/' }
    maven { url 'https://developer.huawei.com/repo/' }
    maven { url 'https://developer.hihonor.com/repo' }`;

function withAndroidMavenRepositories(config) {
  return withProjectBuildGradle(config, (config) => {
    let contents = config.modResults.contents;
    if (contents.includes('maven.aliyun.com/nexus/content/repositories/releases')) {
      return config;
    }
    // 在 maven { url 'https://www.jitpack.io' } 后插入
    const jitpackLine = "maven { url 'https://www.jitpack.io' }";
    const insertAfter = jitpackLine + '\n    // 阿里云推送 SDK（aliyun-react-native-push 依赖）\n' + REPOS_TO_ADD;
    contents = contents.replace(jitpackLine, insertAfter);
    config.modResults.contents = contents;
    return config;
  });
}

module.exports = withAndroidMavenRepositories;
