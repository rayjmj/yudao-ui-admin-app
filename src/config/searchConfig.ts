/**
 * 全局搜索 - 动态分类配置
 * 根据 App 内全部功能模块定义可搜索范围
 */
export interface SearchCategory {
  key: string;
  label: string;
  /** 是否支持关键词搜索（有 API 或可客户端过滤） */
  searchable: boolean;
  /** 跳转路由（无关键词时快捷入口） */
  route?: string;
}

/** App 内功能模块 → 搜索分类（与工作台、通讯录等保持一致） */
export const SEARCH_CATEGORIES: SearchCategory[] = [
  { key: 'all', label: '全部', searchable: true },
  { key: 'contacts', label: '联系人', searchable: true, route: '/(tabs)/contacts' },
  { key: 'approval', label: '审批', searchable: true, route: '/approval' },
  { key: 'report', label: '汇报', searchable: true, route: '/report' },
  { key: 'meeting', label: '会议室', searchable: true, route: '/meeting' },
  { key: 'attendance', label: '打卡', searchable: false, route: '/attendance' },
  { key: 'cloud', label: '企业云盘', searchable: false, route: '/cloud' },
];
