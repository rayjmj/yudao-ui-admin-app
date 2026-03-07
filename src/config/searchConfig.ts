/**
 * 全局搜索 - 动态分类配置
 * 根据 App 内实际启用的功能模块动态展示 Tab
 * 通过环境变量 EXPO_PUBLIC_SEARCH_MODULES 控制（逗号分隔，如 "contacts,approval,report,meeting,attendance,cloud"），未设置则全部启用
 */
export interface SearchCategory {
  key: string;
  label: string;
  /** 是否支持关键词搜索（有 API 或可客户端过滤） */
  searchable: boolean;
  /** 跳转路由（无关键词时快捷入口） */
  route?: string;
  /** 非搜索模块的说明文案（显示在快捷入口按钮下方） */
  quickEntryHint?: string;
}

/** 全部可选模块定义（与工作台、通讯录保持一致） */
const ALL_MODULES: SearchCategory[] = [
  { key: 'contacts', label: '联系人', searchable: true, route: '/(tabs)/contacts' },
  { key: 'approval', label: '审批', searchable: true, route: '/approval' },
  { key: 'report', label: '汇报', searchable: true, route: '/report' },
  { key: 'meeting', label: '会议室', searchable: true, route: '/meeting' },
  { key: 'attendance', label: '打卡', searchable: false, route: '/attendance', quickEntryHint: '打卡记录请在打卡页按日期查看' },
  { key: 'cloud', label: '企业云盘', searchable: false, route: '/cloud', quickEntryHint: '云盘暂不支持全局搜索，进入云盘后浏览文件' },
];

function getEnabledModuleKeys(): string[] {
  try {
    const env = (typeof process !== 'undefined' && process?.env?.EXPO_PUBLIC_SEARCH_MODULES) || '';
    if (!env || !String(env).trim()) return ALL_MODULES.map((m) => m.key);
    return String(env).split(',').map((k) => k.trim()).filter(Boolean);
  } catch {
    return ALL_MODULES.map((m) => m.key);
  }
}

function getEnabledKeys(): string[] {
  const keys = getEnabledModuleKeys();
  return keys.length > 0 ? keys : ALL_MODULES.map((m) => m.key);
}

/** 动态获取搜索分类：仅包含已启用模块，首项为「全部」 */
export function getSearchCategories(): SearchCategory[] {
  try {
    const enabled = new Set(getEnabledKeys());
    const modules = ALL_MODULES.filter((m) => enabled.has(m.key));
    return [{ key: 'all', label: '全部', searchable: true }, ...modules];
  } catch {
    return [{ key: 'all', label: '全部', searchable: true }, ...ALL_MODULES];
  }
}

/** 当前启用的模块 key 列表（不含 all） */
export function getEnabledSearchScopes(): string[] {
  return getEnabledKeys();
}
