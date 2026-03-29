/**
 * 鸿蒙开发配置
 * 由 scripts/get-local-ip.sh 自动生成
 */
export interface HarmonyDevConfig {
  /** 本机 IP 地址 */
  hostIP: string;
  /** 生成时间 */
  generatedAt: string;
}

/**
 * 获取鸿蒙开发配置
 * 如果配置文件不存在，返回默认配置
 */
export function getHarmonyDevConfig(): HarmonyDevConfig {
  try {
    // 尝试加载配置文件
    const config = require('./harmony-dev.json') as HarmonyDevConfig;
    return config;
  } catch (e) {
    // 配置文件不存在，返回默认配置
    if (__DEV__) console.warn('[HarmonyDevConfig] Config file not found, using default');
    return {
      hostIP: 'localhost',
      generatedAt: new Date().toISOString(),
    };
  }
}

/**
 * 替换 URL 中的 10.0.2.2 为实际 IP
 */
export function replaceHarmonyIP(url: string): string {
  if (!url.includes('10.0.2.2')) {
    return url;
  }

  const config = getHarmonyDevConfig();
  const newUrl = url.replace('10.0.2.2', config.hostIP);

  if (__DEV__) {
    console.log('[HarmonyDevConfig] Replaced URL:', {
      original: url,
      replaced: newUrl,
      hostIP: config.hostIP,
    });
  }

  return newUrl;
}
