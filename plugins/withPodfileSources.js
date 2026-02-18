/**
 * 持久化 Podfile 的 CocoaPods 源（AlicloudPush 等依赖需要）
 */
const { withPodfile } = require('@expo/config-plugins');
const { mergeContents } = require('@expo/config-plugins/build/utils/generateCode');

const SOURCES = `source 'https://cdn.cocoapods.org/'
source 'https://github.com/aliyun/aliyun-specs.git'
`;

function withPodfileSources(config) {
  return withPodfile(config, async (config) => {
    let contents = config.modResults.contents;

    if (!contents.includes("source 'https://github.com/aliyun/aliyun-specs.git'")) {
      const sourcesResult = mergeContents({
        src: contents,
        newSrc: SOURCES.trim(),
        tag: 'podfile-sources',
        anchor: /^require File\.join/,
        offset: 0,
        comment: '#',
      });
      if (sourcesResult.didMerge) contents = sourcesResult.contents;
    }

    config.modResults.contents = contents;
    return config;
  });
}

module.exports = withPodfileSources;
