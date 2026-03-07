/**
 * 全局搜索服务
 * 聚合各模块搜索能力，按分类返回结果
 * 统一使用 norm 做大小写/全角匹配，兼容 Harmony 等环境
 */
import { getUserPage, type SystemUserVO } from '@/src/services/systemUser';
import { getProcessInstanceMyPage, type ProcessInstanceMyItem } from '@/src/services/bpm/processInstance';
import { getMyReportPage, getReceivedReportPage, type ReportVO } from '@/src/services/report/report';
import { getTemplateSimpleList, type ReportTemplateVO } from '@/src/services/report/template';
import { getMeetingRoomPage, type MeetingRoomVO } from '@/src/services/meeting/room';
import { getMyBookingPage, type MeetingBookingVO } from '@/src/services/meeting/booking';
import { getSimpleProcessDefinitionList } from '@/src/services/bpm/definition';
import { getEnabledSearchScopes } from '@/src/config/searchConfig';

export type SearchResultType = 'contact' | 'approval' | 'report' | 'meeting' | 'definition';

export interface SearchResultItem {
  type: SearchResultType;
  id: string | number;
  title: string;
  subtitle?: string;
  /** 跳转参数 */
  route: string;
  raw?: unknown;
  /** 与模块页面一致的图标（工作台/汇报/审批） */
  iconName?: string;
  iconColor?: string;
}

/** 与工作台、汇报、审批页面一致的图标配置 */
const MODULE_ICONS = {
  contact: { iconName: 'user-o', iconColor: '#4A90D9' },
  approval: { iconName: 'check-square-o', iconColor: '#4A90D9' },
  report: { iconName: 'list-alt', iconColor: '#4ECDC4' },
  meeting: { iconName: 'building-o', iconColor: '#7B68EE' },
  definition: { iconName: 'list-alt', iconColor: '#4A90D9' },
} as const;
const PROCESS_ICON_MAP: Record<string, { iconName: string; color: string }> = {
  attendance_leave: { iconName: 'calendar-o', color: '#4A90D9' },
  attendance_outside: { iconName: 'building-o', color: '#F5A623' },
  attendance_trip: { iconName: 'plane', color: '#7B68EE' },
  attendance_overtime: { iconName: 'clock-o', color: '#4ECDC4' },
  attendance_correction: { iconName: 'pencil-square-o', color: '#6C5CE7' },
};
const REPORT_TYPE_ICONS: Record<number, { iconName: string; color: string }> = {
  1: { iconName: 'file-text-o', color: '#4A90D9' },
  2: { iconName: 'calendar-o', color: '#4ECDC4' },
  3: { iconName: 'bar-chart-o', color: '#7B68EE' },
  4: { iconName: 'pencil-square-o', color: '#F5A623' },
  5: { iconName: 'briefcase', color: '#6C5CE7' },
  6: { iconName: 'money', color: '#26A69A' },
};
const DEFAULT_REPORT_ICON = { iconName: 'file-text-o', color: '#4A90D9' };

/** 规范化字符串用于匹配（兼容 Harmony 下 toLowerCase 异常，处理全角字符） */
function norm(s: string): string {
  const toLower = (x: string) => x.replace(/[A-Za-z]/g, (c) =>
    c >= 'A' && c <= 'Z' ? String.fromCharCode(c.charCodeAt(0) + 32) : c);
  return toLower(s.replace(/\s/g, '').replace(/[\uff01-\uff5e]/g, (c) =>
    String.fromCharCode(c.charCodeAt(0) - 0xfee0)));
}

function textIncludes(text: string, kw: string): boolean {
  return norm(text).indexOf(norm(kw)) >= 0;
}

function formatBookingTime(iso: string): string {
  try {
    const d = new Date(iso);
    const m = d.getMonth() + 1;
    const day = d.getDate();
    const h = d.getHours();
    const min = d.getMinutes();
    return `${m}/${day} ${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
  } catch {
    return '';
  }
}

function extractList<T>(res: unknown): T[] {
  if (!res) return [];
  if (Array.isArray(res)) return res as T[];
  if (typeof res !== 'object') return [];
  const r = res as Record<string, unknown>;
  for (const key of ['list', 'records', 'rows']) {
    const arr = r[key] ?? (r.data && typeof r.data === 'object' ? (r.data as Record<string, unknown>)[key] : undefined);
    if (Array.isArray(arr)) return arr as T[];
  }
  return [];
}

/** 匹配关键词（nickname/username 包含 keyword） */
function matchContact(u: SystemUserVO, kw: string): boolean {
  const nick = u.nickname || '';
  const user = u.username || '';
  return textIncludes(nick, kw) || textIncludes(user, kw);
}

/** 联系人搜索：后端 + 客户端二次过滤，确保只返回真正匹配的结果 */
async function searchContacts(keyword: string): Promise<SearchResultItem[]> {
  const kw = keyword.trim();
  if (!kw) return [];
  const res = await getUserPage({
    pageNo: 1,
    pageSize: 100,
    nickname: kw,
    status: 0,
  });
  const list = res?.list ?? [];
  const byUsername = await getUserPage({
    pageNo: 1,
    pageSize: 100,
    username: kw,
    status: 0,
  });
  const merged = new Map<number, SystemUserVO>();
  list.forEach((u) => merged.set(u.id, u));
  (byUsername?.list ?? []).forEach((u) => merged.set(u.id, u));
  const filtered = Array.from(merged.values()).filter((u) => matchContact(u, kw));
  return filtered.slice(0, 20).map((u) => ({
    type: 'contact' as const,
    id: u.id,
    title: u.nickname || u.username || '',
    subtitle: u.username && u.username !== (u.nickname || '') ? u.username : undefined,
    route: `/contact-detail/${u.id}`,
    raw: u,
    iconName: MODULE_ICONS.contact.iconName,
    iconColor: MODULE_ICONS.contact.iconColor,
  }));
}

/** 审批实例搜索：最简请求 + 客户端过滤（与已提交页一致，兼容后端 name 参数不可靠） */
async function searchApprovals(keyword: string): Promise<SearchResultItem[]> {
  const kw = keyword.trim();
  if (!kw) return [];
  const res = await getProcessInstanceMyPage({ pageNo: 1, pageSize: 100 });
  const list = res?.list ?? [];
  const su = (item: ProcessInstanceMyItem & { start_user?: { nickname?: string } }) =>
    item.startUser || item.start_user;
  const filtered = list.filter((item) => {
    const name = item.name || '';
    const nickname = su(item as ProcessInstanceMyItem & { start_user?: { nickname?: string } })?.nickname || '';
    return textIncludes(name, kw) || textIncludes(nickname, kw) || textIncludes(`${name} 发起人 ${nickname}`, kw);
  });
  const defColors = ['#4A90D9', '#F5A623', '#7B68EE', '#4ECDC4', '#6C5CE7'];
  return filtered.slice(0, 20).map((item: ProcessInstanceMyItem, idx) => {
    const key = (item as any).processDefinitionKey ?? (item as any).process_definition_key ?? '';
    const mapped = PROCESS_ICON_MAP[key];
    const icon = mapped ?? { iconName: 'list-alt', color: defColors[idx % defColors.length] };
    return {
      type: 'approval' as const,
      id: item.id,
      title: item.name || '未命名',
      subtitle: item.startUser?.nickname || item.createTime,
      route: `/approval/${item.id}`,
      raw: item,
      iconName: icon.iconName,
      iconColor: icon.color,
    };
  });
}

function flattenContentForSearch(content: Record<string, unknown> | null | undefined): string {
  if (!content || typeof content !== 'object') return '';
  const parts: string[] = [];
  const recurse = (v: unknown) => {
    if (typeof v === 'string') parts.push(v);
    else if (Array.isArray(v)) v.forEach(recurse);
    else if (v && typeof v === 'object' && !(v instanceof Date)) Object.values(v as object).forEach(recurse);
  };
  Object.values(content).forEach(recurse);
  return parts.join(' ');
}

/** 汇报搜索：模板（日报/周报等）+ 我提交 + 我收到的，匹配 标题、汇报人、模板名、部门、日期、正文内容 */
async function searchReports(keyword: string): Promise<SearchResultItem[]> {
  const kw = keyword.trim();
  if (!kw) return [];
  const [myRes, receivedRes, templates] = await Promise.all([
    getMyReportPage({ pageNo: 1, pageSize: 100 }),
    getReceivedReportPage({ pageNo: 1, pageSize: 100 }),
    getTemplateSimpleList().catch(() => [] as ReportTemplateVO[]),
  ]);
  const all: ReportVO[] = [
    ...extractList<ReportVO>(myRes),
    ...extractList<ReportVO>(receivedRes),
  ];

  // 1. 汇报模板：日报、周报、月报、自主汇报、营业报告、销售业绩 等（与汇报页图标一致）
  const templateItems = (Array.isArray(templates) ? templates : []).filter((t) =>
    textIncludes(`${t.name || ''} ${t.description || ''}`, kw)
  ).map((t: ReportTemplateVO) => {
    const icon = REPORT_TYPE_ICONS[t.type] ?? DEFAULT_REPORT_ICON;
    return {
      type: 'report' as const,
      id: `template-${t.id}`,
      title: t.name || '汇报',
      subtitle: '写汇报',
      route: `/report/create/${t.id}`,
      raw: t,
      iconName: icon.iconName,
      iconColor: icon.color,
    };
  });

  // 2. 汇报记录：兼容 templateName 与 template?.name
  const seen = new Set<number>();
  const filtered: ReportVO[] = [];
  for (const r of all) {
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    const contentStr = flattenContentForSearch(r.content);
    const tmplName = r.templateName || (r as any).template?.name || '';
    const searchable = `${r.title || ''} ${r.userNickname || ''} ${tmplName} ${r.deptName || ''} ${r.reportDate || ''} ${contentStr}`;
    if (textIncludes(searchable, kw)) filtered.push(r);
  }
  const reportItems = filtered.map((r) => {
    const tmpl = (r as any).template;
    const type = tmpl?.type ?? r.templateId;
    const icon = (type != null && REPORT_TYPE_ICONS[type]) ? REPORT_TYPE_ICONS[type] : DEFAULT_REPORT_ICON;
    return {
      type: 'report' as const,
      id: r.id,
      title: r.title || '未命名',
      subtitle: `${r.userNickname || ''} · ${r.reportDate || ''}`,
      route: `/report/detail/${r.id}`,
      raw: r,
      iconName: icon.iconName,
      iconColor: icon.color,
    };
  });

  return [...templateItems, ...reportItems].slice(0, 20);
}

/** 会议室搜索：匹配房间（名称、位置、设备、备注）+ 我的预约（会议主题、会议室、备注） */
async function searchMeetingRooms(keyword: string): Promise<SearchResultItem[]> {
  const kw = keyword.trim();
  if (!kw) return [];
  const [roomRes, bookingRes] = await Promise.all([
    getMeetingRoomPage({ pageNo: 1, pageSize: 100 }),
    getMyBookingPage({ pageNo: 1, pageSize: 50 }),
  ]);
  const roomList = extractList<MeetingRoomVO>(roomRes);
  const bookingList = extractList<MeetingBookingVO>(bookingRes);

  const getStr = (r: MeetingRoomVO & Record<string, unknown>, ...keys: string[]) => {
    for (const k of keys) {
      const v = r[k as keyof MeetingRoomVO] ?? (r as Record<string, unknown>)[k];
      if (typeof v === 'string' && v) return v;
    }
    return '';
  };

  const roomItems = roomList.filter((r) => {
    const raw = r as MeetingRoomVO & Record<string, unknown>;
    const cap = raw.capacity;
    const capStr = typeof cap === 'number' ? `${cap}人` : '';
    const searchable = [
      getStr(raw, 'name', 'roomName'),
      getStr(raw, 'location', 'roomLocation'),
      getStr(raw, 'equipment'),
      getStr(raw, 'remark'),
      capStr,
    ].join(' ');
    return textIncludes(searchable, kw);
  }).map((r: MeetingRoomVO) => ({
    type: 'meeting' as const,
    id: `room-${r.id}`,
    title: r.name || '未命名',
    subtitle: r.location || (r.capacity ? `容纳 ${r.capacity} 人` : undefined),
    route: `/meeting/book/${r.id}`,
    raw: r,
    iconName: MODULE_ICONS.meeting.iconName,
    iconColor: MODULE_ICONS.meeting.iconColor,
  }));

  const bookingItems = bookingList.filter((b) => {
    const searchable = `${b.title || ''} ${b.roomName || ''} ${b.bookerName || ''} ${b.remark || ''} 预约`;
    return textIncludes(searchable, kw);
  }).map((b: MeetingBookingVO) => ({
    type: 'meeting' as const,
    id: `booking-${b.id}`,
    title: b.title || '预约',
    subtitle: `${b.roomName || ''} · ${b.startTime ? formatBookingTime(b.startTime) : ''}`,
    route: '/meeting/my',
    raw: b,
    iconName: MODULE_ICONS.meeting.iconName,
    iconColor: MODULE_ICONS.meeting.iconColor,
  }));

  return [...roomItems, ...bookingItems].slice(0, 20);
}

/** 流程定义搜索（发起申请，客户端过滤，与审批页图标一致） */
async function searchDefinitions(keyword: string): Promise<SearchResultItem[]> {
  const kw = keyword.trim();
  const list = await getSimpleProcessDefinitionList();
  if (!Array.isArray(list)) return [];
  const filtered = kw
    ? list.filter((d) => textIncludes(d.name || '', kw))
    : list;
  const defColors = ['#4A90D9', '#F5A623', '#7B68EE', '#4ECDC4', '#6C5CE7'];
  return filtered.slice(0, 20).map((d, idx) => {
    const key = (d as any).key ?? '';
    const mapped = PROCESS_ICON_MAP[key];
    const icon = mapped ?? { iconName: 'list-alt', color: defColors[idx % defColors.length] };
    return {
      type: 'definition' as const,
      id: d.id,
      title: d.name || '未命名',
      subtitle: '发起申请',
      route: `/approval/create/${d.id}?name=${encodeURIComponent(d.name || '')}`,
      raw: d,
      iconName: icon.iconName,
      iconColor: icon.color,
    };
  });
}

export interface SearchOptions {
  keyword: string;
  scope: string; // 'all' | 'contacts' | 'approval' | 'report' | 'meeting' | 'attendance' | 'cloud'
}

export interface SearchResult {
  items: SearchResultItem[];
  scope: string;
}

const TYPE_ORDER: Record<SearchResultType, number> = {
  contact: 0,
  approval: 1,
  report: 2,
  meeting: 3,
  definition: 4,
};

/** 执行搜索：仅对已启用模块发起请求，结果去重、按类型排序、限制总数 */
export async function doSearch(options: SearchOptions): Promise<SearchResult> {
  const { keyword, scope } = options;
  const kw = keyword.trim();
  let enabled: Set<string>;
  try {
    enabled = new Set(getEnabledSearchScopes());
  } catch {
    enabled = new Set(['contacts', 'approval', 'report', 'meeting']);
  }

  if (!kw) {
    return { items: [], scope };
  }

  const tasks: Promise<SearchResultItem[]>[] = [];
  const runContacts = enabled.has('contacts');
  const runApproval = enabled.has('approval');
  const runReport = enabled.has('report');
  const runMeeting = enabled.has('meeting');

  if (scope === 'all') {
    if (runContacts) tasks.push(searchContacts(kw));
    if (runApproval) {
      tasks.push(searchApprovals(kw));
      tasks.push(searchDefinitions(kw));
    }
    if (runReport) tasks.push(searchReports(kw));
    if (runMeeting) tasks.push(searchMeetingRooms(kw));
  } else if (scope === 'contacts' && runContacts) {
    tasks.push(searchContacts(kw));
  } else if (scope === 'approval' && runApproval) {
    tasks.push(searchApprovals(kw));
    tasks.push(searchDefinitions(kw));
  } else if (scope === 'report' && runReport) {
    tasks.push(searchReports(kw));
  } else if (scope === 'meeting' && runMeeting) {
    tasks.push(searchMeetingRooms(kw));
  }

  const results = await Promise.all(tasks);
  let items = results.flat();

  if (scope === 'all' && items.length > 0) {
    const seen = new Set<string>();
    items = items.filter((it) => {
      const key = `${it.type}-${it.id}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    items.sort((a, b) => (TYPE_ORDER[a.type] ?? 99) - (TYPE_ORDER[b.type] ?? 99));
    items = items.slice(0, 30);
  }

  return { items, scope };
}
