/**
 * Fetch logic for My Approval list (pending, done, cc tabs)
 */
import {
  getTaskCopyPage,
  getTaskDonePage,
  getTaskTodoPage,
  type TaskDoneItem,
  type TaskTodoItem,
} from '@/src/services/bpm/task';
import { extractList } from '@/src/utils/apiResponse';
import type { ApprovalSubTab } from './approvalConstants';

export type MyApprovalQuery = {
  subTab: ApprovalSubTab;
  pageNo: number;
  name: string;
  category: string;
  processDefinitionKey: string;
  createTime: [string, string] | null;
  doneStatus: number | undefined;
  ccStatus: number | undefined;
  startUserIds: number[];
};

type BaseParams = () => {
  pageNo: number;
  pageSize: number;
  name?: string;
  category?: string;
  processDefinitionKey?: string;
  createTime?: [string, string];
};

type ItemWithName = {
  name?: string;
  processInstance?: { name?: string };
  process_instance?: { name?: string };
};

function getItemTitle(item: ItemWithName): string {
  return (
    item.processInstance?.name ||
    (item as { process_instance?: { name?: string } }).process_instance?.name ||
    item.name ||
    ''
  );
}

function matchTitle(item: ItemWithName, kw: string): boolean {
  return !kw || getItemTitle(item).toLowerCase().includes(kw);
}

function sortByCreateTime<T extends { createTime?: string }>(a: T, b: T): number {
  return String(b.createTime ?? '').localeCompare(String(a.createTime ?? ''));
}

export async function fetchMyApprovalList(
  q: MyApprovalQuery,
  baseParams: BaseParams,
  isStale: () => boolean
): Promise<{
  todoList?: TaskTodoItem[];
  todoTotal?: number;
  doneList?: TaskDoneItem[];
  doneTotal?: number;
  ccList?: TaskDoneItem[];
  ccTotal?: number;
  doneTotalFromRes?: number;
  ccTotalFromRes?: number;
}> {
  const kw = (q.name || '').trim().toLowerCase();
  const params = baseParams;
  const searchMinParams = () => ({ pageNo: 1, pageSize: 100 });
  const ids = q.startUserIds ?? [];

  if (q.subTab === 'pending') {
    if (ids.length === 0) {
      const res = await getTaskTodoPage({
        ...(kw ? searchMinParams() : params()),
        startUserId: undefined,
        pageSize: kw ? 100 : 20,
      });
      if (isStale()) return {};
      const raw = extractList(res) as TaskTodoItem[];
      const list = raw.filter((item) => matchTitle(item, kw)).sort(sortByCreateTime);
      return { todoList: list.slice(0, 20), todoTotal: list.length };
    }
    if (ids.length === 1) {
      const res = await getTaskTodoPage({
        ...(kw ? { ...searchMinParams(), startUserId: ids[0] } : { ...params(), startUserId: ids[0] }),
        pageSize: kw ? 100 : 20,
      });
      if (isStale()) return {};
      const list = (extractList(res) as TaskTodoItem[]).filter((item) => matchTitle(item, kw));
      return {
        todoList: list,
        todoTotal: kw ? list.length : (res as { total?: number })?.total ?? 0,
      };
    }
    const results = await Promise.all(
      ids.map((startUserId) =>
        getTaskTodoPage({
          ...(kw ? { ...searchMinParams(), startUserId } : { ...params(), startUserId }),
          pageSize: kw ? 100 : 30,
        })
      )
    );
    if (isStale()) return {};
    const seen = new Set<string>();
    const merged: TaskTodoItem[] = [];
    for (const r of results) {
      for (const item of extractList(r)) {
        const t = item as TaskTodoItem;
        if (!seen.has(t.id) && matchTitle(t, kw)) {
          seen.add(t.id);
          merged.push(t);
        }
      }
    }
    merged.sort(sortByCreateTime);
    return { todoList: merged.slice(0, 20), todoTotal: merged.length };
  }

  if (q.subTab === 'done') {
    const doneParams = () => ({ ...params(), status: q.doneStatus });
    const doneSearchParams = () => ({ pageNo: 1, pageSize: 100, status: q.doneStatus });
    if (ids.length === 0) {
      const res = await getTaskDonePage({
        ...(kw ? doneSearchParams() : doneParams()),
        startUserId: undefined,
        pageSize: kw ? 100 : 20,
      });
      if (isStale()) return {};
      const list = (extractList(res) as TaskDoneItem[])
        .filter((item) => matchTitle(item, kw))
        .sort(sortByCreateTime);
      return { doneList: list.slice(0, 20), doneTotal: list.length };
    }
    if (ids.length === 1) {
      const res = await getTaskDonePage({
        ...(kw ? { ...doneSearchParams(), startUserId: ids[0] } : { ...doneParams(), startUserId: ids[0] }),
        pageSize: kw ? 100 : 20,
      });
      if (isStale()) return {};
      const list = (extractList(res) as TaskDoneItem[]).filter((item) => matchTitle(item, kw));
      return {
        doneList: list,
        doneTotal: kw ? list.length : (res as { total?: number })?.total ?? 0,
      };
    }
    const results = await Promise.all(
      ids.map((startUserId) =>
        getTaskDonePage({
          ...(kw ? { ...doneSearchParams(), startUserId } : { ...doneParams(), startUserId }),
          pageSize: kw ? 100 : 30,
        })
      )
    );
    if (isStale()) return {};
    const seen = new Set<string>();
    const merged: TaskDoneItem[] = [];
    for (const r of results) {
      for (const item of extractList(r)) {
        const t = item as TaskDoneItem;
        if (!seen.has(t.id) && matchTitle(t, kw)) {
          seen.add(t.id);
          merged.push(t);
        }
      }
    }
    merged.sort(sortByCreateTime);
    return { doneList: merged.slice(0, 20), doneTotal: merged.length };
  }

  // cc tab
  const ccParams = () => ({ ...params(), status: q.ccStatus });
  const ccSearchParams = () => ({ pageNo: 1, pageSize: 100, status: q.ccStatus });
  const fetchCc = (startUserId?: number, useSearchParams?: boolean) =>
    getTaskCopyPage({
      ...(useSearchParams ? ccSearchParams() : ccParams()),
      startUserId,
    }).catch(() =>
      getTaskDonePage({
        ...(useSearchParams ? ccSearchParams() : ccParams()),
        startUserId,
      })
    );
  if (ids.length === 0) {
    const res = await fetchCc(undefined, !!kw);
    if (isStale()) return {};
    const list = (extractList(res) as TaskDoneItem[])
      .filter((item) => matchTitle(item, kw))
      .sort(sortByCreateTime);
    return { ccList: list.slice(0, 20), ccTotal: list.length };
  }
  if (ids.length === 1) {
    const res = await fetchCc(ids[0], !!kw);
    if (isStale()) return {};
    const list = (extractList(res) as TaskDoneItem[]).filter((item) => matchTitle(item, kw));
    return { ccList: list, ccTotal: kw ? list.length : (res as { total?: number })?.total ?? 0 };
  }
  const results = await Promise.all(ids.map((id) => fetchCc(id, !!kw)));
  if (isStale()) return {};
  const seen = new Set<string>();
  const merged: TaskDoneItem[] = [];
  for (const r of results) {
    for (const item of extractList(r)) {
      const t = item as TaskDoneItem;
      if (!seen.has(t.id) && matchTitle(t, kw)) {
        seen.add(t.id);
        merged.push(t);
      }
    }
  }
  merged.sort(sortByCreateTime);
  return { ccList: merged.slice(0, 20), ccTotal: merged.length };
}
