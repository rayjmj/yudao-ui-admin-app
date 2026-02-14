/**
 * 全局搜索服务
 * 聚合各模块搜索能力，按分类返回结果
 */
import { getUserPage, type SystemUserVO } from '@/src/services/systemUser';
import { getProcessInstanceMyPage, type ProcessInstanceMyItem } from '@/src/services/bpm/processInstance';
import { getMyReportPage, getReceivedReportPage, type ReportVO } from '@/src/services/report/report';
import { getMeetingRoomPage, type MeetingRoomVO } from '@/src/services/meeting/room';
import { getSimpleProcessDefinitionList } from '@/src/services/bpm/definition';

export type SearchResultType = 'contact' | 'approval' | 'report' | 'meeting' | 'definition';

export interface SearchResultItem {
  type: SearchResultType;
  id: string | number;
  title: string;
  subtitle?: string;
  /** 跳转参数 */
  route: string;
  raw?: unknown;
}

/** 匹配关键词（nickname/username 包含 keyword，忽略大小写） */
function matchContact(u: SystemUserVO, kw: string): boolean {
  const k = kw.toLowerCase();
  const nick = (u.nickname || '').toLowerCase();
  const user = (u.username || '').toLowerCase();
  return nick.includes(k) || user.includes(k);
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
  }));
}

/** 审批实例搜索：客户端二次过滤 */
async function searchApprovals(keyword: string): Promise<SearchResultItem[]> {
  const kw = keyword.trim().toLowerCase();
  if (!kw) return [];
  const res = await getProcessInstanceMyPage({
    pageNo: 1,
    pageSize: 50,
    name: kw,
  });
  const list = res?.list ?? [];
  const filtered = list.filter(
    (item) => (item.name || '').toLowerCase().includes(kw)
  );
  return filtered.slice(0, 20).map((item: ProcessInstanceMyItem) => ({
    type: 'approval' as const,
    id: item.id,
    title: item.name || '未命名',
    subtitle: item.startUser?.nickname || item.createTime,
    route: `/approval/${item.id}`,
    raw: item,
  }));
}

/** 汇报搜索（客户端过滤：我提交 + 我收到的） */
async function searchReports(keyword: string): Promise<SearchResultItem[]> {
  const kw = keyword.trim().toLowerCase();
  if (!kw) return [];
  const [myRes, receivedRes] = await Promise.all([
    getMyReportPage({ pageNo: 1, pageSize: 50 }),
    getReceivedReportPage({ pageNo: 1, pageSize: 50 }),
  ]);
  const all: ReportVO[] = [
    ...(myRes?.list ?? []),
    ...(receivedRes?.list ?? []),
  ];
  const seen = new Set<number>();
  const filtered: ReportVO[] = [];
  for (const r of all) {
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    const title = (r.title || '').toLowerCase();
    const match = title.includes(kw) || (r.userNickname || '').toLowerCase().includes(kw);
    if (match) filtered.push(r);
  }
  return filtered.slice(0, 20).map((r) => ({
    type: 'report' as const,
    id: r.id,
    title: r.title || '未命名',
    subtitle: `${r.userNickname || ''} · ${r.reportDate || ''}`,
    route: `/report/detail/${r.id}`,
    raw: r,
  }));
}

/** 会议室搜索（客户端过滤） */
async function searchMeetingRooms(keyword: string): Promise<SearchResultItem[]> {
  const kw = keyword.trim().toLowerCase();
  const res = await getMeetingRoomPage({ pageNo: 1, pageSize: 100 });
  const list = res?.list ?? [];
  const filtered = kw
    ? list.filter((r) => (r.name || '').toLowerCase().includes(kw) || (r.location || '').toLowerCase().includes(kw))
    : list;
  return filtered.slice(0, 20).map((r: MeetingRoomVO) => ({
    type: 'meeting' as const,
    id: r.id,
    title: r.name || '未命名',
    subtitle: r.location || (r.capacity ? `容纳 ${r.capacity} 人` : undefined),
    route: `/meeting/book/${r.id}`,
    raw: r,
  }));
}

/** 流程定义搜索（发起申请，客户端过滤） */
async function searchDefinitions(keyword: string): Promise<SearchResultItem[]> {
  const kw = keyword.trim().toLowerCase();
  const list = await getSimpleProcessDefinitionList();
  if (!Array.isArray(list)) return [];
  const filtered = kw
    ? list.filter((d) => (d.name || '').toLowerCase().includes(kw))
    : list;
  return filtered.slice(0, 20).map((d) => ({
    type: 'definition' as const,
    id: d.id,
    title: d.name || '未命名',
    subtitle: '发起申请',
    route: `/approval/create/${d.id}?name=${encodeURIComponent(d.name || '')}`,
    raw: d,
  }));
}

export interface SearchOptions {
  keyword: string;
  scope: string; // 'all' | 'contacts' | 'approval' | 'report' | 'meeting' | 'attendance' | 'cloud'
}

export interface SearchResult {
  items: SearchResultItem[];
  scope: string;
}

/** 执行搜索 */
export async function doSearch(options: SearchOptions): Promise<SearchResult> {
  const { keyword, scope } = options;
  const kw = keyword.trim();

  if (!kw) {
    return { items: [], scope };
  }

  const tasks: Promise<SearchResultItem[]>[] = [];

  if (scope === 'all') {
    tasks.push(searchContacts(kw));
    tasks.push(searchApprovals(kw));
    tasks.push(searchReports(kw));
    tasks.push(searchMeetingRooms(kw));
    tasks.push(searchDefinitions(kw));
  } else if (scope === 'contacts') {
    tasks.push(searchContacts(kw));
  } else if (scope === 'approval') {
    tasks.push(searchApprovals(kw));
    tasks.push(searchDefinitions(kw));
  } else if (scope === 'report') {
    tasks.push(searchReports(kw));
  } else if (scope === 'meeting') {
    tasks.push(searchMeetingRooms(kw));
  }
  // attendance、cloud 暂无搜索 API，仅作快捷入口

  const results = await Promise.all(tasks);
  const items = results.flat();
  return { items, scope };
}
