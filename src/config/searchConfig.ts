/**
 * 全局搜索 - 动态分类配置
 * 根据 App 内实际启用的功能模块动态展示 Tab
 * 通过环境变量 EXPO_PUBLIC_SEARCH_MODULES 控制（逗号分隔，如 "contacts,approval,report,meeting,attendance,cloud"），未设置则全部启用
 */
export interface SearchCategoryRaw {
  key: string;
  /** i18n key for tab label (e.g. search.categoryContacts) */
  labelKey: string;
  /** 是否支持关键词搜索（有 API 或可客户端过滤） */
  searchable: boolean;
  /** 跳转路由（无关键词时快捷入口） */
  route?: string;
  /** i18n key for 非搜索模块的说明文案（显示在快捷入口按钮下方） */
  quickEntryHintKey?: string;
}

/** 带翻译后 label / quickEntryHint 的分类（供页面使用） */
export interface SearchCategory extends SearchCategoryRaw {
  label: string;
  quickEntryHint?: string;
}

/** 全部可选模块定义（与工作台、通讯录保持一致）；label 由 getSearchCategories(t) 用 i18n 填充 */
const ALL_MODULES: SearchCategoryRaw[] = [
  { key: 'contacts', labelKey: 'search.categoryContacts', searchable: true, route: '/(tabs)/contacts' },
  { key: 'approval', labelKey: 'search.categoryApproval', searchable: true, route: '/approval' },
  { key: 'report', labelKey: 'search.categoryReport', searchable: true, route: '/report' },
  { key: 'meeting', labelKey: 'search.categoryMeeting', searchable: true, route: '/meeting' },
  { key: 'attendance', labelKey: 'search.categoryAttendance', searchable: false, route: '/attendance', quickEntryHintKey: 'search.attendanceQuickHint' },
  { key: 'cloud', labelKey: 'search.categoryCloud', searchable: false, route: '/cloud', quickEntryHintKey: 'search.cloudQuickHint' },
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

/** 动态获取搜索分类：仅包含已启用模块，首项为「全部」。需传入 t 以生成 label / quickEntryHint */
export function getSearchCategories(t: (key: string) => string): SearchCategory[] {
  try {
    const enabled = new Set(getEnabledKeys());
    const modules = ALL_MODULES.filter((m) => enabled.has(m.key));
    const allItem: SearchCategory = { key: 'all', labelKey: 'search.categoryAll', searchable: true, label: t('search.categoryAll') };
    return [
      allItem,
      ...modules.map((m) => ({
        ...m,
        label: t(m.labelKey),
        quickEntryHint: m.quickEntryHintKey ? t(m.quickEntryHintKey) : undefined,
      })),
    ];
  } catch {
    const allItem: SearchCategory = { key: 'all', labelKey: 'search.categoryAll', searchable: true, label: t('search.categoryAll') };
    return [
      allItem,
      ...ALL_MODULES.map((m) => ({
        ...m,
        label: t(m.labelKey),
        quickEntryHint: m.quickEntryHintKey ? t(m.quickEntryHintKey) : undefined,
      })),
    ];
  }
}

/** 当前启用的模块 key 列表（不含 all） */
export function getEnabledSearchScopes(): string[] {
  return getEnabledKeys();
}
